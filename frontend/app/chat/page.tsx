'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { authAPI, chatsAPI, contactsAPI, usersAPI, filesAPI, adsAPI, Message, Chat, User, Ad, ChatMember } from '@/lib/api';
import { WebSocketClient } from '@/lib/websocket';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { format } from 'date-fns';
import JitsiCall from '@/components/JitsiCall';

const GearIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.65 1.65 0 0 0 15 19.4a1.65 1.65 0 0 0-1 .6 1.65 1.65 0 0 0-.33 1.82l-.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.65 1.65 0 0 0 8.6 19a1.65 1.65 0 0 0-1.82-.33l-.06-.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1-.6 1.65 1.65 0 0 0-1.82.33l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 8 8.6a1.65 1.65 0 0 0 .6-1 .65.65 0 0 0-.33-1l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 15 4.6a1.65 1.65 0 0 0 1 .6 1.65 1.65 0 0 0 1.82-.33l.06.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 .6 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.65 1.65 0 0 0 15 15.4a1.65 1.65 0 0 0-1 .6" />
  </svg>
);

const LogoutIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);

const PaperclipIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.2a2 2 0 0 1-2.83-2.83l8.49-8.48" />
  </svg>
);

const MicIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 1.75A3.25 3.25 0 0 0 8.75 5v6a3.25 3.25 0 1 0 6.5 0V5A3.25 3.25 0 0 0 12 1.75Z" />
    <path d="M5 10v1a7 7 0 0 0 14 0v-1" />
    <line x1="12" y1="19" x2="12" y2="23" />
    <line x1="8" y1="23" x2="16" y2="23" />
  </svg>
);

const VideoIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="5" width="13" height="14" rx="2" ry="2" />
    <polygon points="16 12 21 9 21 15 16 12" />
  </svg>
);

const SendIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <line x1="22" y1="2" x2="11" y2="13" />
    <polygon points="22 2 15 22 11 13 2 9 22 2" />
  </svg>
);

const SmileIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <path d="M8 14s1.5 2 4 2 4-2 4-2" />
    <line x1="9" y1="9" x2="9.01" y2="9" />
    <line x1="15" y1="9" x2="15.01" y2="9" />
  </svg>
);

const StickerIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 3h7l5 5v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z" />
    <path d="M14 3v5a2 2 0 0 0 2 2h5" />
    <circle cx="9" cy="13" r="1" />
    <circle cx="15" cy="13" r="1" />
    <path d="M9 17c.6.6 1.6 1 3 1s2.4-.4 3-1" />
  </svg>
);

