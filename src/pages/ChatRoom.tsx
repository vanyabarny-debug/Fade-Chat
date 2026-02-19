import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSocket } from '../contexts/SocketContext';
import { usePeer } from '../contexts/PeerContext';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../lib/db';
import { Send, Paperclip, Video, Phone, ArrowLeft, Mic, Play, Pause, File, Smile, Sticker, UserPlus, Ban } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { format } from 'date-fns';
import data from '@emoji-mart/data';
import Picker from '@emoji-mart/react';

const VideoPlayer = ({ stream }: { stream: MediaStream }) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover rounded-3xl bg-neutral-900" />;
};

const AudioMessage = ({ src }: { src: string }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [progress, setProgress] = useState(0);

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      const current = audioRef.current.currentTime;
      const duration = audioRef.current.duration;
      setProgress((current / duration) * 100);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (audioRef.current) {
      const seekTime = (parseFloat(e.target.value) / 100) * audioRef.current.duration;
      audioRef.current.currentTime = seekTime;
      setProgress(parseFloat(e.target.value));
    }
  };

  return (
    <div className="flex items-center gap-3 min-w-[200px]">
      <button 
        onClick={togglePlay}
        className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
      >
        {isPlaying ? <Pause className="h-5 w-5 text-white" /> : <Play className="h-5 w-5 text-white ml-1" />}
      </button>
      <div className="flex-1 flex flex-col justify-center gap-1">
        {/* Fake waveform visualization */}
        <div className="flex items-center gap-[2px] h-6 opacity-80">
          {Array.from({ length: 20 }).map((_, i) => (
             <div 
               key={i} 
               className={`w-1 rounded-full transition-all duration-300 ${i/20 * 100 < progress ? 'bg-white' : 'bg-white/20'}`}
               style={{ height: `${Math.max(20, Math.random() * 100)}%` }}
             ></div>
          ))}
        </div>
      </div>
      <audio 
        ref={audioRef} 
        src={src} 
        onTimeUpdate={handleTimeUpdate}
        onEnded={() => setIsPlaying(false)} 
        className="hidden" 
      />
    </div>
  );
};

