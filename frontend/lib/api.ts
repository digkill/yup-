import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
const WS_URL = process.env.NEXT_PUBLIC_WS_URL || API_URL.replace('http', 'ws');

const api = axios.create({
  baseURL: `${API_URL}/api`,
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export interface User {
  id: string;
  username: string;
  email?: string;
  display_name?: string;
  bio?: string;
  avatar_path?: string;
  status: string;
  last_seen?: string;
  banned_at?: string;
  is_admin?: boolean;
}

export interface Chat {
  id: string;
  chat_type: string;
  name?: string;
  description?: string;
  avatar_path?: string;
  created_by: string;
  archived?: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChatMember {
  id: string;
  chat_id: string;
  user_id: string;
  role?: string;
  joined_at?: string;
}

export interface Message {
  id: string;
  chat_id: string;
  sender: User;
  content?: string;
  message_type: string;
  file?: {
    id: string;
    filename: string;
    original_filename: string;
    mime_type: string;
    file_size: number;
  };
  reply_to_id?: string;
  edited_at?: string;
  created_at: string;
}

export const authAPI = {
  register: async (username: string, email: string, password: string, display_name?: string) => {
    const response = await api.post('/auth/register', {
      username,
      email,
      password,
      display_name,
    });
    if (response.data.token) {
      localStorage.setItem('token', response.data.token);
    }
    return response.data;
  },
  login: async (email: string, password: string) => {
    const response = await api.post('/auth/login', { email, password });
    if (response.data.token) {
      localStorage.setItem('token', response.data.token);
    }
    return response.data;
  },
  getMe: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  },
  logout: () => {
    localStorage.removeItem('token');
  },
};

export const usersAPI = {
  search: async (query: string) => {
    const response = await api.get('/users/search', { params: { q: query } });
    return response.data;
  },
  get: async (id: string) => {
    const response = await api.get(`/users/${id}`);
    return response.data;
  },
  updateProfile: async (id: string, data: { display_name?: string; bio?: string }) => {
    const response = await api.put(`/users/${id}/profile`, data);
    return response.data;
  },
  uploadAvatar: async (id: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post(`/users/${id}/avatar`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        'X-Filename': file.name,
      },
    });
    return response.data;
  },
};

export const contactsAPI = {
  get: async () => {
    const response = await api.get('/contacts');
    return response.data;
  },
  add: async (contact_id: string) => {
    const response = await api.post('/contacts', { contact_id });
    return response.data;
  },
  remove: async (id: string) => {
    await api.delete(`/contacts/${id}`);
  },
};

export const chatsAPI = {
  get: async () => {
    const response = await api.get('/chats');
    return response.data;
  },
  create: async (data: {
    chat_type: string;
    name?: string;
    description?: string;
    member_ids: string[];
  }) => {
    const response = await api.post('/chats', data);
    return response.data;
  },
  getChat: async (id: string) => {
    const response = await api.get(`/chats/${id}`);
    return response.data;
  },
  getMessages: async (id: string, limit = 50, offset = 0) => {
    const response = await api.get(`/chats/${id}/messages`, {
      params: { limit, offset },
    });
    return response.data;
  },
  getMembers: async (id: string) => {
    const response = await api.get(`/chats/${id}/members`);
    return response.data;
  },
  sendMessage: async (id: string, data: {
    content?: string;
    message_type: string;
    file_id?: string;
    reply_to_id?: string;
  }) => {
    const response = await api.post(`/chats/${id}/messages`, data);
    return response.data;
  },
};

export const groupsAPI = {
  create: async (data: {
    name: string;
    description?: string;
    avatar_path?: string;
    member_ids: string[];
  }) => {
    const response = await api.post('/groups', data);
    return response.data;
  },
  get: async (id: string) => {
    const response = await api.get(`/groups/${id}`);
    return response.data;
  },
  update: async (id: string, data: {
    name?: string;
    description?: string;
    avatar_path?: string;
  }) => {
    const response = await api.put(`/groups/${id}`, data);
    return response.data;
  },
  getMembers: async (id: string) => {
    const response = await api.get(`/groups/${id}/members`);
    return response.data;
  },
  addMember: async (id: string, user_id: string) => {
    await api.post(`/groups/${id}/members`, { user_id });
  },
  removeMember: async (id: string, user_id: string) => {
    await api.delete(`/groups/${id}/members/${user_id}`);
  },
  delete: async (id: string) => {
    await api.delete(`/groups/${id}`);
  },
};

