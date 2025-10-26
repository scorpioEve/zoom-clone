class VideoSocketHandler {
  constructor(io) {
    this.io = io;
  }

  initialize() {
    this.io.on('connection', (socket) => {
      console.log('User connected to video socket:', socket.id);

      // WebRTC signaling handlers
      socket.on('offer', (data) => {
        socket.to(data.roomId).emit('offer', {
          offer: data.offer,
          from: socket.id
        });
      });

      socket.on('answer', (data) => {
        socket.to(data.roomId).emit('answer', {
          answer: data.answer,
          from: socket.id
        });
      });

      socket.on('ice-candidate', (data) => {
        socket.to(data.roomId).emit('ice-candidate', {
          candidate: data.candidate,
          from: socket.id
        });
      });

      socket.on('disconnect', () => {
        console.log('User disconnected from video socket:', socket.id);
      });
    });
  }
}

module.exports = VideoSocketHandler;
