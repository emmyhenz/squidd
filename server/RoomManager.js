const { Room, CAPACITY } = require('./Room');
const { randomRoomCode } = require('./utils');

class RoomManager {
  constructor(io) {
    this.io = io;
    this.rooms = new Map();
  }

  createRoom() {
    let code;
    do {
      code = randomRoomCode();
    } while (this.rooms.has(code));
    const room = new Room(code, this.io);
    this.rooms.set(code, room);
    return room;
  }

  findOpenRoom() {
    for (const room of this.rooms.values()) {
      if (room.isJoinable) return room;
    }
    return null;
  }

  get(code) {
    return this.rooms.get(code);
  }

  remove(code) {
    const room = this.rooms.get(code);
    if (room) room.destroy();
    this.rooms.delete(code);
  }
}

module.exports = { RoomManager, CAPACITY };
