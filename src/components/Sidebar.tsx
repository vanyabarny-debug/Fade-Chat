import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../lib/db';
import { useAuth } from '../contexts/AuthContext';
import { Plus, Settings, LogOut, MessageCircle, Search, User, Users, X } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import ProfileSettings from './ProfileSettings';

export default function Sidebar() {
  const [chats, setChats] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [view, setView] = useState<'chats' | 'contacts'>('chats');
  const [showProfile, setShowProfile] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [newChatName, setNewChatName] = useState('');
  const [joinChatId, setJoinChatId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const loadData = async () => {
      const allChats = await db.getChats();
      setChats(allChats.sort((a, b) => b.updatedAt - a.updatedAt));
      const allContacts = await db.getContacts();
      setContacts(allContacts.sort((a, b) => b.lastSeen - a.lastSeen));
    };
    loadData();
    const interval = setInterval(loadData, 2000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const performSearch = async () => {
      if (!searchQuery.trim()) {
        setSearchResults([]);
        return;
      }
      
      const query = searchQuery.toLowerCase();
      const results: any[] = [];

      // Search chats
      chats.forEach(chat => {
        if (chat.name.toLowerCase().includes(query)) {
          results.push({ type: 'chat', data: chat });
        }
      });

      // Search contacts
      contacts.forEach(contact => {
        if (contact.name.toLowerCase().includes(query)) {
          results.push({ type: 'contact', data: contact });
        }
      });

      // Search messages
      for (const chat of chats) {
        const msgs = await db.getMessages(chat.id);
        const found = msgs.filter(m => m.content && m.content.toLowerCase().includes(query));
        if (found.length > 0) {
           results.push({ type: 'message', data: chat, count: found.length });
        }
      }
      
      setSearchResults(results);
    };
    performSearch();
  }, [searchQuery, chats, contacts]);

  const createChat = async () => {
    if (!newChatName.trim()) return;
    const id = uuidv4();
    const chat = {
      id,
      name: newChatName,
      participants: [user!.id],
      isGroup: true,
      updatedAt: Date.now(),
    };
    await db.createChat(chat);
    setNewChatName('');
    setShowCreate(false);
    navigate(`/chat/${id}`);
  };

  const joinChat = async () => {
    if (!joinChatId.trim()) return;
    const existing = await db.getChats();
    if (!existing.find((c) => c.id === joinChatId)) {
      await db.createChat({
        id: joinChatId,
        name: 'New Chat', // Placeholder
        participants: [user!.id],
        isGroup: true,
        updatedAt: Date.now(),
      });
    }
    setJoinChatId('');
    setShowCreate(false);
    navigate(`/chat/${joinChatId}`);
  };

  const startDirectChat = async (contact: any) => {
    const id = uuidv4();
    const chat = {
      id,
      name: contact.name,
      participants: [user!.id, contact.id],
      isGroup: false,
      updatedAt: Date.now(),
    };
    await db.createChat(chat);
    navigate(`/chat/${id}`);
  };

  return (
    <div className="flex flex-col h-full bg-black border-r border-white/10">
      {/* Header */}
      <div className="p-4 flex items-center justify-between border-b border-white/10">
        <div 
          className="flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity"
          onClick={() => setShowProfile(true)}
        >
          <div 
            className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-lg bg-neutral-900"
            style={{ backgroundColor: user?.color || '#000' }}
          >
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div className="flex flex-col">
            <span className="font-semibold text-white text-sm">{user?.name}</span>
            <span className="text-xs text-neutral-500">В сети</span>
          </div>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={() => setShowCreate(!showCreate)} 
            className="p-2 rounded-full hover:bg-white/10 text-neutral-400 hover:text-white transition-colors"
          >
            <Plus className="h-5 w-5" />
          </button>
          <button 
            onClick={logout} 
            className="p-2 rounded-full hover:bg-white/10 text-neutral-400 hover:text-red-400 transition-colors"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-white/5">
        <button
          onClick={() => setView('chats')}
          className={`flex-1 py-3 text-sm font-medium transition-all ${view === 'chats' ? 'text-white border-b-2 border-white' : 'text-neutral-500 hover:text-neutral-300 border-b-2 border-transparent'}`}
        >
          Чаты
        </button>
        <button
          onClick={() => setView('contacts')}
          className={`flex-1 py-3 text-sm font-medium transition-all ${view === 'contacts' ? 'text-white border-b-2 border-white' : 'text-neutral-500 hover:text-neutral-300 border-b-2 border-transparent'}`}
        >
          Контакты
        </button>
      </div>

      {/* Create/Join Section */}
      {showCreate && (
        <div className="p-4 bg-black border-b border-white/10 space-y-3 animate-in slide-in-from-top-2">
          <input
            type="text"
            placeholder="Название нового чата"
            className="w-full bg-neutral-900 rounded-3xl px-4 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
            value={newChatName}
            onChange={(e) => setNewChatName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && createChat()}
          />
          <button 
            onClick={createChat}
            className="w-full py-2 rounded-3xl text-sm font-medium text-white bg-purple-600 hover:bg-purple-500 transition-colors"
          >
            Создать чат
          </button>
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/10"></div>
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-2 bg-black text-neutral-500">или</span>
            </div>
          </div>
          <input
            type="text"
            placeholder="ID чата для входа"
            className="w-full bg-neutral-900 rounded-3xl px-4 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
            value={joinChatId}
            onChange={(e) => setJoinChatId(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && joinChat()}
          />
          <button 
            onClick={joinChat}
            className="w-full py-2 rounded-3xl text-sm font-medium text-white bg-neutral-800 hover:bg-neutral-700 transition-colors"
          >
            Присоединиться
          </button>
        </div>
      )}

      {/* Search */}
      <div className="p-4">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-500" />
          <input 
            type="text" 
            placeholder="Поиск" 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-neutral-900 rounded-3xl pl-10 pr-10 py-2 text-sm text-white placeholder:text-neutral-500 focus:ring-1 focus:ring-white/20"
          />
          {searchQuery && (
            <button 
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-white/10"
            >
              <X className="h-3 w-3 text-neutral-500" />
            </button>
          )}
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-2 space-y-1">
        {searchQuery ? (
          <>
            {searchResults.map((item, index) => (
              <div
                key={index}
                onClick={() => item.type === 'chat' || item.type === 'message' ? navigate(`/chat/${item.data.id}`) : startDirectChat(item.data)}
                className="group flex items-center gap-3 p-3 rounded-3xl cursor-pointer hover:bg-white/5 transition-colors"
              >
                <div className="w-12 h-12 rounded-full bg-neutral-900 flex items-center justify-center flex-shrink-0">
                  {item.type === 'contact' ? (
                    <span className="font-bold text-white">{item.data.name.charAt(0).toUpperCase()}</span>
                  ) : (
                    <MessageCircle className="h-6 w-6 text-neutral-400 group-hover:text-purple-400 transition-colors" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-white font-medium truncate">{item.data.name}</h3>
                  <p className="text-xs text-neutral-500 truncate">
                    {item.type === 'chat' ? 'Чат' : item.type === 'contact' ? 'Контакт' : `Найдено: ${item.count}`}
                  </p>
                </div>
              </div>
            ))}
            {searchResults.length === 0 && (
              <div className="text-center py-10 text-neutral-500 text-sm">
                Ничего не найдено
              </div>
            )}
          </>
        ) : view === 'chats' ? (
          <>
            {chats.map((chat) => (
              <div
                key={chat.id}
                onClick={() => navigate(`/chat/${chat.id}`)}
                className="group flex items-center gap-3 p-3 rounded-3xl cursor-pointer hover:bg-white/5 transition-colors"
              >
                <div className="w-12 h-12 rounded-full bg-neutral-900 flex items-center justify-center flex-shrink-0">
                  <MessageCircle className="h-6 w-6 text-neutral-400 group-hover:text-purple-400 transition-colors" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-baseline">
                    <h3 className="text-white font-medium truncate">{chat.name}</h3>
                  </div>
                  <p className="text-sm text-neutral-500 truncate">
                    {chat.lastMessage || 'Нет сообщений'}
                  </p>
                </div>
              </div>
            ))}
            {chats.length === 0 && (
              <div className="text-center py-10 text-neutral-500 text-sm">
                Нет активных чатов
              </div>
            )}
          </>
        ) : (
          <>
            {contacts.map((contact) => (
              <div
                key={contact.id}
                onClick={() => startDirectChat(contact)}
                className="group flex items-center gap-3 p-3 rounded-3xl cursor-pointer hover:bg-white/5 transition-colors"
              >
                <div 
                  className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold"
                  style={{ backgroundColor: contact.color || '#000' }}
                >
                  {contact.name.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-white font-medium truncate">{contact.name}</h3>
                  <p className="text-xs text-neutral-500 truncate">
                    ID: {contact.id.slice(0, 8)}...
                  </p>
                </div>
              </div>
            ))}
            {contacts.length === 0 && (
              <div className="text-center py-10 text-neutral-500 text-sm">
                Нет контактов
              </div>
            )}
          </>
        )}
      </div>

      {showProfile && <ProfileSettings onClose={() => setShowProfile(false)} />}
    </div>
  );
}
