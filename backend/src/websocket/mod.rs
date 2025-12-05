use actix_web::{web, Error, HttpRequest, HttpResponse};
use actix_web_actors::ws;
use actix::prelude::*;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use uuid::Uuid;

use crate::utils;

#[derive(Message)]
#[rtype(result = "()")]
pub struct Message(pub String);

#[derive(Message)]
#[rtype(result = "()")]
pub struct Connect {
    pub addr: Recipient<Message>,
    pub user_id: Uuid,
}

#[derive(Message)]
#[rtype(result = "()")]
pub struct Disconnect {
    pub user_id: Uuid,
}

#[derive(Message)]
#[rtype(result = "()")]
pub struct ClientMessage {
    pub user_id: Uuid,
    pub msg: String,
}

#[derive(Message)]
#[rtype(result = "()")]
pub struct BroadcastMessage {
    pub chat_id: Uuid,
    pub message: String,
    pub sender_id: Uuid,
    pub member_ids: Vec<Uuid>,
}

#[allow(dead_code)]
#[derive(Serialize, Deserialize, Debug)]
pub struct WsMessage {
    pub r#type: String,
    pub data: serde_json::Value,
}

pub struct ChatServer {
    sessions: HashMap<Uuid, Recipient<Message>>,
}

impl Default for ChatServer {
    fn default() -> ChatServer {
        ChatServer {
            sessions: HashMap::new(),
        }
    }
}

impl Actor for ChatServer {
    type Context = Context<Self>;
}

impl Handler<Connect> for ChatServer {
    type Result = ();

    fn handle(&mut self, msg: Connect, _: &mut Context<Self>) {
        self.sessions.insert(msg.user_id, msg.addr);
    }
}

impl Handler<Disconnect> for ChatServer {
    type Result = ();

    fn handle(&mut self, msg: Disconnect, _: &mut Context<Self>) {
        self.sessions.remove(&msg.user_id);
    }
}

impl Handler<ClientMessage> for ChatServer {
    type Result = ();

    fn handle(&mut self, msg: ClientMessage, _: &mut Context<Self>) {
        // Try to parse JSON for targeted delivery (WebRTC signalling)
        if let Ok(parsed) = serde_json::from_str::<WsMessage>(&msg.msg) {
            if parsed.r#type == "webrtc_signal" {
                // data should contain target_id, chat_id (optional), signal
                let target_id_opt = parsed
                    .data
                    .get("target_id")
                    .and_then(|v| v.as_str())
                    .and_then(|s| Uuid::parse_str(s).ok());
                let chat_id_opt = parsed
                    .data
                    .get("chat_id")
                    .and_then(|v| v.as_str())
                    .and_then(|s| Uuid::parse_str(s).ok());
                let signal_opt = parsed.data.get("signal");

                if let (Some(target_id), Some(signal)) = (target_id_opt, signal_opt) {
                    if let Some(addr) = self.sessions.get(&target_id) {
                        let relay = WsMessage {
                            r#type: "webrtc_signal".to_string(),
                            data: serde_json::json!({
                                "from": msg.user_id,
                                "chat_id": chat_id_opt,
                                "signal": signal
                            }),
                        };
                        if let Ok(txt) = serde_json::to_string(&relay) {
                            addr.do_send(Message(txt));
                            return;
                        }
                    } else {
                        log::debug!("WebRTC: target {} not connected", target_id);
                    }
                } else {
                    log::debug!("WebRTC: missing target_id or signal in payload");
                }
            }
        }

        // Broadcast message to all sessions (legacy behavior)
        for (user_id, addr) in &self.sessions {
            if *user_id != msg.user_id {
                addr.do_send(Message(msg.msg.clone()));
            }
        }
    }
}

impl Handler<BroadcastMessage> for ChatServer {
    type Result = ();

    fn handle(&mut self, msg: BroadcastMessage, _: &mut Context<Self>) {
        // Broadcast to all chat members (except sender)
        for user_id in &msg.member_ids {
            if *user_id != msg.sender_id {
                if let Some(addr) = self.sessions.get(user_id) {
                    addr.do_send(Message(msg.message.clone()));
                }
            }
        }
    }
}

pub struct WsChatSession {
    #[allow(dead_code)]
    pub id: Uuid,
    pub user_id: Uuid,
    pub server: Addr<ChatServer>,
}

