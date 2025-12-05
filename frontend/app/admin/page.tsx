'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  adminAPI,
  User,
  Chat,
  Message,
  StickerPack,
  Sticker,
  AdminSystemHealth,
  Ad,
} from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function AdminPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [selectedChat, setSelectedChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [packs, setPacks] = useState<StickerPack[]>([]);
  const [selectedPack, setSelectedPack] = useState<StickerPack | null>(null);
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [newPackName, setNewPackName] = useState('');
  const [newPackDesc, setNewPackDesc] = useState('');
  const [newStickerName, setNewStickerName] = useState('');
  const [newStickerUrl, setNewStickerUrl] = useState('');
  const [health, setHealth] = useState<AdminSystemHealth | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [ads, setAds] = useState<Ad[]>([]);
  const [newAd, setNewAd] = useState<{ title: string; placement: string; ad_type: string; content?: string; image_url?: string; link_url?: string }>({
    title: '',
    placement: 'chat_top',
    ad_type: 'text',
    content: '',
    image_url: '',
    link_url: '',
  });
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    try {
      setError(null);
      const [u, c, p, h, l, a] = await Promise.all([
        adminAPI.listUsers(),
        adminAPI.listChats(),
        adminAPI.listPacks(),
        adminAPI.systemHealth(),
        adminAPI.systemLogs(100),
        adminAPI.listAds(),
      ]);
      setUsers(u);
      setChats(c);
      setPacks(p);
      setHealth(h);
      setLogs(l.lines || []);
      setAds(a);
    } catch (e: any) {
      setError('Нет доступа или ошибка загрузки');
      // если 401/403 — отправляем на главную
      if (e?.response?.status === 401 || e?.response?.status === 403) {
        router.push('/');
      }
    }
  };

  const loadMessages = async (chat: Chat) => {
    try {
      const msgs = await adminAPI.getChatMessages(chat.id, 200, 0);
      setSelectedChat(chat);
      setMessages(msgs);
    } catch (e) {
      setError('Не удалось загрузить сообщения');
    }
  };

  const loadStickers = async (pack: StickerPack) => {
    try {
      const items = await adminAPI.listStickers(pack.id);
      setSelectedPack(pack);
      setStickers(items);
    } catch (e) {
      setError('Не удалось загрузить стикеры');
    }
  };

  const handleBan = async (id: string, action: 'ban' | 'unban') => {
    try {
      if (action === 'ban') await adminAPI.banUser(id);
      else await adminAPI.unbanUser(id);
      const u = await adminAPI.listUsers();
      setUsers(u);
    } catch {
      setError('Не удалось обновить пользователя');
    }
  };

  const handleArchive = async (chat: Chat, archive: boolean) => {
    try {
      if (archive) await adminAPI.archiveChat(chat.id);
      else await adminAPI.unarchiveChat(chat.id);
      const c = await adminAPI.listChats();
      setChats(c);
    } catch {
      setError('Не удалось изменить чат');
    }
  };

  const handleRename = async (chat: Chat, name: string) => {
    try {
      await adminAPI.renameChat(chat.id, { name });
      const c = await adminAPI.listChats();
      setChats(c);
    } catch {
      setError('Не удалось переименовать чат');
    }
  };

  const handleCreatePack = async () => {
    if (!newPackName.trim()) return;
    await adminAPI.createPack({ name: newPackName, description: newPackDesc });
    setNewPackName('');
    setNewPackDesc('');
    const p = await adminAPI.listPacks();
    setPacks(p);
  };

  const handleCreateSticker = async () => {
    if (!selectedPack || !newStickerName.trim() || !newStickerUrl.trim()) return;
    await adminAPI.createSticker(selectedPack.id, { name: newStickerName, image_url: newStickerUrl });
    setNewStickerName('');
    setNewStickerUrl('');
    loadStickers(selectedPack);
  };

  const handleCreateAd = async () => {
    if (!newAd.title.trim()) return;
    await adminAPI.createAd({
      title: newAd.title,
      placement: newAd.placement,
      ad_type: newAd.ad_type,
      content: newAd.content,
      image_url: newAd.image_url,
      link_url: newAd.link_url,
      is_active: true,
    });
    setNewAd({ ...newAd, title: '', content: '', image_url: '', link_url: '' });
    const a = await adminAPI.listAds();
    setAds(a);
  };

  const handleToggleAd = async (id: string) => {
    await adminAPI.toggleAd(id);
    const a = await adminAPI.listAds();
    setAds(a);
  };

  const handleDeleteAd = async (id: string) => {
    await adminAPI.deleteAd(id);
    const a = await adminAPI.listAds();
    setAds(a);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
        <div className="space-x-2">
          <Button variant="outline" onClick={loadAll}>Обновить</Button>
        </div>
      </div>

      {error && <div className="p-3 bg-red-100 border text-red-700 rounded">{error}</div>}

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="border rounded p-4">
          <h2 className="font-semibold mb-2">Пользователи</h2>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {users.map((u) => (
              <div key={u.id} className="border rounded p-2 flex items-center justify-between">
                <div>
                  <div className="font-medium">{u.display_name || u.username}</div>
                  <div className="text-xs text-gray-500">{u.email} • {u.status}</div>
                  {u.banned_at && <div className="text-xs text-red-600">Забанен</div>}
                  {u.is_admin && <div className="text-xs text-blue-600">Admin</div>}
                </div>
                <div className="space-x-2">
                  {u.banned_at ? (
                    <Button size="sm" onClick={() => handleBan(u.id, 'unban')}>Unban</Button>
                  ) : (
                    <Button size="sm" variant="destructive" onClick={() => handleBan(u.id, 'ban')}>Ban</Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="border rounded p-4">
          <h2 className="font-semibold mb-2">Чаты</h2>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {chats.map((c) => (
              <div key={c.id} className="border rounded p-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">{c.name || 'Chat'} ({c.chat_type})</div>
                    {c.archived && <div className="text-xs text-orange-600">Archived</div>}
                  </div>
                  <div className="space-x-1">
                    <Button size="sm" variant="outline" onClick={() => loadMessages(c)}>Msgs</Button>
                    <Button size="sm" variant="outline" onClick={() => handleArchive(c, !c.archived)}>
                      {c.archived ? 'Unarchive' : 'Archive'}
                    </Button>
                  </div>
                </div>
                <div className="mt-2 flex space-x-2">
                  <Input
                    placeholder="Новое имя"
                    onBlur={(e) => e.target.value && handleRename(c, e.target.value)}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border rounded p-4">
        <h2 className="font-semibold mb-2">Сообщения (read-only)</h2>
        {selectedChat ? <div className="text-sm text-gray-500 mb-2">Чат: {selectedChat.name || selectedChat.id}</div> : null}
        <div className="max-h-96 overflow-y-auto space-y-2">
          {messages.map((m) => (
            <div key={m.id} className="border rounded p-2">
              <div className="text-xs text-gray-500 flex justify-between">
                <span>{m.sender.display_name || m.sender.username}</span>
                <span>{new Date(m.created_at).toLocaleString()}</span>
              </div>
              <div className="mt-1">
                {m.message_type === 'sticker' ? (
                  <img src={m.content} alt="sticker" className="h-16 w-16 object-contain" />
                ) : (
                  <p>{m.content}</p>
                )}
              </div>
            </div>
          ))}
          {messages.length === 0 && <div className="text-sm text-gray-500">Выберите чат для просмотра сообщений.</div>}
        </div>
      </section>

      <section className="border rounded p-4">
        <h2 className="font-semibold mb-2">Стикеры</h2>
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="lg:w-1/2 space-y-3">
            <div className="flex space-x-2">
              <Input placeholder="Название пака" value={newPackName} onChange={(e) => setNewPackName(e.target.value)} />
              <Input placeholder="Описание" value={newPackDesc} onChange={(e) => setNewPackDesc(e.target.value)} />
              <Button onClick={handleCreatePack}>Создать</Button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {packs.map((p) => (
                <div key={p.id} className="border rounded p-2 flex justify-between items-center">
                  <div>
                    <div className="font-medium">{p.name}</div>
                    <div className="text-xs text-gray-500">{p.description}</div>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => loadStickers(p)}>Открыть</Button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:w-1/2 space-y-3">
            {selectedPack ? (
              <>
                <div className="flex items-center justify-between">
                  <div className="font-semibold">{selectedPack.name}</div>
                  <div className="flex space-x-2">
                    <Input placeholder="Имя" value={newStickerName} onChange={(e) => setNewStickerName(e.target.value)} />
                    <Input placeholder="URL" value={newStickerUrl} onChange={(e) => setNewStickerUrl(e.target.value)} />
                    <Button onClick={handleCreateSticker}>Добавить</Button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto">
                  {stickers.map((s) => (
                    <div key={s.id} className="border rounded p-2 flex items-center space-x-2">
                      <img src={s.image_url} alt={s.name} className="h-12 w-12 object-contain" />
                      <div>
                        <div className="font-medium text-sm">{s.name}</div>
                        <div className="text-xs text-gray-500">{s.is_active ? 'active' : 'disabled'}</div>
                      </div>
                    </div>
                  ))}
                  {stickers.length === 0 && <div className="text-sm text-gray-500">Нет стикеров</div>}
                </div>
              </>
            ) : (
              <div className="text-sm text-gray-500">Выберите пак</div>
            )}
          </div>
        </div>
      </section>

      <section className="border rounded p-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <h2 className="font-semibold mb-2">System</h2>
          {health ? (
            <div className="space-y-1 text-sm">
              <div>Uptime: {Math.round(health.uptime_seconds / 60)} мин</div>
              <div>RAM: {(health.memory.used / 1024 / 1024).toFixed(1)} / {(health.memory.total / 1024 / 1024).toFixed(1)} MB</div>
              <div>Load: {health.load_average.one.toFixed(2)} {health.load_average.five.toFixed(2)} {health.load_average.fifteen.toFixed(2)}</div>
              <div>DB pool: conn {health.db_pool.connections} / idle {health.db_pool.idle} / acquired {health.db_pool.acquired}</div>
            </div>
          ) : (
            <div className="text-sm text-gray-500">Нет данных</div>
          )}
        </div>
        <div>
          <h2 className="font-semibold mb-2">Логи</h2>
          <pre className="bg-black text-green-300 text-xs rounded p-3 max-h-64 overflow-y-auto">
            {logs.join('\n')}
          </pre>
        </div>
      </section>

      <section className="border rounded p-4">
        <h2 className="font-semibold mb-2">Реклама</h2>
        <div className="space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-2">
            <Input placeholder="Заголовок" value={newAd.title} onChange={(e) => setNewAd({ ...newAd, title: e.target.value })} />
            <Input placeholder="Ссылка" value={newAd.link_url} onChange={(e) => setNewAd({ ...newAd, link_url: e.target.value })} />
            <Input placeholder="Изображение URL" value={newAd.image_url} onChange={(e) => setNewAd({ ...newAd, image_url: e.target.value })} />
            <select
              className="border rounded px-2 py-1"
              value={newAd.placement}
              onChange={(e) => setNewAd({ ...newAd, placement: e.target.value })}
            >
              <option value="chat_top">chat_top</option>
              <option value="sidebar_bottom">sidebar_bottom</option>
            </select>
            <select
              className="border rounded px-2 py-1"
              value={newAd.ad_type}
              onChange={(e) => setNewAd({ ...newAd, ad_type: e.target.value })}
            >
              <option value="text">text</option>
              <option value="banner">banner</option>
            </select>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-2">
            <Input placeholder="Текст" value={newAd.content} onChange={(e) => setNewAd({ ...newAd, content: e.target.value })} />
            <Button onClick={handleCreateAd}>Создать объявление</Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-96 overflow-y-auto">
            {ads.map((ad) => (
              <div key={ad.id} className="border rounded p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold">{ad.title}</div>
                    <div className="text-xs text-gray-500">{ad.placement} • {ad.ad_type}</div>
                  </div>
                  <div className="space-x-1">
                    <Button size="sm" variant="outline" onClick={() => handleToggleAd(ad.id)}>
                      {ad.is_active ? 'Выключить' : 'Включить'}
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => handleDeleteAd(ad.id)}>
                      Удалить
                    </Button>
                  </div>
                </div>
                {ad.image_url && (
                  <img src={ad.image_url} alt={ad.title} className="h-24 w-full object-contain rounded" />
                )}
                {ad.content && <div className="text-sm text-gray-700">{ad.content}</div>}
                {ad.link_url && (
                  <a className="text-xs text-blue-600 underline" href={ad.link_url} target="_blank" rel="noreferrer">
                    {ad.link_url}
                  </a>
                )}
                <div className="text-xs text-gray-500">Статус: {ad.is_active ? 'active' : 'disabled'}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