export default function ChatPage() {
  const [user, setUser] = useState<User | null>(null);
  const [chats, setChats] = useState<Chat[]>([]);
  const [selectedChat, setSelectedChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageInput, setMessageInput] = useState('');
  const [ws, setWs] = useState<WebSocketClient | null>(null);
  const [contacts, setContacts] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [showJitsi, setShowJitsi] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [showProfileSettings, setShowProfileSettings] = useState(false);
  const [profileDisplayName, setProfileDisplayName] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showStickerPicker, setShowStickerPicker] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const selectedChatIdRef = useRef<string | null>(null);
  const userRef = useRef<User | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const [topAd, setTopAd] = useState<Ad | null>(null);
  const [sidebarAd, setSidebarAd] = useState<Ad | null>(null);
  const adRotationRef = useRef<NodeJS.Timeout | null>(null);
  const [chatMembers, setChatMembers] = useState<Record<string, ChatMember[]>>({});
  const [contactInfo, setContactInfo] = useState<User | null>(null);
  const [memberDetails, setMemberDetails] = useState<Record<string, User>>({});
  const [showCreateChatModal, setShowCreateChatModal] = useState(false);
  const [createChatType, setCreateChatType] = useState<'group' | 'channel'>('group');
  const [createChatName, setCreateChatName] = useState('');
  const [createChatDescription, setCreateChatDescription] = useState('');
  const [createMembers, setCreateMembers] = useState<string[]>([]);
  const [createError, setCreateError] = useState<string | null>(null);
  const [typingByChat, setTypingByChat] = useState<Record<string, string>>({});
  const typingTimeouts = useRef<Record<string, NodeJS.Timeout>>({});
  const [blockedContacts, setBlockedContacts] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      return JSON.parse(localStorage.getItem('blocked_contacts') || '[]');
    } catch {
      return [];
    }
  });
  const typingDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const [uiLang, setUiLang] = useState<'en' | 'ru' | 'zh' | 'th' | 'ja' | 'ko' | 'es' | 'de' | 'fr'>('en');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordType, setRecordType] = useState<'audio' | 'video' | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedMime, setRecordedMime] = useState<string>('');
  const recordVideoRef = useRef<HTMLVideoElement | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [showRecordModal, setShowRecordModal] = useState(false);
  const recordingCancelledRef = useRef(false);
  const recordAudioCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recordAudioCtxRef = useRef<AudioContext | null>(null);
  const recordAnalyserRef = useRef<AnalyserNode | null>(null);
  const recordSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const recordAnimRef = useRef<number | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const [isInP2PCall, setIsInP2PCall] = useState(false);
  const [isCalling, setIsCalling] = useState(false);
  const [incomingCall, setIncomingCall] = useState<{ from: string; chat_id?: string } | null>(null);
  const [incomingOffer, setIncomingOffer] = useState<RTCSessionDescriptionInit | null>(null);
  const [p2pError, setP2pError] = useState<string | null>(null);
  const ringIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const languageOptions: { code: typeof uiLang; label: string; icon: string }[] = [
    { code: 'en', label: 'English', icon: '🇬🇧' },
    { code: 'ru', label: 'Русский', icon: '🇷🇺' },
    { code: 'zh', label: '中文', icon: '🇨🇳' },
    { code: 'th', label: 'ไทย', icon: '🇹🇭' },
    { code: 'ja', label: '日本語', icon: '🇯🇵' },
    { code: 'ko', label: '한국어', icon: '🇰🇷' },
    { code: 'es', label: 'Español', icon: '🇪🇸' },
    { code: 'de', label: 'Deutsch', icon: '🇩🇪' },
    { code: 'fr', label: 'Français', icon: '🇫🇷' },
  ];
  const router = useRouter();

  useEffect(() => {
    if (user) {
      userRef.current = user;
    }
  }, [user]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('ui_lang');
      if (saved) {
        setUiLang(saved as typeof uiLang);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('ui_lang', uiLang);
    }
  }, [uiLang]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/');
      return;
    }

    loadUser();
    loadChats();
    loadContacts();

    // Initialize WebSocket
    const websocket = new WebSocketClient(token);
    websocket.connect();
    websocket.on('message', (wsData: any) => {
      // WebSocket sends JSON string with type and data, extract the message
      let messageData: Message;
      try {
        // wsData should be the data field from WsMessage
        if (wsData && wsData.chat_id) {
          // Already a Message object
          messageData = wsData;
        } else if (wsData && wsData.data) {
          // WsMessage format with data field
          messageData = wsData.data;
        } else {
          console.error('Invalid message format:', wsData);
          return;
        }
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error, wsData);
        return;
      }
      
      const activeChatId = selectedChatIdRef.current;

      // Show notification if message is not from current chat or chat is not selected
      if (!activeChatId || messageData.chat_id !== activeChatId) {
        if ('Notification' in window && Notification.permission === 'granted') {
          const senderName = messageData.sender.display_name || messageData.sender.username;
          const messageText = messageData.content || (messageData.file ? 'Sent a file' : 'Sent a message');
          
          new Notification(`${senderName}`, {
            body: messageText,
            icon: messageData.sender.avatar_path || '/default-avatar.png',
            tag: messageData.chat_id, // Prevent duplicate notifications for same chat
            requireInteraction: false,
          });
        }
      }
      
      // Add message to current chat if it's selected
      if (activeChatId && messageData.chat_id === activeChatId) {
        setMessages((prev) => {
          const alreadyExists = prev.some((msg) => msg.id === messageData.id);
          if (alreadyExists) {
            return prev;
          }
          return [...prev, { ...messageData, localStatus: 'sent' as const }];
        });
        // Scroll to bottom when new message arrives
        setTimeout(() => {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      } else {
        // Increment unread counter for chats that are not open
        setUnreadCounts((prev) => ({
          ...prev,
          [messageData.chat_id]: (prev[messageData.chat_id] || 0) + 1,
        }));
      }

      if (userRef.current && messageData.sender.id !== userRef.current.id) {
        playIncomingSound();
      }
      
      // Reload chats to update last message and order
      loadChats();
    });
    websocket.on('typing', (data: { chat_id: string; user_id: string }) => {
      if (isBlocked(data.user_id)) return;
      setTypingByChat((prev) => ({ ...prev, [data.chat_id]: 'typing' }));
      if (typingTimeouts.current[data.chat_id]) {
        clearTimeout(typingTimeouts.current[data.chat_id]);
      }
      typingTimeouts.current[data.chat_id] = setTimeout(() => {
        setTypingByChat((prev) => {
          const next = { ...prev };
          delete next[data.chat_id];
          return next;
        });
      }, 3000);
    });
    websocket.on('read_receipt', (data: { chat_id: string; message_ids: string[] }) => {
      setMessages((prev) =>
        prev.map((m) =>
          data.message_ids.includes(m.id) ? { ...m, localStatus: 'read' as const } : m
        )
      );
    });
    websocket.on('webrtc_signal', (payload: any) => {
      handleWebRtcSignal(payload);
    });
    setWs(websocket);

    // Fetch ads
    loadAds();

    return () => {
      websocket.disconnect();
      if (adRotationRef.current) {
        clearTimeout(adRotationRef.current);
      }
      stopRecording();
      stopMediaStream();
    };
  }, [router]);

  useEffect(() => {
    if (selectedChat) {
      loadMessages(selectedChat.id);
      if (ws) {
        const unreadIds = messages
          .filter((m) => m.sender.id !== user?.id)
          .map((m) => m.id);
        if (unreadIds.length) {
          ws.send('read_receipt', { chat_id: selectedChat.id, message_ids: unreadIds });
        }
      }
    }
  }, [selectedChat]);

  useEffect(() => {
    selectedChatIdRef.current = selectedChat?.id || null;
    if (selectedChat) {
      setUnreadCounts((prev) => {
        if (!prev[selectedChat.id]) {
          return prev;
        }
        const next = { ...prev };
        next[selectedChat.id] = 0;
        return next;
      });
    }
  }, [selectedChat]);

  // Auto-scroll to bottom when messages change or new message arrives
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, selectedChat]);

  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
  }, [isInP2PCall, isCalling, incomingCall]);

  useEffect(() => {
    if (ws && selectedChat && messages.length) {
      const unreadIds = messages
        .filter((m) => m.sender.id !== user?.id)
        .map((m) => m.id);
      if (unreadIds.length) {
        ws.send('read_receipt', { chat_id: selectedChat.id, message_ids: unreadIds });
      }
    }
  }, [messages, selectedChat, ws, user]);

  // Request notification permission on mount
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  const loadUser = async () => {
    try {
      const userData = await authAPI.getMe();
      setUser(userData);
      userRef.current = userData;
      setProfileDisplayName(userData.display_name || '');
      setProfileBio(userData.bio || '');
    } catch (error) {
      router.push('/');
    }
  };

  const getOtherMemberId = (chat?: Chat | null) => {
    if (!chat || chat.chat_type !== 'direct') return null;
    const members = chatMembers[chat.id];
    const otherMemberId = members?.find((m) => m.user_id !== user?.id)?.user_id;
    return otherMemberId || null;
  };

  const ensureLocalMedia = async () => {
    if (localStreamRef.current) return localStreamRef.current;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    localStreamRef.current = stream;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }
    return stream;
  };

  const isOwnerOfSelectedChat = () => {
    if (!selectedChat || !user) return false;
    if (selectedChat.created_by === user.id) return true;
    const member = chatMembers[selectedChat.id]?.find((m) => m.user_id === user.id);
    return member?.role === 'owner';
  };

  const startRingtone = () => {
    if (typeof window === 'undefined') return;
    const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioContextRef.current) {
      audioContextRef.current = new AudioCtx();
    }
    const ctx = audioContextRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    stopRingtone();
    ringIntervalRef.current = setInterval(() => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.value = 0.0001;
      osc.connect(gain);
      gain.connect(ctx.destination);
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.05, now + 0.02);
      gain.gain.linearRampToValueAtTime(0, now + 0.35);
      osc.start(now);
      osc.stop(now + 0.4);
    }, 900);
  };

  const stopRingtone = () => {
    if (ringIntervalRef.current) {
      clearInterval(ringIntervalRef.current);
      ringIntervalRef.current = null;
    }
  };

  const cleanupP2P = () => {
    pcRef.current?.close();
    pcRef.current = null;
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    remoteStreamRef.current = null;
    setIsInP2PCall(false);
    setIsCalling(false);
    setIncomingCall(null);
    setIncomingOffer(null);
    stopRingtone();
    pendingCandidatesRef.current = [];
  };

  const createPeer = async (targetId: string, chatId?: string, isCaller = false) => {
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });
    pcRef.current = pc;
    pendingCandidatesRef.current = [];
    const localStream = await ensureLocalMedia();
    localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));

    pc.onicecandidate = (event) => {
      if (event.candidate && ws) {
        ws.send('webrtc_signal', {
          target_id: targetId,
          chat_id: chatId,
          signal: { candidate: event.candidate },
        });
      }
    };

    pc.ontrack = (event) => {
      if (!remoteStreamRef.current) {
        remoteStreamRef.current = new MediaStream();
      }
      event.streams[0].getTracks().forEach((t) => {
        remoteStreamRef.current!.addTrack(t);
      });
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current!;
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        setP2pError('Соединение прервано');
        cleanupP2P();
      }
      if (pc.connectionState === 'connected') {
        setIsCalling(false);
        stopRingtone();
      }
    };

    if (isCaller) {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      ws?.send('webrtc_signal', {
        target_id: targetId,
        chat_id: chatId,
        signal: { sdp: offer },
      });
    }

    setIsInP2PCall(true);
    return pc;
  };

  const startP2PCall = async () => {
    setP2pError(null);
    if (!selectedChat || selectedChat.chat_type !== 'direct') {
      setP2pError('P2P доступен только в личных чатах');
      return;
    }
    const targetId = getOtherMemberId(selectedChat);
    if (!targetId) {
      setP2pError('Не удалось определить собеседника');
      return;
    }
    try {
      setIsCalling(true);
      startRingtone();
      await createPeer(targetId, selectedChat.id, true);
    } catch (e: any) {
      console.error('P2P start error', e);
      setP2pError(e?.message || 'Не удалось начать звонок');
      cleanupP2P();
    }
  };

  const handleWebRtcSignal = async (payload: any) => {
    if (!payload || !payload.signal) return;
    const from = payload.from as string;
    const chatId = payload.chat_id as string | undefined;
    try {
      if (payload.signal.hangup) {
        cleanupP2P();
        return;
      }
      if (payload.signal.sdp) {
        const desc = new RTCSessionDescription(payload.signal.sdp);
        if (desc.type === 'offer') {
          // входящий вызов — ждём решения пользователя
          setIncomingCall({ from, chat_id: chatId });
          setIncomingOffer(desc);
          pendingCandidatesRef.current = [];
          startRingtone();
          return;
        } else {
          if (!pcRef.current) {
            await createPeer(from, chatId, false);
          }
          await pcRef.current?.setRemoteDescription(desc);
          if (pcRef.current && pcRef.current.remoteDescription) {
            for (const cand of pendingCandidatesRef.current) {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(cand));
            }
            pendingCandidatesRef.current = [];
          }
          setIsInP2PCall(true);
          setIsCalling(false);
          stopRingtone();
          setIncomingCall(null);
          return;
        }
      } else if (payload.signal.candidate) {
        if (pcRef.current?.remoteDescription) {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(payload.signal.candidate));
        } else {
          pendingCandidatesRef.current.push(payload.signal.candidate);
        }
      }
    } catch (e) {
      console.error('Handle signal failed', e);
      setP2pError('Не удалось обработать сигнал');
    }
  };

  const endP2PCall = () => {
    ws?.send('webrtc_signal', {
      target_id: getOtherMemberId(selectedChat),
      chat_id: selectedChat?.id,
      signal: { hangup: true },
    });
    cleanupP2P();
  };

  const acceptIncomingCall = async () => {
    if (!incomingCall || !incomingOffer) return;
    const from = incomingCall.from;
    const chatId = incomingCall.chat_id;
    try {
      await createPeer(from, chatId, false);
      await pcRef.current?.setRemoteDescription(incomingOffer);
      const answer = await pcRef.current!.createAnswer();
      await pcRef.current!.setLocalDescription(answer);
      ws?.send('webrtc_signal', {
        target_id: from,
        chat_id: chatId,
        signal: { sdp: answer },
      });
      if (pcRef.current && pcRef.current.remoteDescription) {
        for (const cand of pendingCandidatesRef.current) {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(cand));
        }
        pendingCandidatesRef.current = [];
      }
      setIsInP2PCall(true);
      setIncomingCall(null);
      setIncomingOffer(null);
      setIsCalling(false);
      stopRingtone();
    } catch (e) {
      console.error('Accept call failed', e);
      setP2pError('Не удалось принять вызов');
      cleanupP2P();
    }
  };

  const declineIncomingCall = () => {
    if (incomingCall) {
      ws?.send('webrtc_signal', {
        target_id: incomingCall.from,
        chat_id: incomingCall.chat_id,
        signal: { hangup: true },
      });
    }
    setIncomingCall(null);
    setIncomingOffer(null);
    pendingCandidatesRef.current = [];
    stopRingtone();
    cleanupP2P();
  };

  const handleDeleteSelectedChat = async () => {
    if (!selectedChat) return;
    if (!isOwnerOfSelectedChat()) {
      setError('Удалять чат может только владелец');
      return;
    }
    const confirmText =
      selectedChat.chat_type === 'group'
        ? 'Удалить эту группу? Сообщения будут удалены.'
        : 'Удалить этот канал? Сообщения будут удалены.';
    if (!window.confirm(confirmText)) return;
    try {
      if (selectedChat.chat_type === 'group') {
        await groupsAPI.delete(selectedChat.id);
      } else if (selectedChat.chat_type === 'channel') {
        await channelsAPI.delete(selectedChat.id);
      } else {
        return;
      }
      setSelectedChat(null);
      await loadChats();
    } catch (e) {
      console.error('Delete chat failed', e);
      setError('Не удалось удалить чат');
    }
  };

  const loadChats = async () => {
    try {
      const chatsData = await chatsAPI.get();
      // Remove duplicates by chat id
      const uniqueChats = chatsData.filter((chat: Chat, index: number, self: Chat[]) => 
        index === self.findIndex((c: Chat) => c.id === chat.id)
      );
      setChats(uniqueChats);

      // Fetch members for direct chats to resolve names
      const directChats = uniqueChats.filter((c) => c.chat_type === 'direct');
      const missing = directChats.filter((c) => !chatMembers[c.id]);
      if (missing.length) {
        const memberPromises = missing.map(async (chat) => {
          try {
            const members = await chatsAPI.getMembers(chat.id);
            return { chatId: chat.id, members };
          } catch (e) {
            console.error('Failed to load members for chat', chat.id, e);
            return null;
          }
        });
        const resolved = await Promise.all(memberPromises);
        const next: Record<string, ChatMember[]> = {};
        resolved.forEach((entry) => {
          if (entry && entry.members) {
            next[entry.chatId] = entry.members;
          }
        });
        if (Object.keys(next).length) {
          setChatMembers((prev) => ({ ...prev, ...next }));
        }
      }

      // Preload user details for members not in contacts/user cache
      const otherMemberIds = directChats
        .flatMap((c) => (chatMembers[c.id] || []).map((m) => m.user_id))
        .filter((id) => id && id !== user?.id);
      const knownIds = new Set([
        ...(contacts.map((c) => c.id)),
        ...Object.keys(memberDetails),
        user?.id || '',
      ]);
      const toFetch = Array.from(new Set(otherMemberIds.filter((id) => !knownIds.has(id))));
      if (toFetch.length) {
        const fetched = await Promise.all(toFetch.map(async (id) => {
          try {
            const u = await usersAPI.get(id);
            return u as User;
          } catch (e) {
            console.error('Failed to fetch user', id, e);
            return null;
          }
        }));
        const nextUsers: Record<string, User> = {};
        fetched.forEach((u) => {
          if (u) nextUsers[u.id] = u;
        });
        if (Object.keys(nextUsers).length) {
          setMemberDetails((prev) => ({ ...prev, ...nextUsers }));
        }
      }
    } catch (error) {
      console.error('Failed to load chats:', error);
    }
  };

  const loadMessages = async (chatId: string) => {
    try {
      const messagesData = await chatsAPI.getMessages(chatId);
      // Messages should be in chronological order (oldest first) for display
      setMessages(messagesData.map((m: any) => ({ ...m, localStatus: m.localStatus || 'sent' })));
      
      // Scroll to bottom after loading messages
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
      }, 100);
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  };

  const loadContacts = async () => {
    try {
      const contactsData = await contactsAPI.get();
      setContacts(contactsData);
    } catch (error) {
      console.error('Failed to load contacts:', error);
    }
  };

  const loadAds = async () => {
    try {
      const [topAds, sideAds] = await Promise.all([
        adsAPI.listActive('chat_top'),
        adsAPI.listActive('sidebar_bottom'),
      ]);

      const pick = (arr: Ad[]) => (arr.length ? arr[Math.floor(Math.random() * arr.length)] : null);
      const top = pick(topAds);
      const side = pick(sideAds);
      setTopAd(top);
      setSidebarAd(side);

      if (adRotationRef.current) clearTimeout(adRotationRef.current);
      adRotationRef.current = setTimeout(loadAds, 60_000); // rotate every minute
    } catch (e) {
      console.error('Failed to load ads', e);
    }
  };

  const handleSendMessage = async (file?: File) => {
    if (!selectedChat) return;
    
    if (file) {
      const tempId = `temp-${Date.now()}`;
      const fileType = file.type.startsWith('image/')
        ? 'image'
        : file.type.startsWith('audio/')
        ? 'audio'
        : file.type.startsWith('video/')
        ? 'video'
        : 'file';
      setMessages((prev) => [...prev, { id: tempId, chat_id: selectedChat.id, sender: user!, content: file.name, message_type: fileType, created_at: new Date().toISOString(), localStatus: 'sending' as const }]);
      try {
        const uploadedFile = await filesAPI.upload(file);
        const message = await chatsAPI.sendMessage(selectedChat.id, {
          content: file.name,
          message_type: fileType,
          file_id: uploadedFile.id,
        });
        setMessages((prev) => prev.map((m) => m.id === tempId ? { ...message, localStatus: 'sent' as const } : m));
        setMessageInput('');
        setTimeout(() => {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      } catch (error) {
        console.error('Failed to send file:', error);
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
      }
    } else if (messageInput.trim()) {
      try {
        const message = await chatsAPI.sendMessage(selectedChat.id, {
          content: messageInput,
          message_type: 'text',
        });
        setMessages((prev) => [...prev, { ...message, localStatus: 'sent' as const }]);
        setMessageInput('');
        setTimeout(() => {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      } catch (error) {
        console.error('Failed to send message:', error);
      }
    }
  };

  const handleSendRecorded = async () => {
    if (!recordedBlob || !recordType) return;
    const file = new File([recordedBlob], `${recordType}-${Date.now()}.webm`, { type: recordedMime || recordedBlob.type });
    await handleSendMessage(file);
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedBlob(null);
    setRecordedUrl(null);
    setRecordedMime('');
    setRecordType(null);
    setRecordSeconds(0);
    setShowRecordModal(false);
  };

  const discardRecording = (closeModal = false) => {
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedBlob(null);
    setRecordedUrl(null);
    setRecordedMime('');
    setRecordType(null);
    setRecordSeconds(0);
    if (closeModal) {
      setShowRecordModal(false);
    }
  };

  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (isRecording) {
      timer = setInterval(() => {
        setRecordSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isRecording]);

  const formatTimer = (s: number) => {
    const m = Math.floor(s / 60).toString().padStart(2, '0');
    const ss = (s % 60).toString().padStart(2, '0');
    return `${m}:${ss}`;
  };

  const startVisualizer = (stream: MediaStream) => {
    try {
      const audioCtx = new AudioContext();
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);

      recordAudioCtxRef.current = audioCtx;
      recordAnalyserRef.current = analyser;
      recordSourceRef.current = source;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const draw = () => {
        const canvas = recordAudioCanvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!ctx || !canvas || !recordAnalyserRef.current) {
          recordAnimRef.current = requestAnimationFrame(draw);
          return;
        }
        recordAnalyserRef.current.getByteFrequencyData(dataArray);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const barWidth = (canvas.width / dataArray.length) * 1.5;
        let x = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const barHeight = dataArray[i] / 2;
          ctx.fillStyle = '#f87171';
          ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
          x += barWidth + 1;
        }
        recordAnimRef.current = requestAnimationFrame(draw);
      };
      draw();
    } catch (e) {
      console.error('Visualizer error', e);
    }
  };

  const stopVisualizer = () => {
    if (recordAnimRef.current) {
      cancelAnimationFrame(recordAnimRef.current);
      recordAnimRef.current = null;
    }
    if (recordSourceRef.current) {
      recordSourceRef.current.disconnect();
      recordSourceRef.current = null;
    }
    if (recordAnalyserRef.current) {
      recordAnalyserRef.current.disconnect();
      recordAnalyserRef.current = null;
    }
    if (recordAudioCtxRef.current) {
      recordAudioCtxRef.current.close().catch(() => {});
      recordAudioCtxRef.current = null;
    }
  };

  const handleSendSticker = async (stickerUrl: string) => {
    if (!selectedChat) return;
    try {
      const message = await chatsAPI.sendMessage(selectedChat.id, {
        content: stickerUrl,
        message_type: 'sticker',
      });
      setMessages((prev) => [...prev, message]);
      setShowStickerPicker(false);
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } catch (error) {
      console.error('Failed to send sticker:', error);
    }
  };

  const handleAppendEmoji = (emoji: string) => {
    setMessageInput((prev) => prev + emoji);
    setShowEmojiPicker(false);
  };

  const handleProfileSave = async () => {
    if (!user) return;
    setProfileSaving(true);
    setProfileMessage(null);
    try {
      const updated = await usersAPI.updateProfile(user.id, {
        display_name: profileDisplayName || undefined,
        bio: profileBio || undefined,
      });
      setUser(updated);
      userRef.current = updated;
      setProfileMessage('Профиль сохранен');
    } catch (error) {
      setProfileMessage('Не удалось сохранить профиль');
      console.error('Failed to save profile', error);
    } finally {
      setProfileSaving(false);
    }
  };

  const handleAvatarUpload = async (file?: File) => {
    if (!user || !file) return;
    setAvatarUploading(true);
    setProfileMessage(null);
    try {
      const processed = await cropImageToSquare(file);
      const response = await usersAPI.uploadAvatar(user.id, processed);
      const avatar_path = response.avatar_path || response.path || user.avatar_path;
      const updated = { ...user, avatar_path };
      setUser(updated);
      userRef.current = updated;
      setProfileMessage('Аватар обновлен');
    } catch (error) {
      setProfileMessage('Не удалось загрузить аватар');
      console.error('Avatar upload failed', error);
    } finally {
      setAvatarUploading(false);
    }
  };

  const playIncomingSound = () => {
    if (typeof window === 'undefined') return;
    const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioContextRef.current) {
      audioContextRef.current = new AudioCtx();
    }
    const ctx = audioContextRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = 820;
    gain.gain.value = 0.001;
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.02);
    gain.gain.linearRampToValueAtTime(0, now + 0.25);
    oscillator.start(now);
    oscillator.stop(now + 0.25);
  };

  const cropImageToSquare = async (file: File): Promise<File> => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = dataUrl;
    });

    const size = Math.min(img.width, img.height);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    const sx = (img.width - size) / 2;
    const sy = (img.height - size) / 2;
    ctx.drawImage(img, sx, sy, size, size, 0, 0, size, size);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/png');
    });
    if (!blob) return file;
    return new File([blob], file.name || 'avatar.png', { type: 'image/png' });
  };

  const isBlocked = (userId?: string) => {
    if (!userId) return false;
    return blockedContacts.includes(userId);
  };

  const toggleBlock = (userId: string) => {
    setBlockedContacts((prev) => {
      const exists = prev.includes(userId);
      const next = exists ? prev.filter((id) => id !== userId) : [...prev, userId];
      localStorage.setItem('blocked_contacts', JSON.stringify(next));
      return next;
    });
  };

  const formatLastSeen = (status?: string, lastSeen?: string) => {
    if (status === 'online') return 'Online';
    if (!lastSeen) return status || 'offline';
    const diff = Date.now() - new Date(lastSeen).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 5) return 'Recently online';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  const stopMediaStream = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    stopVisualizer();
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const cancelRecording = () => {
    recordingCancelledRef.current = true;
    discardRecording(true);
    stopMediaStream();
    setIsRecording(false);
    setRecordType(null);
    setRecordSeconds(0);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setShowRecordModal(false);
  };

  useEffect(() => {
    if (isRecording && recordType === 'video' && mediaStreamRef.current && recordVideoRef.current) {
      const videoEl = recordVideoRef.current;
      videoEl.srcObject = mediaStreamRef.current;
      videoEl.muted = true;
      videoEl.play().catch(() => {});
    }
  }, [isRecording, recordType]);

  const startRecording = async (type: 'audio' | 'video') => {
    try {
      if (!selectedChat) {
        setError('Сначала выберите чат');
        return;
      }
      if (isRecording) {
        stopRecording();
        return;
      }
      setShowRecordModal(true);
      // сброс предыдущего превью
      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl);
        setRecordedUrl(null);
        setRecordedBlob(null);
      }
      setRecordType(type);
      setRecordSeconds(0);
      const constraints: MediaStreamConstraints = {
        audio: true,
        video: type === 'video',
      };
      recordingCancelledRef.current = false;
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      mediaStreamRef.current = stream;
      if (type === 'video' && recordVideoRef.current) {
        recordVideoRef.current.srcObject = stream;
        recordVideoRef.current.play().catch(() => {});
      }
      if (stream.getAudioTracks().length) {
        startVisualizer(stream);
      }
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      const currentType = type;
      recorder.onstop = async () => {
        if (recordingCancelledRef.current) {
          stopMediaStream();
          setIsRecording(false);
          setRecordType(null);
          setRecordSeconds(0);
          recordingCancelledRef.current = false;
          setShowRecordModal(false);
          return;
        }
        stopMediaStream();
        setIsRecording(false);
        setRecordType(currentType);
        if (!chunks.length) return;
        setRecordSeconds(0);
        const mime = currentType === 'video' ? 'video/webm' : 'audio/webm';
        const blob = new Blob(chunks, { type: mime });
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setRecordedUrl(url);
        setRecordedMime(mime);
      };
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setRecordType(type);
      recorder.start();
    } catch (err) {
      console.error('Failed to start recording', err);
      stopMediaStream();
      setIsRecording(false);
      setRecordType(null);
      setShowRecordModal(false);
    }
  };

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    if (query.trim()) {
      try {
        const results = await usersAPI.search(query);
        setSearchResults(results);
      } catch (error) {
        console.error('Failed to search users:', error);
      }
    } else {
      setSearchResults([]);
    }
  };

  const handleAddContact = async (userId: string) => {
    try {
      setError(null);
      await contactsAPI.add(userId);
      await loadContacts();
      setSearchQuery('');
      setSearchResults([]);
    } catch (err: any) {
      console.error('Failed to add contact:', err);
      let errorMessage = 'Failed to add contact';
      
      if (err.response?.status === 409) {
        errorMessage = 'This contact already exists in your contact list';
      } else if (err.response?.status === 400) {
        const data = err.response?.data;
        if (typeof data === 'string') {
          try {
            const parsed = JSON.parse(data);
            errorMessage = parsed.error || data;
          } catch {
            errorMessage = data || 'Invalid request';
          }
        } else if (data?.error) {
          errorMessage = data.error;
        } else {
          errorMessage = 'Invalid request';
        }
      } else if (err.response?.data) {
        const data = err.response.data;
        if (typeof data === 'string') {
          try {
            const parsed = JSON.parse(data);
            errorMessage = parsed.error || data;
          } catch {
            errorMessage = data;
          }
        } else if (data?.error) {
          errorMessage = data.error;
        }
      } else if (err.message) {
        errorMessage = err.message;
      }
      
      setError(errorMessage);
      // Clear error after 5 seconds
      setTimeout(() => setError(null), 5000);
    }
  };

  const handleCreateChat = async () => {
    if (!createChatName.trim() || createMembers.length === 0) {
      setCreateError('Выберите участников и укажите название');
      return;
    }
    try {
      await chatsAPI.create({
        chat_type: createChatType,
        name: createChatName,
        description: createChatDescription || undefined,
        member_ids: createMembers,
      });
      setShowCreateChatModal(false);
      setCreateChatName('');
      setCreateChatDescription('');
      setCreateMembers([]);
      setCreateError(null);
      await loadChats();
    } catch (error) {
      console.error('Failed to create chat/group/channel', error);
      setCreateError('Не удалось создать чат. Проверьте подключение или участников.');
    }
  };

  const handleRemoveContact = async (userId: string) => {
    try {
      await contactsAPI.remove(userId);
      await loadContacts();
    } catch (error) {
      console.error('Failed to remove contact:', error);
    }
  };

  const handleStartChat = async (contactId: string) => {
    try {
      // Try to create or get existing direct chat
      // Backend will return existing chat if it exists
      const chat = await chatsAPI.create({
        chat_type: 'direct',
        member_ids: [contactId],
      });
      
      // Reload chats to ensure we have the latest list
      await loadChats();
      
      // Find and select the chat
      const updatedChats = await chatsAPI.get();
      const foundChat = updatedChats.find((c: Chat) => c.id === chat.id);
      if (foundChat) {
        setSelectedChat(foundChat);
      } else {
        // If not found, use the returned chat
        setSelectedChat(chat);
      }
    } catch (error) {
      console.error('Failed to start chat:', error);
      setError('Failed to start chat. Please try again.');
      setTimeout(() => setError(null), 5000);
    }
  };

  const showNotification = (message: Message) => {
    if ('Notification' in window && Notification.permission === 'granted') {
      const senderName = message.sender.display_name || message.sender.username;
      const messageText = message.content || (message.file ? 'Sent a file' : 'Sent a message');
      
      new Notification(`${senderName}`, {
        body: messageText,
        icon: message.sender.avatar_path || '/default-avatar.png',
        tag: message.chat_id, // Prevent duplicate notifications for same chat
        requireInteraction: false,
      });
    }
  };

  const handleLogout = () => {
    authAPI.logout();
    router.push('/');
  };

  if (!user) {
    return <div>Loading...</div>;
  }

  const emojiOptions = ['😀','😁','😂','🤣','😊','😍','😘','😎','🤔','😇','🙃','🤯','🤩','😴','😡','👍','👎','🙏','👏','🔥','✨','🎉','❤️','💙','💚','💜','💡','✅','❌','🤝'];

  const stickerOptions = [
    { id: 'party', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f389.png', label: 'Party' },
    { id: 'rocket', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f680.png', label: 'Rocket' },
    { id: 'fire', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f525.png', label: 'Fire' },
    { id: '100', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f4af.png', label: '100' },
    { id: 'heart', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/2764.png', label: 'Heart' },
    { id: 'ok', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f44c.png', label: 'OK' },
  ];

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <div className="w-80 bg-white border-r flex flex-col">
        {/* Header */}
        <div className="p-4 border-b flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Avatar>
                <AvatarImage src={user.avatar_path} />
                <AvatarFallback>{user.display_name?.[0] || user.username[0]}</AvatarFallback>
              </Avatar>
            <div>
              <p className="font-semibold">{user.display_name || user.username}</p>
              <p className="text-xs text-gray-500">{user.status}</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                setProfileDisplayName(user.display_name || '');
                setProfileBio(user.bio || '');
                setShowProfileSettings(true);
              }}
              title="Настройки профиля"
            >
              <GearIcon />
            </Button>
            <Button variant="ghost" size="icon" onClick={handleLogout} title="Выйти">
              <LogoutIcon />
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="p-4 border-b">
          <Input
            placeholder="Search users..."
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
          />
          {error && (
            <div className="mt-2 p-2 bg-red-100 border border-red-400 text-red-700 rounded text-sm">
              {error}
            </div>
          )}
          {searchResults.length > 0 && (
            <div className="mt-2 space-y-1">
              {searchResults.map((result) => (
                <div
                  key={result.id}
                  className="flex items-center justify-between p-2 hover:bg-gray-100 rounded"
                >
                  <div className="flex items-center space-x-2">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={result.avatar_path} />
                      <AvatarFallback>{result.display_name?.[0] || result.username[0]}</AvatarFallback>
                    </Avatar>
                    <span className="text-sm">{result.display_name || result.username}</span>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleAddContact(result.id)}
                    disabled={contacts.some(c => c.id === result.id)}
                  >
                    {contacts.some(c => c.id === result.id) ? 'Added' : 'Add'}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Contacts List */}
        {contacts.length > 0 && (
          <div className="p-2 border-b">
            <p className="text-xs font-semibold text-gray-500 uppercase px-2 mb-2">Contacts</p>
            <div className="space-y-1">
              {contacts.map((contact) => (
                <div
                  key={contact.id}
                  className="flex items-center space-x-2 p-2 hover:bg-gray-100 rounded"
                >
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={contact.avatar_path} />
                    <AvatarFallback>{contact.display_name?.[0] || contact.username[0]}</AvatarFallback>
                  </Avatar>
                  <button
                    className="flex-1 min-w-0 text-left"
                    onClick={() => setContactInfo(contact)}
                  >
                    <p className="text-sm font-medium truncate">{contact.display_name || contact.username}</p>
                    <p className="text-xs text-gray-500 truncate">{formatLastSeen(contact.status, contact.last_seen)}</p>
                  </button>
                  <div className="flex items-center space-x-1">
                    <Button size="sm" variant="outline" onClick={() => handleStartChat(contact.id)}>Chat</Button>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
          </div>
        )}

        {/* Chats List */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-2 border-b">
            <p className="text-xs font-semibold text-gray-500 uppercase px-2 mb-2">Chats</p>
            <div className="flex space-x-2 px-2 mb-2">
              <Button size="sm" variant="outline" onClick={() => { setCreateChatType('group'); setCreateChatName(''); setCreateChatDescription(''); setCreateMembers([]); setCreateError(null); setShowCreateChatModal(true); }}>
                + Group
              </Button>
              <Button size="sm" variant="outline" onClick={() => { setCreateChatType('channel'); setCreateChatName(''); setCreateChatDescription(''); setCreateMembers([]); setCreateError(null); setShowCreateChatModal(true); }}>
                + Channel
              </Button>
            </div>
          </div>
          {chats.length === 0 ? (
            <div className="p-4 text-center text-gray-500 text-sm">
              No chats yet. Start a conversation with a contact!
            </div>
          ) : (
            chats
              .filter((chat) => {
                if (chat.chat_type !== 'direct') return true;
                const members = chatMembers[chat.id];
                const otherMemberId = members?.find((m) => m.user_id !== user?.id)?.user_id;
                return !isBlocked(otherMemberId);
              })
              .map((chat) => {
              // For direct chats, resolve the other participant
              let chatName = chat.name;
              let chatAvatar = chat.avatar_path;
              if (chat.chat_type === 'direct') {
                const members = chatMembers[chat.id];
                const otherMemberId = members?.find((m) => m.user_id !== user?.id)?.user_id;
                const otherUser = contacts.find((c) => c.id === otherMemberId) || (otherMemberId ? memberDetails[otherMemberId] : undefined);
                if (otherUser) {
                  chatName = otherUser.display_name || otherUser.username;
                  chatAvatar = otherUser.avatar_path;
                } else if (otherMemberId) {
                  chatName = otherMemberId.slice(0, 6);
                }
              }
              
              return (
                <div
                  key={chat.id}
                  onClick={() => setSelectedChat(chat)}
                  className={`p-4 border-b cursor-pointer hover:bg-gray-50 ${
                    selectedChat?.id === chat.id ? 'bg-blue-50' : ''
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <Avatar>
                      <AvatarImage src={chatAvatar} />
                      <AvatarFallback>{(chatName || 'Chat')[0]}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0 flex items-center space-x-2">
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{chatName || 'Chat'}</p>
                        <p className="text-xs text-gray-500 truncate">{chat.description || chat.chat_type}</p>
                        <span className="text-[10px] uppercase text-blue-500">{chat.chat_type}</span>
                      </div>
                      {unreadCounts[chat.id] > 0 && (
                        <span className="ml-auto inline-flex items-center justify-center min-w-[1.5rem] px-2 h-6 rounded-full bg-red-500 text-white text-xs font-semibold">
                          {unreadCounts[chat.id]}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
        {sidebarAd && (
          <div className="p-3 border-t bg-gray-50 text-xs text-gray-700">
            <div className="font-semibold mb-1">{sidebarAd.title}</div>
            {sidebarAd.image_url ? (
              <a href={sidebarAd.link_url || '#'} target="_blank" rel="noreferrer">
                <img src={sidebarAd.image_url} alt={sidebarAd.title} className="w-full h-auto object-contain" />
              </a>
            ) : (
              <div>{sidebarAd.content}</div>
            )}
            {sidebarAd.link_url && (
              <a className="text-blue-600 underline" href={sidebarAd.link_url} target="_blank" rel="noreferrer">Подробнее</a>
            )}
          </div>
        )}
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col">
        {selectedChat ? (
          <>
            {/* Chat Header */}
            <div className="bg-white border-b p-4 flex items-center justify-between">
              <div>
                <h2 className="font-semibold">
                  {selectedChat.chat_type === 'direct' && !selectedChat.name
                    ? (contacts.find(c => c.id !== user?.id)?.display_name || 
                       contacts.find(c => c.id !== user?.id)?.username || 
                       'Direct Chat')
                    : (selectedChat.name || 'Chat')}
                </h2>
                {topAd && (
                  <div className="mt-1 text-xs text-gray-600 flex items-center space-x-2">
                    {topAd.image_url ? (
                      <a href={topAd.link_url || '#'} target="_blank" rel="noreferrer" className="flex items-center space-x-2">
                        <img src={topAd.image_url} alt={topAd.title} className="h-8 w-auto object-contain" />
                        <span>{topAd.title}</span>
                      </a>
                    ) : (
                      <a href={topAd.link_url || '#'} target="_blank" rel="noreferrer">
                        {topAd.title}: {topAd.content}
                      </a>
                    )}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowJitsi(true)}
                >
                  📹 Video Call
                </Button>
                {selectedChat.chat_type === 'direct' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={startP2PCall}
                    disabled={isCalling}
                  >
                    🔗 P2P
                  </Button>
                )}
                {(selectedChat.chat_type === 'group' || selectedChat.chat_type === 'channel') && isOwnerOfSelectedChat() && (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleDeleteSelectedChat}
                  >
                    Удалить
                  </Button>
                )}
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {typingByChat[selectedChat.id] && (
                <div className="text-xs text-gray-500">Печатает...</div>
              )}
              {messages.filter((m) => !isBlocked(m.sender?.id)).map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.sender.id === user.id ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                      message.sender.id === user.id
                        ? 'bg-blue-500 text-white'
                        : 'bg-white border'
                    }`}
                  >
                    <div className="flex items-center space-x-2 mb-1">
                      <span className="text-xs font-semibold">
                        {message.sender.display_name || message.sender.username}
                      </span>
                      <span className="text-xs opacity-70">
                        {format(new Date(message.created_at), 'HH:mm')}
                      </span>
                    </div>
                    {message.file && (
                      <div className="mt-2 mb-2">
                        {message.message_type === 'image' ? (
                          <img
                            src={filesAPI.get(message.file.id)}
                            alt={message.file.original_filename}
                            className="max-w-full h-auto rounded"
                            style={{ maxHeight: '300px' }}
                          />
                        ) : message.message_type === 'audio' ? (
                          <div className="space-y-1">
                            <p className="text-xs opacity-70">🎤 {message.file.original_filename}</p>
                            <audio
                              controls
                              src={filesAPI.get(message.file.id)}
                              className="w-full"
                              controlsList="nodownload noplaybackrate"
                            />
                          </div>
                        ) : message.message_type === 'video' ? (
                          <div className="space-y-1">
                            <p className="text-xs opacity-70">🎬 {message.file.original_filename}</p>
                            <video
                              controls
                              src={filesAPI.get(message.file.id)}
                              className="w-full max-h-64 rounded"
                              controlsList="nodownload noplaybackrate"
                            />
                          </div>
                        ) : (
                          <a
                            href={filesAPI.get(message.file.id)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm underline block"
                          >
                            📎 {message.file.original_filename}
                          </a>
                        )}
                      </div>
                    )}
                    {message.message_type === 'sticker' && message.content ? (
                      <div className="mt-2">
                        <img
                          src={message.content}
                          alt="sticker"
                          className="max-h-32 w-auto rounded"
                        />
                      </div>
                    ) : null}
                    {message.content && message.message_type !== 'sticker' && (
                      <p>{message.content}</p>
                    )}
                    <div className={`text-[10px] mt-1 flex items-center gap-1 ${message.sender.id === user.id ? 'justify-end text-white/80' : 'text-gray-400'}`}>
                      {message.sender.id === user.id && (
                        <>
                          {message.localStatus === 'read' ? '✔✔' : '✔'}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Message Input */}
            <div className="bg-white border-t p-4 relative">
              {showEmojiPicker && (
                <div className="absolute bottom-16 left-4 z-20 grid grid-cols-8 gap-2 p-3 bg-white border rounded-lg shadow-md">
                  {emojiOptions.map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => handleAppendEmoji(emoji)}
                      className="h-8 w-8 flex items-center justify-center text-lg hover:bg-gray-100 rounded"
                      type="button"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}

              {showStickerPicker && (
                <div className="absolute bottom-16 right-4 z-20 grid grid-cols-3 gap-3 p-3 bg-white border rounded-lg shadow-md">
                  {stickerOptions.map((sticker) => (
                    <button
                      key={sticker.id}
                      onClick={() => handleSendSticker(sticker.url)}
                      className="border rounded-md hover:border-blue-400 p-2 bg-gray-50"
                      type="button"
                    >
                      <img src={sticker.url} alt={sticker.label} className="h-16 w-16 object-contain" />
                    </button>
                  ))}
                </div>
              )}

              <div className="flex space-x-2">
                <input
                  type="file"
                  id="file-input"
                  className="hidden"
                  accept="image/*,audio/*,video/*,*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleSendMessage(file);
                    }
                    // Reset input
                    e.target.value = '';
                  }}
                />
                <input
                  type="file"
                  id="audio-input"
                  className="hidden"
                  accept="audio/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleSendMessage(file);
                    }
                    e.target.value = '';
                  }}
                />
                <input
                  type="file"
                  id="video-input"
                  className="hidden"
                  accept="video/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleSendMessage(file);
                    }
                    e.target.value = '';
                  }}
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => document.getElementById('file-input')?.click()}
                  type="button"
                >
                  <PaperclipIcon />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  type="button"
                  onClick={() => startRecording('audio')}
                  title={isRecording && recordType === 'audio' ? 'Stop recording' : 'Audio message'}
                  className={isRecording && recordType === 'audio' ? 'relative border-red-300 bg-red-50' : 'relative'}
                >
                  {isRecording && recordType === 'audio' && (
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="w-3 h-3 rounded-md bg-red-500 animate-ping" />
                      <span className="w-3 h-3 rounded-md bg-red-500 opacity-80 absolute" />
                    </span>
                  )}
                  <MicIcon />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  type="button"
                  onClick={() => startRecording('video')}
                  title={isRecording && recordType === 'video' ? 'Stop recording' : 'Video message'}
                  className={isRecording && recordType === 'video' ? 'relative border-red-300 bg-red-50' : 'relative'}
                >
                  {isRecording && recordType === 'video' && (
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="w-3 h-3 rounded-md bg-red-500 animate-ping" />
                      <span className="w-3 h-3 rounded-md bg-red-500 opacity-80 absolute" />
                    </span>
                  )}
                  <VideoIcon />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  type="button"
                  onClick={() => {
                    setShowEmojiPicker((prev) => !prev);
                    setShowStickerPicker(false);
                  }}
                >
                  <SmileIcon />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  type="button"
                  onClick={() => {
                    setShowStickerPicker((prev) => !prev);
                    setShowEmojiPicker(false);
                  }}
                >
                  <StickerIcon />
                </Button>
                <Input
                  value={messageInput}
                  onChange={(e) => {
                    setMessageInput(e.target.value);
                    if (ws && selectedChat) {
                      if (typingDebounceRef.current) clearTimeout(typingDebounceRef.current);
                      ws.send('typing', { chat_id: selectedChat.id });
                      typingDebounceRef.current = setTimeout(() => {
                        typingDebounceRef.current = null;
                      }, 2000);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && e.ctrlKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder="Type a message..."
                />
                <Button
                  onClick={() => handleSendMessage()}
                  variant="default"
                  size="icon"
                  title="Send"
                >
                  <SendIcon />
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500">
            Select a chat to start messaging
          </div>
        )}
      </div>

      {/* Jitsi Call */}
      {showJitsi && user && (
        <JitsiCall
          roomName={`yupmessager-${selectedChat?.id || 'default'}`}
          userDisplayName={user.display_name || user.username}
          onClose={() => setShowJitsi(false)}
        />
      )}

      {(isInP2PCall || isCalling || incomingCall) && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <div>
                <p className="text-sm text-gray-500">
                  {isCalling ? 'Звоним...' : incomingCall ? 'Входящий звонок' : 'P2P звонок'}
                </p>
                <p className="text-lg font-semibold">
                  {selectedChat?.name || 'Direct Call'}
                </p>
                {(isCalling || incomingCall) && (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="relative inline-flex h-3 w-3">
                      <span className="absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75 animate-ping"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                    </span>
                    <span className="text-xs text-red-500">Идёт вызов...</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                {p2pError && <span className="text-xs text-red-500">{p2pError}</span>}
                {incomingCall && !isInP2PCall ? (
                  <>
                    <Button variant="outline" size="sm" onClick={acceptIncomingCall}>Принять</Button>
                    <Button variant="destructive" size="sm" onClick={declineIncomingCall}>Отклонить</Button>
                  </>
                ) : (
                  <Button variant="destructive" size="sm" onClick={endP2PCall}>Завершить</Button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 bg-black p-3">
              <div className="relative rounded-xl overflow-hidden bg-gray-900 aspect-video">
                <video
                  ref={localVideoRef}
                  className="w-full h-full object-cover"
                  autoPlay
                  muted
                  playsInline
                />
                <span className="absolute top-2 left-2 text-xs px-2 py-1 bg-black/50 text-white rounded">Вы</span>
              </div>
              <div className="relative rounded-xl overflow-hidden bg-gray-800 aspect-video">
                <video
                  ref={remoteVideoRef}
                  className="w-full h-full object-cover"
                  autoPlay
                  playsInline
                />
                <span className="absolute top-2 left-2 text-xs px-2 py-1 bg-black/50 text-white rounded">Собеседник</span>
              </div>
            </div>
            <div className="flex items-center justify-center gap-3 p-4 bg-gray-50 border-t">
              {incomingCall && !isInP2PCall ? (
                <>
                  <Button variant="outline" size="sm" onClick={acceptIncomingCall}>Принять</Button>
                  <Button variant="destructive" size="sm" onClick={declineIncomingCall}>Отклонить</Button>
                </>
              ) : (
                <>
                  <Button variant="outline" size="sm" onClick={() => { localStreamRef.current?.getAudioTracks().forEach(t => t.enabled = !t.enabled); }}>
                    🔇/🔊
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => { localStreamRef.current?.getVideoTracks().forEach(t => t.enabled = !t.enabled); }}>
                    🎥 on/off
                  </Button>
                  <Button variant="destructive" size="sm" onClick={endP2PCall}>Завершить</Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {showRecordModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-gray-200 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {isRecording ? (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-red-100 text-red-600 text-xs font-semibold">
                    <span className="w-2 h-2 rounded-md bg-red-500 animate-ping" />
                    REC
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-100 text-emerald-600 text-xs font-semibold">
                    Preview
                  </span>
                )}
                <span className="text-sm font-semibold">
                  {recordType === 'video' ? 'Видео' : 'Аудио'}
                </span>
              </div>
              <span className="text-red-500 font-mono">{formatTimer(recordSeconds)}</span>
            </div>

            {isRecording ? (
              recordType === 'video' ? (
                <div className="relative overflow-hidden rounded-xl border bg-black">
                  <video
                    ref={recordVideoRef}
                    className="w-full h-72 object-cover rounded-xl"
                    autoPlay
                    muted
                    playsInline
                  />
                  <div className="absolute top-3 left-3 text-white/90 text-xs px-2 py-1 rounded-lg bg-black/40 border border-white/10">
                    Камера активна
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="rounded-xl border bg-slate-900 p-3">
                    <canvas
                      ref={recordAudioCanvasRef}
                      width={560}
                      height={140}
                      className="w-full h-32 rounded-lg bg-slate-900"
                    />
                  </div>
                  <p className="text-xs text-gray-500">
                    Держите микрофон близко — спектрограмма показывает громкость и частоты в реальном времени.
                  </p>
                </div>
              )
            ) : recordedBlob && recordedUrl ? (
              <div className="space-y-3">
                <div className="rounded-xl border bg-gray-50 p-3">
                  {recordType === 'video' ? (
                    <video src={recordedUrl} controls className="w-full max-h-80 rounded-lg" />
                  ) : (
                    <audio src={recordedUrl} controls className="w-full" />
                  )}
                </div>
                <p className="text-xs text-gray-500">Проверьте перед отправкой. Можно удалить и перезаписать.</p>
              </div>
            ) : (
              <div className="text-center text-sm text-gray-500 py-10">Нет записи для предпросмотра</div>
            )}

            <div className="flex items-center justify-end gap-2">
              {isRecording ? (
                <>
                  <Button variant="ghost" onClick={cancelRecording}>Отмена</Button>
                  <Button onClick={stopRecording}>Остановить</Button>
                </>
              ) : (
                <>
                  <Button variant="outline" onClick={() => discardRecording(true)}>Удалить</Button>
                  <Button onClick={handleSendRecorded} disabled={!recordedBlob}>Отправить</Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {showProfileSettings && (
        <div className="fixed inset-0 z-40 bg-black/40 flex justify-end">
          <div className="w-full max-w-md bg-white h-full shadow-xl p-6 overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <p className="text-sm uppercase text-gray-500">Профиль</p>
                  <h3 className="text-xl font-semibold">{user.display_name || user.username}</h3>
                </div>
              <Button variant="ghost" size="icon" onClick={() => setShowProfileSettings(false)}>
                ✕
              </Button>
            </div>

            <div className="space-y-4">
              <div className="flex items-center space-x-4">
                <Avatar className="h-16 w-16">
                  <AvatarImage src={user.avatar_path} />
                  <AvatarFallback>{user.display_name?.[0] || user.username[0]}</AvatarFallback>
                </Avatar>
                <div className="space-y-2">
                  <input
                    type="file"
                    id="profile-avatar-input"
                    className="hidden"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      handleAvatarUpload(file);
                      e.target.value = '';
                    }}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => document.getElementById('profile-avatar-input')?.click()}
                    disabled={avatarUploading}
                  >
                    {avatarUploading ? 'Загрузка...' : 'Сменить аватар'}
                  </Button>
                  <p className="text-xs text-gray-500">Поддерживаются изображения JPG/PNG</p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Язык UI</label>
                <select
                  value={uiLang}
                  onChange={(e) => setUiLang(e.target.value as typeof uiLang)}
                  className="w-full border rounded px-3 py-2 text-sm"
                >
                  {languageOptions.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.icon} {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Отображаемое имя</label>
                <Input
                  value={profileDisplayName}
                  onChange={(e) => setProfileDisplayName(e.target.value)}
                  placeholder="Имя в чате"
                />
              </div>

              {contactInfo && contactInfo.id !== user.id && (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-700">Действия</p>
                  <div className="flex items-center space-x-2">
                    <Button variant={isBlocked(contactInfo.id) ? 'secondary' : 'destructive'} onClick={() => toggleBlock(contactInfo.id)}>
                      {isBlocked(contactInfo.id) ? 'Разблокировать' : 'Заблокировать'}
                    </Button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">О себе</label>
                <textarea
                  value={profileBio}
                  onChange={(e) => setProfileBio(e.target.value)}
                  placeholder="Расскажите о себе"
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={4}
                />
              </div>

              {profileMessage && (
                <div className="rounded-md border px-3 py-2 text-sm bg-gray-50">
                  {profileMessage}
                </div>
              )}

              <div className="flex items-center space-x-3">
                <Button onClick={handleProfileSave} disabled={profileSaving}>
                  {profileSaving ? 'Сохранение...' : 'Сохранить'}
                </Button>
                <Button variant="outline" onClick={handleLogout}>
                  Выйти
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {contactInfo && (
        <div className="fixed inset-0 z-40 bg-black/30 flex items-center justify-center">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={contactInfo.avatar_path} />
                  <AvatarFallback>{contactInfo.display_name?.[0] || contactInfo.username[0]}</AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-semibold">{contactInfo.display_name || contactInfo.username}</p>
                  <p className="text-xs text-gray-500">{contactInfo.status}</p>
                </div>
              </div>
              <Button size="icon" variant="ghost" onClick={() => setContactInfo(null)}>✕</Button>
            </div>
            <div className="space-y-2 text-sm text-gray-700">
              <div><span className="font-semibold">Username:</span> {contactInfo.username}</div>
              {contactInfo.bio && <div><span className="font-semibold">Bio:</span> {contactInfo.bio}</div>}
              {contactInfo.last_seen && <div><span className="font-semibold">Last seen:</span> {new Date(contactInfo.last_seen).toLocaleString()}</div>}
            </div>
            <div className="mt-4 flex justify-end space-x-2">
              <Button variant="outline" onClick={() => handleStartChat(contactInfo.id)}>Открыть чат</Button>
              <Button variant={isBlocked(contactInfo.id) ? 'secondary' : 'destructive'} onClick={() => toggleBlock(contactInfo.id)}>
                {isBlocked(contactInfo.id) ? 'Разблокировать' : 'Заблокировать'}
              </Button>
              <Button variant="destructive" onClick={() => { handleRemoveContact(contactInfo.id); setContactInfo(null); }}>
                Удалить
              </Button>
            </div>
          </div>
        </div>
      )}

      {showCreateChatModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-lg space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase text-gray-500">Новый {createChatType === 'group' ? 'групповой чат' : 'канал'}</p>
                <h3 className="text-lg font-semibold">Создать {createChatType}</h3>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setShowCreateChatModal(false)}>✕</Button>
            </div>

            <div className="space-y-2">
              <Input
                placeholder="Название"
                value={createChatName}
                onChange={(e) => setCreateChatName(e.target.value)}
              />
              <Input
                placeholder="Описание"
                value={createChatDescription}
                onChange={(e) => setCreateChatDescription(e.target.value)}
              />
            </div>

            <div>
              <p className="text-sm font-semibold mb-2">Участники</p>
              <div className="max-h-48 overflow-y-auto space-y-1 border rounded p-2">
                {contacts.map((c) => {
                  const checked = createMembers.includes(c.id);
                  return (
                    <label key={c.id} className="flex items-center space-x-2 text-sm">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          setCreateMembers((prev) => {
                            if (e.target.checked) return [...prev, c.id];
                            return prev.filter((id) => id !== c.id);
                          });
                        }}
                      />
                      <span>{c.display_name || c.username}</span>
                    </label>
                  );
                })}
                {contacts.length === 0 && <p className="text-xs text-gray-500">Нет контактов</p>}
              </div>
              <p className="text-xs text-gray-500 mt-1">Выбрано: {createMembers.length}</p>
            </div>

            {createError && <div className="text-sm text-red-600">{createError}</div>}

            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setShowCreateChatModal(false)}>Отмена</Button>
              <Button onClick={handleCreateChat} disabled={!createChatName.trim() || createMembers.size === 0}>Создать</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
