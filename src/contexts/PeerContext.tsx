import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import { useSocket } from './SocketContext';
import { PeerConnection } from '../lib/PeerConnection';

interface PeerContextType {
  peers: Record<string, PeerConnection>;
  connectToPeer: (peerId: string) => void;
  sendMessage: (message: any) => void;
  addTrack: (track: MediaStreamTrack, stream: MediaStream) => void;
  remoteStreams: Record<string, MediaStream>;
}

const PeerContext = createContext<PeerContextType>({
  peers: {},
  connectToPeer: () => {},
  sendMessage: () => {},
  addTrack: () => {},
  remoteStreams: {},
});

export const usePeer = () => useContext(PeerContext);

export const PeerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { socket } = useSocket();
  const [peers, setPeers] = useState<Record<string, PeerConnection>>({});
  const peersRef = useRef<Record<string, PeerConnection>>({});
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  const createPeer = useCallback((peerId: string, initiator: boolean) => {
    if (!socket) return null;

    const peer = new PeerConnection(
      socket,
      peerId,
      (data) => {
        console.log('Received data from', peerId, data);
        // Handle incoming data (messages, file chunks, etc.)
        // This should probably be exposed via a callback or event emitter
        // For now, let's just log it. Ideally, we dispatch this to a global message handler.
        // We can use a custom event on window or a context callback.
        window.dispatchEvent(new CustomEvent('peer-message', { detail: { senderId: peerId, data } }));
      },
      (stream) => {
        console.log('Received stream from', peerId);
        setRemoteStreams((prev) => ({ ...prev, [peerId]: stream }));
      }
    );

    if (initiator) {
      peer.createOffer();
    }

    peersRef.current[peerId] = peer;
    setPeers((prev) => ({ ...prev, [peerId]: peer }));
    return peer;
  }, [socket]);

  useEffect(() => {
    if (!socket) return;

    const handleUserConnected = (userId: string) => {
      console.log('User connected:', userId);
      createPeer(userId, true);
    };

    const handleUserDisconnected = (userId: string) => {
      console.log('User disconnected:', userId);
      if (peersRef.current[userId]) {
        peersRef.current[userId].close();
        const newPeers = { ...peersRef.current };
        delete newPeers[userId];
        peersRef.current = newPeers;
        setPeers(newPeers);
        
        setRemoteStreams((prev) => {
          const newStreams = { ...prev };
          delete newStreams[userId];
          return newStreams;
        });
      }
    };

    const handleOffer = async (payload: any) => {
      console.log('Received offer from:', payload.sender);
      let peer = peersRef.current[payload.sender];
      if (!peer) {
        peer = createPeer(payload.sender, false)!;
      }
      await peer.handleOffer(payload.sdp);
    };

    const handleAnswer = async (payload: any) => {
      console.log('Received answer from:', payload.sender);
      const peer = peersRef.current[payload.sender];
      if (peer) {
        await peer.handleAnswer(payload.sdp);
      }
    };

    const handleIceCandidate = async (payload: any) => {
      console.log('Received candidate from:', payload.sender);
      const peer = peersRef.current[payload.sender];
      if (peer) {
        await peer.handleCandidate(payload.candidate);
      }
    };

    const handlePeerMessage = async (event: CustomEvent) => {
      const { senderId, data } = event.detail;
      // ... (existing logic)
    };

    // Listen for direct signals
    socket.on('signal-user', async ({ senderId, type, payload }) => {
       console.log('Received direct signal:', type, payload);
       // Here we can handle direct connection offers or messages
       // For now, let's just save the contact if we have info
       if (payload.senderInfo) {
         await db.saveContact(payload.senderInfo);
       }
    });

    socket.on('user-connected', handleUserConnected);
    socket.on('user-disconnected', handleUserDisconnected);
    socket.on('offer', handleOffer);
    socket.on('answer', handleAnswer);
    socket.on('ice-candidate', handleIceCandidate);

    return () => {
      socket.off('user-connected', handleUserConnected);
      socket.off('user-disconnected', handleUserDisconnected);
      socket.off('offer', handleOffer);
      socket.off('answer', handleAnswer);
      socket.off('ice-candidate', handleIceCandidate);
    };
  }, [socket, createPeer]);

  const connectToPeer = (peerId: string) => {
    createPeer(peerId, true);
  };

  const sendMessage = (message: any) => {
    Object.values(peersRef.current).forEach((peer) => {
      peer.send(message);
    });
  };

  const addTrack = (track: MediaStreamTrack, stream: MediaStream) => {
    Object.values(peersRef.current).forEach((peer) => {
      peer.addTrack(track, stream);
    });
  };

  return (
    <PeerContext.Provider value={{ peers, connectToPeer, sendMessage, addTrack, remoteStreams }}>
      {children}
    </PeerContext.Provider>
  );
};
