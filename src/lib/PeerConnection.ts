import { Socket } from 'socket.io-client';

export class PeerConnection {
  connection: RTCPeerConnection;
  dataChannel: RTCDataChannel | null = null;
  remoteStream: MediaStream | null = null;
  socket: Socket;
  peerId: string;
  onMessage: (data: any) => void;
  onStream: (stream: MediaStream) => void;

  constructor(socket: Socket, peerId: string, onMessage: (data: any) => void, onStream: (stream: MediaStream) => void) {
    this.socket = socket;
    this.peerId = peerId;
    this.onMessage = onMessage;
    this.onStream = onStream;

    this.connection = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:global.stun.twilio.com:3478' },
      ],
    });

    this.connection.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket.emit('ice-candidate', { target: this.peerId, candidate: event.candidate });
      }
    };

    this.connection.ontrack = (event) => {
      this.remoteStream = event.streams[0];
      this.onStream(this.remoteStream);
    };

    this.connection.ondatachannel = (event) => {
      this.setupDataChannel(event.channel);
    };
  }

  setupDataChannel(channel: RTCDataChannel) {
    this.dataChannel = channel;
    this.dataChannel.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        this.onMessage(data);
      } catch (e) {
        console.error('Error parsing message:', e);
      }
    };
  }

  async createOffer() {
    this.dataChannel = this.connection.createDataChannel('chat');
    this.setupDataChannel(this.dataChannel);

    const offer = await this.connection.createOffer();
    await this.connection.setLocalDescription(offer);
    this.socket.emit('offer', { target: this.peerId, sdp: offer });
  }

  async handleOffer(offer: RTCSessionDescriptionInit) {
    await this.connection.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await this.connection.createAnswer();
    await this.connection.setLocalDescription(answer);
    this.socket.emit('answer', { target: this.peerId, sdp: answer });
  }

  async handleAnswer(answer: RTCSessionDescriptionInit) {
    await this.connection.setRemoteDescription(new RTCSessionDescription(answer));
  }

  async handleCandidate(candidate: RTCIceCandidateInit) {
    try {
      await this.connection.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (e) {
      console.error('Error adding received ice candidate', e);
    }
  }

  send(data: any) {
    if (this.dataChannel && this.dataChannel.readyState === 'open') {
      this.dataChannel.send(JSON.stringify(data));
    } else {
      console.warn('Data channel is not open');
    }
  }

  addTrack(track: MediaStreamTrack, stream: MediaStream) {
    this.connection.addTrack(track, stream);
  }

  close() {
    this.connection.close();
  }
}