export const channelsAPI = {
  create: async (data: {
    name: string;
    description?: string;
    avatar_path?: string;
    is_public: boolean;
  }) => {
    const response = await api.post('/channels', data);
    return response.data;
  },
  get: async (id: string) => {
    const response = await api.get(`/channels/${id}`);
    return response.data;
  },
  update: async (id: string, data: {
    name?: string;
    description?: string;
    avatar_path?: string;
    is_public?: boolean;
  }) => {
    const response = await api.put(`/channels/${id}`, data);
    return response.data;
  },
  getMessages: async (id: string, limit = 50, offset = 0) => {
    const response = await api.get(`/channels/${id}/messages`, {
      params: { limit, offset },
    });
    return response.data;
  },
  sendMessage: async (id: string, data: {
    content?: string;
    message_type: string;
    file_id?: string;
    reply_to_id?: string;
  }) => {
    const response = await api.post(`/channels/${id}/messages`, data);
    return response.data;
  },
  delete: async (id: string) => {
    await api.delete(`/channels/${id}`);
  },
};

export const filesAPI = {
  upload: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post('/files/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },
  get: (id: string) => {
    return `${API_URL}/api/files/${id}`;
  },
};

export interface AdminSystemHealth {
  uptime_seconds: number;
  memory: { used: number; total: number };
  load_average: { one: number; five: number; fifteen: number };
  db_pool: { connections: number; acquired: number; idle: number };
}

export interface StickerPack {
  id: string;
  name: string;
  description?: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Sticker {
  id: string;
  pack_id: string;
  name: string;
  image_url: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Ad {
  id: string;
  title: string;
  content?: string;
  image_url?: string;
  link_url?: string;
  placement: string;
  ad_type: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export const adminAPI = {
  listUsers: async () => (await api.get('/admin/users')).data,
  banUser: async (id: string) => api.post(`/admin/users/${id}/ban`),
  unbanUser: async (id: string) => api.post(`/admin/users/${id}/unban`),
  listChats: async () => (await api.get('/admin/chats')).data,
  renameChat: async (id: string, data: { name?: string; description?: string }) =>
    api.put(`/admin/chats/${id}/rename`, data),
  archiveChat: async (id: string) => api.post(`/admin/chats/${id}/archive`),
  unarchiveChat: async (id: string) => api.post(`/admin/chats/${id}/unarchive`),
  getChatMessages: async (id: string, limit = 50, offset = 0) =>
    (await api.get(`/admin/chats/${id}/messages`, { params: { limit, offset } })).data,
  listPacks: async () => (await api.get('/admin/stickers/packs')).data,
  createPack: async (data: { name: string; description?: string; is_active?: boolean }) =>
    (await api.post('/admin/stickers/packs', data)).data,
  updatePack: async (id: string, data: { name?: string; description?: string; is_active?: boolean }) =>
    api.put(`/admin/stickers/packs/${id}`, data),
  deletePack: async (id: string) => api.delete(`/admin/stickers/packs/${id}`),
  listStickers: async (packId: string) =>
    (await api.get(`/admin/stickers/packs/${packId}/items`)).data,
  createSticker: async (packId: string, data: { name: string; image_url: string; is_active?: boolean }) =>
    (await api.post(`/admin/stickers/packs/${packId}/items`, data)).data,
  updateSticker: async (id: string, data: { name?: string; image_url?: string; is_active?: boolean }) =>
    api.put(`/admin/stickers/items/${id}`, data),
  deleteSticker: async (id: string) => api.delete(`/admin/stickers/items/${id}`),
  listAds: async () => (await api.get('/admin/ads')).data,
  createAd: async (data: Partial<Ad> & { title: string; placement: string; ad_type: string }) =>
    (await api.post('/admin/ads', data)).data,
  updateAd: async (id: string, data: Partial<Ad>) =>
    api.put(`/admin/ads/${id}`, data),
  deleteAd: async (id: string) => api.delete(`/admin/ads/${id}`),
  toggleAd: async (id: string) => api.post(`/admin/ads/${id}/toggle`),
  systemHealth: async (): Promise<AdminSystemHealth> => (await api.get('/admin/system/health')).data,
  systemLogs: async (lines = 200) =>
    (await api.get('/admin/system/logs', { params: { lines } })).data,
};

export const adsAPI = {
  listActive: async (placement: string) =>
    (await api.get('/ads', { params: { placement } })).data as Ad[],
};

export default api;
