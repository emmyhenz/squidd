const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { RoomManager, CAPACITY } = require('./RoomManager');
const { LOBBY_SECONDS } = require('./Room');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, '..', 'public')));
app.use('/vendor/three', express.static(path.join(__dirname, '..', 'node_modules', 'three', 'build')));

const roomManager = new RoomManager(io);

function lobbySnapshot(room) {
  return {
    code: room.code,
    capacity: CAPACITY,
    players: room.publicPlayerList(),
    secondsLeft: Math.max(0, Math.ceil((room.lobbyEndsAt - Date.now()) / 1000)),
  };
}

function launchLobby(room) {
  room.startLobbyClock(
    (secondsLeft) => {
      io.to(room.code).emit('lobby_update', {
        code: room.code,
        capacity: CAPACITY,
        players: room.publicPlayerList(),
        secondsLeft,
      });
    },
    () => startMatch(room)
  );
}

function startMatch(room) {
  if (room.status !== 'lobby') return;
  room.fillWithBots();
  room.status = 'starting';
  io.to(room.code).emit('lobby_update', {
    code: room.code,
    capacity: CAPACITY,
    players: room.publicPlayerList(),
    secondsLeft: 0,
  });
  io.to(room.code).emit('game_starting', {
    players: room.publicPlayerList(),
    countdownMs: 3000,
  });
  setTimeout(() => {
    room.beginGame();
    io.to(room.code).emit('game_started', {
      players: room.publicPlayerList(),
    });
  }, 3000);
}

io.on('connection', (socket) => {
  socket.on('create_room', ({ name } = {}) => {
    const room = roomManager.createRoom();
    const player = room.addPlayer(socket.id, name, false);
    socket.join(room.code);
    socket.data.roomCode = room.code;
    launchLobby(room);
    socket.emit('room_joined', { ...lobbySnapshot(room), you: { id: player.id, number: player.number } });
  });

  socket.on('join_room', ({ code, name } = {}) => {
    const room = roomManager.get((code || '').toUpperCase().trim());
    if (!room) {
      socket.emit('join_error', { message: 'Room not found.' });
      return;
    }
    if (!room.isJoinable) {
      socket.emit('join_error', { message: 'Room is full or already started.' });
      return;
    }
    const player = room.addPlayer(socket.id, name, false);
    socket.join(room.code);
    socket.data.roomCode = room.code;
    socket.emit('room_joined', { ...lobbySnapshot(room), you: { id: player.id, number: player.number } });
    io.to(room.code).emit('lobby_update', lobbySnapshot(room));
    if (room.isFull) startMatch(room);
  });

  socket.on('quick_play', ({ name } = {}) => {
    let room = roomManager.findOpenRoom();
    if (!room) room = roomManager.createRoom();
    if (room.players.size === 0) launchLobby(room);
    const player = room.addPlayer(socket.id, name, false);
    socket.join(room.code);
    socket.data.roomCode = room.code;
    socket.emit('room_joined', { ...lobbySnapshot(room), you: { id: player.id, number: player.number } });
    io.to(room.code).emit('lobby_update', lobbySnapshot(room));
    if (room.isFull) startMatch(room);
  });

  socket.on('player_input', (input) => {
    const room = roomManager.get(socket.data.roomCode);
    if (!room || room.status !== 'playing') return;
    room.setInput(socket.id, input || {});
  });

  socket.on('leave_room', () => {
    handleLeave(socket);
  });

  socket.on('disconnect', () => {
    handleLeave(socket);
  });
});

function handleLeave(socket) {
  const code = socket.data.roomCode;
  if (!code) return;
  const room = roomManager.get(code);
  if (!room) return;

  if (room.status === 'lobby') {
    room.removePlayer(socket.id);
    io.to(room.code).emit('lobby_update', lobbySnapshot(room));
    if (room.players.size === 0) roomManager.remove(room.code);
  } else {
    const p = room.players.get(socket.id);
    if (p) {
      p.alive = false;
      p.eliminatedReason = 'disconnected';
      io.to(room.code).emit('player_eliminated', { id: p.id, reason: 'disconnected' });
    }
  }
  socket.data.roomCode = null;
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Squid Game 3D server running on http://localhost:${PORT}`);
  console.log(`Lobby window: ${LOBBY_SECONDS}s | Room capacity: ${CAPACITY}`);
});
