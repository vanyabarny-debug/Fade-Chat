/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { SocketProvider } from './contexts/SocketContext';
import { PeerProvider } from './contexts/PeerContext';
import Login from './pages/Login';
import ChatRoom from './pages/ChatRoom';
import EmptyState from './pages/EmptyState';
import MainLayout from './layouts/MainLayout';
import './index.css';

const ProtectedRoute = ({ children }: { children: JSX.Element }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex h-screen items-center justify-center bg-black text-white">Loading...</div>;
  if (!user) return <Navigate to="/login" />;
  return children;
};

export default function App() {
  return (
    <SocketProvider>
      <AuthProvider>
        <PeerProvider>
          <Router>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route
                element={
                  <ProtectedRoute>
                    <MainLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/" element={<EmptyState />} />
                <Route path="/chat/:chatId" element={<ChatRoom />} />
              </Route>
            </Routes>
          </Router>
        </PeerProvider>
      </AuthProvider>
    </SocketProvider>
  );
}

