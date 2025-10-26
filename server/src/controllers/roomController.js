const { v4: uuidv4 } = require('uuid');

class RoomController {
  constructor() {
    this.rooms = new Map();
  }

  createRoom() {
    const roomId = uuidv4();
    this.rooms.set(roomId, {
      id: roomId,
      participants: new Set(),
      createdAt: new Date()
    });
    return roomId;
  }

  joinRoom(roomId, userId) {
    const room = this.rooms.get(roomId);
    if (room) {
      room.participants.add(userId);
      return true;
    }
    return false;
  }

  leaveRoom(roomId, userId) {
    const room = this.rooms.get(roomId);
    if (room) {
      room.participants.delete(userId);
      if (room.participants.size === 0) {
        this.rooms.delete(roomId);
      }
      return true;
    }
    return false;
  }

  roomExists(roomId) {
    return this.rooms.has(roomId);
  }

  getRoomParticipants(roomId) {
    const room = this.rooms.get(roomId);
    return room ? Array.from(room.participants) : [];
  }
}

module.exports = RoomController;