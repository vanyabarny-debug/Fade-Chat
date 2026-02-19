import React, { createContext, useContext, useEffect, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../lib/db';

interface User {
  id: string;
  name: string;
  avatar?: string;
  color?: string;
}

interface AuthContextType {
  user: User | null;
  login: (name: string) => Promise<void>;
  updateProfile: (updates: Partial<User>) => Promise<void>;
  logout: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  login: async () => {},
  updateProfile: async () => {},
  logout: () => {},
  loading: true,
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkUser = async () => {
      const storedId = localStorage.getItem('userId');
      if (storedId) {
        const userData = await db.getUser(storedId);
        if (userData) {
          setUser(userData);
        }
      }
      setLoading(false);
    };
    checkUser();
  }, []);

  const login = async (name: string) => {
    const id = uuidv4();
    // Random color generation
    const colors = ['#ef4444', '#f97316', '#f59e0b', '#84cc16', '#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#d946ef', '#f43f5e'];
    const color = colors[Math.floor(Math.random() * colors.length)];
    
    const newUser = { id, name, color, createdAt: Date.now() };
    await db.createUser(newUser);
    localStorage.setItem('userId', id);
    setUser(newUser);
  };

  const updateProfile = async (updates: Partial<User>) => {
    if (!user) return;
    const updatedUser = { ...user, ...updates };
    await db.createUser(updatedUser as any); // db.createUser uses put, so it updates if key exists
    setUser(updatedUser);
  };

  const logout = () => {
    localStorage.removeItem('userId');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, updateProfile, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};
