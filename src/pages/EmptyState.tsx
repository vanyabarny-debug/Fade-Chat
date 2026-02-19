import React from 'react';
import { MessageSquare } from 'lucide-react';

export default function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center h-full bg-black text-center p-6">
      <div className="w-24 h-24 rounded-full bg-gray-900 flex items-center justify-center mb-6">
        <MessageSquare className="h-12 w-12 text-purple-500" />
      </div>
      <h2 className="text-2xl font-bold text-white mb-2">Fade Chat</h2>
      <p className="text-gray-400 max-w-md">
        Выберите чат из списка слева или создайте новый, чтобы начать общение.
        Ваши данные хранятся только на этом устройстве.
      </p>
    </div>
  );
}