export default function ChatRoom() {
  const { chatId } = useParams<{ chatId: string }>();
  const { socket } = useSocket();
  const { peers, sendMessage, addTrack, remoteStreams } = usePeer();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<any[]>([]);
  const [inputText, setInputText] = useState('');
  const [isCallActive, setIsCallActive] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!socket || !chatId || !user) return;

    socket.emit('join-room', chatId, user.id);

    const loadHistory = async () => {
      const history = await db.getMessages(chatId);
      setMessages(history.sort((a, b) => a.timestamp - b.timestamp));
    };
    loadHistory();

    const handlePeerMessage = async (event: CustomEvent) => {
      const { senderId, data } = event.detail;
      console.log('Received message:', data);

      if (data.type === 'chat-message') {
        const msg = data.payload;
        
        if (data.senderInfo) {
          // Auto-save contact logic moved to manual confirmation per request
          // But for now, we just store it to display name/color
        }

        const exists = await db.getMessages(chatId);
        if (!exists.find((m) => m.id === msg.id)) {
          await db.addMessage(msg);
          setMessages((prev) => [...prev, msg].sort((a, b) => a.timestamp - b.timestamp));
        }
      } else if (data.type === 'history-sync') {
        const history = data.payload;
        for (const msg of history) {
           const exists = await db.getMessages(chatId);
           if (!exists.find((m) => m.id === msg.id)) {
             await db.addMessage(msg);
           }
        }
        const updated = await db.getMessages(chatId);
        setMessages(updated.sort((a, b) => a.timestamp - b.timestamp));
      } else if (data.type === 'request-history') {
        const history = await db.getMessages(chatId);
        sendMessage({
          type: 'history-sync',
          payload: history,
        });
      }
    };

    window.addEventListener('peer-message', handlePeerMessage as EventListener);

    return () => {
      socket.emit('leave-room', chatId);
      window.removeEventListener('peer-message', handlePeerMessage as EventListener);
    };
  }, [socket, chatId, user]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    const syncHistory = async () => {
      if (Object.keys(peers).length > 0) {
        const history = await db.getMessages(chatId!);
        sendMessage({
          type: 'history-sync',
          payload: history,
        });
      }
    };
    
    if (socket) {
        sendMessage({ type: 'request-history' });
    }
  }, [socket, peers]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      const msg = {
        id: uuidv4(),
        chatId: chatId!,
        senderId: user!.id,
        senderName: user!.name,
        senderColor: user!.color,
        content: file.name,
        type: file.type.startsWith('image/') ? 'image' : 'file',
        timestamp: Date.now(),
        fileData: base64,
      };

      await db.addMessage(msg as any);
      setMessages((prev) => [...prev, msg]);
      sendMessage({ 
        type: 'chat-message', 
        payload: msg,
        senderInfo: { id: user!.id, name: user!.name, color: user!.color }
      });
    };
    reader.readAsDataURL(file);
  };

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  const handleMicClick = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream);
        mediaRecorderRef.current = mediaRecorder;
        const chunks: BlobPart[] = [];

        mediaRecorder.ondataavailable = (e) => {
          chunks.push(e.data);
        };

        mediaRecorder.onstop = () => {
          const blob = new Blob(chunks, { type: 'audio/webm' });
          const reader = new FileReader();
          reader.onload = async () => {
            const base64 = reader.result as string;
            const msg = {
              id: uuidv4(),
              chatId: chatId!,
              senderId: user!.id,
              senderName: user!.name,
              senderColor: user!.color,
              content: 'Голосовое сообщение',
              type: 'audio',
              timestamp: Date.now(),
              fileData: base64,
            };
            await db.addMessage(msg as any);
            setMessages((prev) => [...prev, msg]);
            sendMessage({ 
              type: 'chat-message', 
              payload: msg,
              senderInfo: { id: user!.id, name: user!.name, color: user!.color }
            });
          };
          reader.readAsDataURL(blob);
          stream.getTracks().forEach(track => track.stop());
        };

        mediaRecorder.start();
        setIsRecording(true);
      } catch (err) {
        console.error('Error accessing microphone:', err);
      }
    }
  };

  const handleSendMessage = async () => {
    if (!inputText.trim()) return;

    const msg = {
      id: uuidv4(),
      chatId: chatId!,
      senderId: user!.id,
      senderName: user!.name,
      senderColor: user!.color,
      content: inputText,
      type: 'text' as const,
      timestamp: Date.now(),
    };

    await db.addMessage(msg);
    setMessages((prev) => [...prev, msg]);
    sendMessage({ 
      type: 'chat-message', 
      payload: msg,
      senderInfo: { id: user!.id, name: user!.name, color: user!.color }
    });
    setInputText('');
  };

  const startCall = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      setIsCallActive(true);
      
      stream.getTracks().forEach((track) => {
        addTrack(track, stream);
      });
    } catch (err) {
      console.error('Error accessing media devices:', err);
    }
  };

  const endCall = () => {
    setIsCallActive(false);
    if (localVideoRef.current && localVideoRef.current.srcObject) {
      const stream = localVideoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      localVideoRef.current.srcObject = null;
    }
  };

  const addContact = async (contact: any) => {
    await db.saveContact(contact);
    setSelectedUser(null);
    alert('Контакт добавлен!');
  };

  return (
    <div className="flex flex-col h-full bg-black text-white">
      {/* Header */}
      <header className="bg-black border-b border-white/10 p-4 flex items-center justify-between z-10">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/')} className="md:hidden p-2 rounded-full hover:bg-white/10">
            <ArrowLeft className="h-6 w-6" />
          </button>
          <div>
            <h1 className="text-lg font-bold">Chat {chatId?.slice(0, 8)}...</h1>
            <p className="text-xs text-white/50">
              {Object.keys(peers).length} участников онлайн
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={isCallActive ? endCall : startCall}
            className={`p-2 rounded-full transition-colors ${isCallActive ? 'bg-red-500 text-white' : 'hover:bg-white/10 text-white'}`}
          >
            {isCallActive ? <Phone className="h-6 w-6" /> : <Video className="h-6 w-6" />}
          </button>
        </div>
      </header>

      {/* Video Call Overlay */}
      {isCallActive && (
        <div className="bg-black p-4 flex gap-4 overflow-x-auto h-56 shrink-0 border-b border-white/10">
          <div className="relative aspect-square bg-black rounded-3xl overflow-hidden shadow-lg">
            <video ref={localVideoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
            <span className="absolute bottom-2 left-2 text-xs text-white bg-black/50 px-2 py-1 rounded-full backdrop-blur-sm">Вы</span>
          </div>
          {Object.entries(remoteStreams).map(([peerId, stream]) => (
            <div key={peerId} className="relative aspect-square bg-black rounded-3xl overflow-hidden shadow-lg">
              <VideoPlayer stream={stream} />
              <span className="absolute bottom-2 left-2 text-xs text-white bg-black/50 px-2 py-1 rounded-full backdrop-blur-sm">{peerId.slice(0, 4)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 bg-black">
        {messages.map((msg) => {
          const isMe = msg.senderId === user?.id;
          return (
            <div
              key={msg.id}
              className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[75%] rounded-3xl p-4 ${
                  isMe
                    ? 'bg-purple-600 text-white rounded-br-sm'
                    : 'bg-neutral-900 text-white rounded-bl-sm'
                }`}
              >
                {!isMe && msg.senderName && (
                  <button 
                    onClick={() => setSelectedUser({ id: msg.senderId, name: msg.senderName, color: msg.senderColor })}
                    className="text-xs font-bold mb-2 hover:underline" 
                    style={{ color: msg.senderColor || '#a855f7' }}
                  >
                    {msg.senderName}
                  </button>
                )}
                
                {msg.type === 'image' ? (
                  <img src={msg.fileData} alt={msg.content} className="max-w-full rounded-2xl" />
                ) : msg.type === 'file' ? (
                  <a href={msg.fileData} download={msg.content} className="flex items-center gap-3 text-white hover:opacity-80 transition-opacity bg-white/10 p-3 rounded-2xl">
                    <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
                      <File className="h-5 w-5" />
                    </div>
                    <span className="text-sm underline decoration-white/30 underline-offset-4">{msg.content}</span>
                  </a>
                ) : msg.type === 'audio' ? (
                  <AudioMessage src={msg.fileData} />
                ) : (
                  <p className="text-sm leading-relaxed break-words">{msg.content}</p>
                )}
                <span className={`text-[10px] block text-right mt-2 ${isMe ? 'text-purple-200' : 'text-white/50'}`}>
                  {format(msg.timestamp, 'HH:mm')}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* User Profile Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-neutral-900 rounded-3xl p-6 w-full max-w-sm relative shadow-2xl">
            <button 
              onClick={() => setSelectedUser(null)}
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-white/10 text-white"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="flex flex-col items-center gap-4 pt-4">
              <div 
                className="w-24 h-24 rounded-full flex items-center justify-center text-white font-bold text-3xl shadow-xl"
                style={{ backgroundColor: selectedUser.color || '#a855f7' }}
              >
                {selectedUser.name.charAt(0).toUpperCase()}
              </div>
              <h2 className="text-2xl font-bold text-white">{selectedUser.name}</h2>
              <p className="text-sm text-white/50">ID: {selectedUser.id}</p>
              
              <div className="flex gap-3 w-full mt-4">
                <button 
                  onClick={() => addContact(selectedUser)}
                  className="flex-1 py-3 rounded-3xl bg-white text-black font-bold hover:bg-gray-200 transition-colors flex items-center justify-center gap-2"
                >
                  <UserPlus className="h-5 w-5" />
                  Добавить
                </button>
                <button 
                  className="flex-1 py-3 rounded-3xl bg-red-500/10 text-red-500 font-bold hover:bg-red-500/20 transition-colors flex items-center justify-center gap-2"
                >
                  <Ban className="h-5 w-5" />
                  Блок
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Input */}
      <div className="bg-black p-4 border-t border-white/10 flex items-center gap-3 relative">
        {showEmoji && (
          <div className="absolute bottom-full left-4 mb-2 z-20">
            <Picker 
              data={data} 
              onEmojiSelect={(emoji: any) => setInputText(prev => prev + emoji.native)}
              theme="dark"
            />
          </div>
        )}
        
        <button
          onClick={() => setShowEmoji(!showEmoji)}
          className="p-3 rounded-full bg-neutral-900 text-white hover:bg-white/10 transition-all"
        >
          <Smile className="h-5 w-5" />
        </button>

        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          onChange={handleFileSelect}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="p-3 rounded-full bg-neutral-900 text-white hover:bg-white/10 transition-all"
        >
          <Paperclip className="h-5 w-5" />
        </button>
        
        <div className="flex-1 relative">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
            placeholder="Напишите сообщение..."
            className="w-full bg-neutral-900 rounded-3xl px-6 py-3 text-white focus:outline-none focus:ring-1 focus:ring-purple-500 transition-colors placeholder:text-white/30"
          />
        </div>
        {inputText.trim() ? (
          <button
            onClick={handleSendMessage}
            className="p-3 bg-purple-600 text-white rounded-full hover:bg-purple-500 transition-all shadow-lg shadow-purple-900/20 transform hover:scale-105"
          >
            <Send className="h-5 w-5" />
          </button>
        ) : (
          <button
            onClick={handleMicClick}
            className={`p-3 rounded-full transition-all transform hover:scale-105 ${isRecording ? 'bg-red-500 text-white animate-pulse shadow-lg shadow-red-900/20' : 'bg-neutral-900 text-white hover:bg-white/10'}`}
          >
            <Mic className="h-5 w-5" />
          </button>
        )}
      </div>
    </div>
  );
}
