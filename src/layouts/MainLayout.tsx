import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { clsx } from 'clsx';

export default function MainLayout() {
  const location = useLocation();
  // Check if we are in a chat room (e.g. /chat/xyz)
  const isChatOpen = location.pathname.startsWith('/chat/');

  return (
    <div className="flex h-screen bg-black text-white overflow-hidden">
      {/* Sidebar: Hidden on mobile if chat is open. Always visible on desktop (md:flex). */}
      <div className={clsx(
        "w-full md:w-80 flex-shrink-0 border-r border-white/10 bg-gray-900 flex flex-col",
        isChatOpen ? "hidden md:flex" : "flex"
      )}>
         <Sidebar />
      </div>

      {/* Main Content: Hidden on mobile if chat is CLOSED. Always visible on desktop. */}
      <div className={clsx(
        "flex-1 flex flex-col min-w-0 bg-black",
        !isChatOpen ? "hidden md:flex" : "flex"
      )}>
         <Outlet />
      </div>
    </div>
  );
}
