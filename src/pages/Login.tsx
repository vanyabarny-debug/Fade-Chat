import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { MessageSquare, ArrowRight } from 'lucide-react';

export default function Login() {
  const [name, setName] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await login(name);
    navigate('/');
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-black text-white p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="flex flex-col items-center">
          <div className="w-20 h-20 rounded-3xl lilac-gradient flex items-center justify-center mb-6 shadow-2xl shadow-purple-900/50">
            <MessageSquare className="h-10 w-10 text-white" />
          </div>
          <h2 className="text-3xl font-bold tracking-tight text-center">
            Fade Chat
          </h2>
          <p className="mt-2 text-center text-gray-400">
            Безопасный P2P мессенджер
          </p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label htmlFor="name" className="sr-only">
                Ваше имя
              </label>
              <input
                id="name"
                name="name"
                type="text"
                required
                className="relative block w-full rounded-2xl border border-gray-800 bg-gray-900 px-4 py-4 text-white placeholder-gray-500 focus:z-10 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500 transition-colors"
                placeholder="Введите ваше имя"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            className="group relative flex w-full justify-center rounded-2xl lilac-gradient py-4 px-4 text-sm font-bold text-white hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 focus:ring-offset-gray-900 transition-all"
          >
            <span className="absolute inset-y-0 left-0 flex items-center pl-3">
              {/* Icon if needed */}
            </span>
            Начать общение
            <ArrowRight className="ml-2 h-5 w-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
