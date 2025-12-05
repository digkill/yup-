import { Message } from './api';

export type WsMessageType = 
  | 'message'
  | 'status_update'
  | 'typing'
  | 'read_receipt'
  | 'webrtc_signal'
  | 'error';

export interface WsMessage {
  type: WsMessageType;
  data: any;
}

export class WebSocketClient {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private listeners: Map<WsMessageType, ((data: any) => void)[]> = new Map();
  private token: string;
  private isConnecting = false;
  private isDisconnecting = false;
  private reconnectTimeout: NodeJS.Timeout | null = null;

  constructor(token: string) {
    this.token = token;
  }

  connect() {
    // Don't connect if already connecting, connected, or disconnecting
    if (this.isConnecting || this.isDisconnecting) {
      console.log('WebSocket: Already connecting or disconnecting, skipping');
      return;
    }
    
    if (this.ws && (this.ws.readyState === WebSocket.CONNECTING || this.ws.readyState === WebSocket.OPEN)) {
      console.log('WebSocket: Already connected or connecting');
      return;
    }
    
    // Get base URL from environment variables
    let baseUrl = process.env.NEXT_PUBLIC_WS_URL;
    if (!baseUrl && process.env.NEXT_PUBLIC_API_URL) {
      baseUrl = process.env.NEXT_PUBLIC_API_URL.replace(/^http/, 'ws');
    }
    if (!baseUrl) {
      baseUrl = 'ws://localhost:8080';
    }
    
    // Ensure baseUrl starts with ws:// or wss://
    if (!baseUrl.startsWith('ws://') && !baseUrl.startsWith('wss://')) {
      if (baseUrl.startsWith('http://')) {
        baseUrl = baseUrl.replace('http://', 'ws://');
      } else if (baseUrl.startsWith('https://')) {
        baseUrl = baseUrl.replace('https://', 'wss://');
      } else {
        baseUrl = `ws://${baseUrl}`;
      }
    }
    
    // URL encode the token to handle special characters
    const encodedToken = encodeURIComponent(this.token);
    const wsUrl = `${baseUrl}/api/websocket/ws?token=${encodedToken}`;
    
    console.log('WebSocket: Environment check:', {
      NEXT_PUBLIC_WS_URL: process.env.NEXT_PUBLIC_WS_URL,
      NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
      baseUrl,
      wsUrl: wsUrl.replace(this.token, 'TOKEN_HIDDEN'),
      tokenLength: this.token.length
    });
    
    this.isConnecting = true;
    
    try {
      this.ws = new WebSocket(wsUrl);
      const ws = this.ws; // Save reference for handlers

      ws.onopen = () => {
        console.log('WebSocket connected');
        this.reconnectAttempts = 0;
      };

      ws.onmessage = (event) => {
        try {
          const rawData = event.data;
          // Try to parse as JSON
          let parsed: any;
          if (typeof rawData === 'string') {
            parsed = JSON.parse(rawData);
          } else {
            parsed = rawData;
          }
          
          // Handle different message formats
          if (parsed.type && parsed.data) {
            // WsMessage format
            const message: WsMessage = parsed;
            this.handleMessage(message);
          } else if (parsed.chat_id) {
            // Direct Message format - wrap it
            const message: WsMessage = {
              type: 'message',
              data: parsed
            };
            this.handleMessage(message);
          } else {
            console.warn('Unknown message format:', parsed);
          }
        } catch (error) {
          console.error('Error parsing WebSocket message:', error, event.data);
        }
      };

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        if (ws) {
          console.error('WebSocket readyState:', ws.readyState);
          console.error('WebSocket URL:', ws.url ? ws.url.substring(0, 100) + '...' : 'undefined');
        } else {
          console.error('WebSocket instance is null');
        }
      };

      ws.onclose = (event) => {
        console.log('WebSocket disconnected', {
          code: event.code,
          reason: event.reason || 'No reason provided',
          wasClean: event.wasClean,
          readyState: ws ? ws.readyState : undefined,
          isDisconnecting: this.isDisconnecting,
        });
        
        this.isConnecting = false;
        this.ws = null;
        
        // Only reconnect if we're not intentionally disconnecting
        if (!this.isDisconnecting) {
          // Only reconnect if it wasn't a clean close or if it was an unexpected close
          // Don't reconnect on 1008 (policy violation) or 1002 (protocol error)
          // Code 1005 means "No Status Received" - usually means connection failed
          if (event.code === 1005) {
            // Connection failed before establishment - try to reconnect
            this.attemptReconnect();
          } else if (!event.wasClean && event.code !== 1008 && event.code !== 1002) {
            this.attemptReconnect();
          } else if (event.code === 1006) {
            // Abnormal closure - try to reconnect
            this.attemptReconnect();
          }
        }
      };
    } catch (error) {
      console.error('Failed to create WebSocket:', error);
      this.isConnecting = false;
      if (!this.isDisconnecting) {
        this.attemptReconnect();
      }
    }
  }

  private attemptReconnect() {
    if (this.isDisconnecting) {
      console.log('WebSocket: Not reconnecting, disconnecting in progress');
      return;
    }
    
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
      
      // Clear any existing timeout
      if (this.reconnectTimeout) {
        clearTimeout(this.reconnectTimeout);
      }
      
      this.reconnectTimeout = setTimeout(() => {
        this.reconnectTimeout = null;
        if (!this.isDisconnecting) {
          this.connect();
        }
      }, this.reconnectDelay * this.reconnectAttempts);
    } else {
      console.error('Max reconnection attempts reached');
    }
  }

  private handleMessage(message: WsMessage) {
    const handlers = this.listeners.get(message.type) || [];
    // If message.data is a string (JSON), try to parse it
    let data = message.data;
    if (typeof message.data === 'string') {
      try {
        const parsed = JSON.parse(message.data);
        // If parsed has type and data, use data
        if (parsed.type && parsed.data) {
          data = parsed.data;
        } else {
          data = parsed;
        }
      } catch {
        // Keep original data if parsing fails
      }
    }
    handlers.forEach(handler => handler(data));
  }

  on(type: WsMessageType, handler: (data: any) => void) {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, []);
    }
    this.listeners.get(type)!.push(handler);
  }

  off(type: WsMessageType, handler: (data: any) => void) {
    const handlers = this.listeners.get(type);
    if (handlers) {
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }

  send(type: WsMessageType, data: any) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, data }));
    }
  }

  disconnect() {
    this.isDisconnecting = true;
    
    // Clear any pending reconnection attempts
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    
    if (this.ws) {
      // Remove all event listeners to prevent reconnection
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onerror = null;
      this.ws.onclose = null;
      
      if (this.ws.readyState === WebSocket.CONNECTING || this.ws.readyState === WebSocket.OPEN) {
        this.ws.close(1000, 'Client disconnecting');
      }
      this.ws = null;
    }
    
    this.isConnecting = false;
    this.reconnectAttempts = 0;
    this.listeners.clear();
  }
}