impl Actor for WsChatSession {
    type Context = ws::WebsocketContext<Self>;

    fn started(&mut self, ctx: &mut Self::Context) {
        log::info!("WebSocket: Session started for user {}", self.user_id);
        let addr = ctx.address();
        let server = self.server.clone();
        let user_id = self.user_id;
        
        ctx.spawn(async move {
            let _ = server.send(Connect {
                addr: addr.recipient(),
                user_id,
            }).await;
            log::info!("WebSocket: User {} registered with server", user_id);
        }.into_actor(self));
    }

    fn stopping(&mut self, _: &mut Self::Context) -> actix::Running {
        log::info!("WebSocket: Session stopping for user {}", self.user_id);
        self.server.do_send(Disconnect {
            user_id: self.user_id,
        });
        actix::Running::Stop
    }
}

impl Handler<Message> for WsChatSession {
    type Result = ();

    fn handle(&mut self, msg: Message, ctx: &mut Self::Context) {
        ctx.text(msg.0);
    }
}

impl StreamHandler<Result<ws::Message, ws::ProtocolError>> for WsChatSession {
    fn handle(&mut self, msg: Result<ws::Message, ws::ProtocolError>, ctx: &mut Self::Context) {
        match msg {
            Ok(ws::Message::Ping(msg)) => ctx.pong(&msg),
            Ok(ws::Message::Pong(_)) => (),
            Ok(ws::Message::Text(text)) => {
                let msg_text = text.to_string();
                self.server.do_send(ClientMessage {
                    user_id: self.user_id,
                    msg: msg_text,
                });
            }
            Ok(ws::Message::Binary(_)) => (),
            Ok(ws::Message::Close(reason)) => {
                log::info!("WebSocket: Close message received for user {}", self.user_id);
                ctx.close(reason);
                ctx.stop();
            }
            Err(e) => {
                log::error!("WebSocket: Protocol error for user {}: {:?}", self.user_id, e);
                ctx.stop();
            }
            _ => {
                log::warn!("WebSocket: Unexpected message type for user {}", self.user_id);
                ctx.stop();
            }
        }
    }
}

pub async fn websocket_handler(
    req: HttpRequest,
    stream: web::Payload,
    server: web::Data<Addr<ChatServer>>,
) -> Result<HttpResponse, Error> {
    log::info!("WebSocket: Connection attempt from {}", req.peer_addr().map(|a| a.to_string()).unwrap_or_else(|| "unknown".to_string()));
    log::info!("WebSocket: Request URI: {}", req.uri());
    
    // Extract token from query string
    let query_string = req.uri().query().unwrap_or("");
    log::debug!("WebSocket: Query string: {}", query_string);
    
    let token = req
        .uri()
        .query()
        .and_then(|q| {
            q.split('&')
                .find(|s| s.starts_with("token="))
                .and_then(|s| s.strip_prefix("token="))
        })
        .ok_or_else(|| {
            log::error!("WebSocket: Missing token in query string. Full URI: {}", req.uri());
            actix_web::error::ErrorUnauthorized("Missing token")
        })?;

    // URL decode the token (in case it was encoded)
    let decoded_token = urlencoding::decode(token)
        .map(|s| s.to_string())
        .unwrap_or_else(|_| token.to_string());

    log::debug!("WebSocket: Token received (length: {})", decoded_token.len());

    let user_id = utils::verify_token(&decoded_token)
        .map_err(|e| {
            log::error!("WebSocket: Token verification failed: {:?}", e);
            log::error!("WebSocket: Token (first 50 chars): {}", 
                decoded_token.chars().take(50).collect::<String>());
            actix_web::error::ErrorUnauthorized("Invalid token")
        })?;

    log::info!("WebSocket: User {} connected successfully", user_id);

    match ws::start(
        WsChatSession {
            id: Uuid::new_v4(),
            user_id,
            server: server.get_ref().clone(),
        },
        &req,
        stream,
    ) {
        Ok(resp) => {
            log::info!("WebSocket: Connection established for user {}", user_id);
            Ok(resp)
        }
        Err(e) => {
            log::error!("WebSocket: Failed to start connection: {:?}", e);
            Err(e)
        }
    }
}
