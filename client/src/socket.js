import { io } from 'socket.io-client';

// En producción cliente y servidor están en el mismo origen
const URL = import.meta.env.PROD ? window.location.origin : 'http://localhost:3001';

const socket = io(URL, {
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
});

export default socket;
