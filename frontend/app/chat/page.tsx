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
  const router = useRouter();

  useEffect(() => {
    if (user) {
      userRef.current = user;
    }
  }, [user]);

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
          return [...prev, messageData];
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
    websocket.on('status_update', (data: { user_id: string; status: string }) => {
      // Update user status
    });
    setWs(websocket);

    // Fetch ads
    loadAds();

    return () => {
      websocket.disconnect();
      if (adRotationRef.current) {
        clearTimeout(adRotationRef.current);
      }
    };
  }, [router]);

  useEffect(() => {
    if (selectedChat) {
      loadMessages(selectedChat.id);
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
      setMessages(messagesData);
      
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
      // Send file/image
      try {
        // First upload the file
        const uploadedFile = await filesAPI.upload(file);
        
        // Then send message with file
        const message = await chatsAPI.sendMessage(selectedChat.id, {
          content: file.name,
          message_type: file.type.startsWith('image/') ? 'image' : 'file',
          file_id: uploadedFile.id,
        });
        setMessages((prev) => [...prev, message]);
        setMessageInput('');
        
        // Scroll to bottom after sending
        setTimeout(() => {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      } catch (error) {
        console.error('Failed to send file:', error);
      }
    } else if (messageInput.trim()) {
      // Send text message
      try {
        const message = await chatsAPI.sendMessage(selectedChat.id, {
          content: messageInput,
          message_type: 'text',
        });
        setMessages((prev) => [...prev, message]);
        setMessageInput('');
        
        // Scroll to bottom after sending
        setTimeout(() => {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      } catch (error) {
        console.error('Failed to send message:', error);
      }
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
      const response = await usersAPI.uploadAvatar(user.id, file);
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
              ⚙️
            </Button>
            <Button variant="ghost" size="icon" onClick={handleLogout} title="Выйти">
              🚪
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
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{contact.display_name || contact.username}</p>
                    <p className="text-xs text-gray-500 truncate">{contact.status || 'offline'}</p>
                  </div>
                  <div className="flex items-center space-x-1">
                    <Button size="sm" variant="ghost" onClick={() => setContactInfo(contact)}>Info</Button>
                    <Button size="sm" variant="outline" onClick={() => handleStartChat(contact.id)}>Chat</Button>
                    <Button size="sm" variant="destructive" onClick={() => handleRemoveContact(contact.id)}>✕</Button>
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
          </div>
          {chats.length === 0 ? (
            <div className="p-4 text-center text-gray-500 text-sm">
              No chats yet. Start a conversation with a contact!
            </div>
          ) : (
            chats.map((chat) => {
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
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowJitsi(true)}
              >
                📹 Video Call
              </Button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((message) => (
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
                  accept="image/*,*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleSendMessage(file);
                    }
                    // Reset input
                    e.target.value = '';
                  }}
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => document.getElementById('file-input')?.click()}
                  type="button"
                >
                  📎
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
                  😊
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
                  🧩
                </Button>
                <Input
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      handleSendMessage();
                    }
                  }}
                  placeholder="Type a message..."
                />
                <Button onClick={() => handleSendMessage()}>Send</Button>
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
                <label className="text-sm font-medium text-gray-700">Отображаемое имя</label>
                <Input
                  value={profileDisplayName}
                  onChange={(e) => setProfileDisplayName(e.target.value)}
                  placeholder="Имя в чате"
                />
              </div>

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
              <Button variant="destructive" onClick={() => { handleRemoveContact(contactInfo.id); setContactInfo(null); }}>Удалить</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
