/* global io */
export const socket = io();

export function createRoom(name) {
  socket.emit('create_room', { name });
}

export function joinRoom(code, name) {
  socket.emit('join_room', { code, name });
}

export function quickPlay(name) {
  socket.emit('quick_play', { name });
}

export function sendInput(input) {
  socket.emit('player_input', input);
}

export function leaveRoom() {
  socket.emit('leave_room');
}
