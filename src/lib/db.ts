import { openDB, DBSchema } from 'idb';

interface SecChatDB extends DBSchema {
  users: {
    key: string;
    value: {
      id: string;
      name: string;
      avatar?: string;
      color?: string;
      createdAt: number;
    };
  };
  chats: {
    key: string;
    value: {
      id: string;
      name: string;
      participants: string[]; // User IDs
      lastMessage?: string;
      updatedAt: number;
      isGroup: boolean;
    };
  };
  contacts: {
    key: string;
    value: {
      id: string;
      name: string;
      color?: string;
      lastSeen: number;
    };
  };
  messages: {
    key: string;
    value: {
      id: string;
      chatId: string;
      senderId: string;
      senderName?: string;
      senderColor?: string;
      content: string; // Text or File Metadata (JSON)
      type: 'text' | 'image' | 'file' | 'audio' | 'video';
      timestamp: number;
      fileData?: ArrayBuffer; // Stored directly in DB for simplicity
    };
    indexes: { 'by-chat': string };
  };
}

const DB_NAME = 'secchat-db';
const DB_VERSION = 1;

export const initDB = async () => {
  return openDB<SecChatDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('users')) {
        db.createObjectStore('users', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('chats')) {
        db.createObjectStore('chats', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('contacts')) {
        db.createObjectStore('contacts', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('messages')) {
        const messageStore = db.createObjectStore('messages', { keyPath: 'id' });
        messageStore.createIndex('by-chat', 'chatId');
      }
    },
  });
};

export const db = {
  async getUser(id: string) {
    const db = await initDB();
    return db.get('users', id);
  },
  async createUser(user: { id: string; name: string }) {
    const db = await initDB();
    return db.put('users', { ...user, createdAt: Date.now() });
  },
  async getChats() {
    const db = await initDB();
    return db.getAll('chats');
  },
  async getContacts() {
    const db = await initDB();
    return db.getAll('contacts');
  },
  async saveContact(contact: { id: string; name: string; color?: string }) {
    const db = await initDB();
    return db.put('contacts', { ...contact, lastSeen: Date.now() });
  },
  async createChat(chat: { id: string; name: string; participants: string[]; isGroup: boolean }) {
    const db = await initDB();
    return db.put('chats', { ...chat, updatedAt: Date.now() });
  },
  async addMessage(message: { id: string; chatId: string; senderId: string; senderName?: string; senderColor?: string; content: string; type: 'text' | 'image' | 'file' | 'audio' | 'video'; fileData?: ArrayBuffer }) {
    const db = await initDB();
    return db.put('messages', { ...message, timestamp: Date.now() });
  },
  async getMessages(chatId: string) {
    const db = await initDB();
    return db.getAllFromIndex('messages', 'by-chat', chatId);
  },
};
