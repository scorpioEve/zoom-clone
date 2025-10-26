class SocketService {
    constructor() {
        this.socket = null;
        this.isConnected = false;
        this.eventCallbacks = new Map();
    }

    connect() {
        try {
            this.socket = io();
            console.log('Attempting to connect to server...');

            this.socket.on('connect', () => {
                console.log('✅ Connected to server with ID:', this.socket.id);
                this.isConnected = true;
                this.emit('connected');
            });

            this.socket.on('disconnect', (reason) => {
                console.log('❌ Disconnected from server:', reason);
                this.isConnected = false;
                this.emit('disconnected', { reason });
            });

            this.socket.on('connect_error', (error) => {
                console.error('Connection error:', error);
                this.emit('error', { message: 'Failed to connect to server' });
            });

            // Room events - FIXED EVENT NAMES
            this.socket.on('room-created', (data) => {
                console.log('Room created:', data);
                this.emit('room-created', data);
            });

            this.socket.on('room-joined', (data) => {
                console.log('Room joined:', data);
                this.emit('room-joined', data);
            });

            this.socket.on('room-error', (data) => {
                console.error('Room error:', data);
                this.emit('room-error', data);
            });

            // Participant events - FIXED EVENT NAMES
            this.socket.on('user-joined', (data) => {
                console.log('User joined:', data);
                this.emit('user-joined', data);
            });

            this.socket.on('user-left', (data) => {
                console.log('User left:', data);
                this.emit('user-left', data);
            });

            this.socket.on('participant-list', (data) => {
                console.log('Participant list received:', data.participants?.length || 0, 'participants');
                this.emit('participant-list', data);
            });

            // WebRTC signaling events
            this.socket.on('offer', (data) => {
                console.log('Received offer from:', data.from);
                this.emit('offer', data);
            });

            this.socket.on('answer', (data) => {
                console.log('Received answer from:', data.from);
                this.emit('answer', data);
            });

            this.socket.on('ice-candidate', (data) => {
                console.log('Received ICE candidate from:', data.from);
                this.emit('ice-candidate', data);
            });

            // Device status
            this.socket.on('device-status-update', (data) => {
                console.log('Device status update:', data);
                this.emit('device-status-update', data);
            });

            return this.socket;

        } catch (error) {
            console.error('Error connecting socket:', error);
            this.emit('error', { message: 'Socket connection failed' });
        }
    }

    // Room management methods - FIXED PARAMETERS
    createRoom(roomId, userId, userName) {
        if (this.socket && this.isConnected) {
            console.log('Creating room:', { roomId, userId, userName });
            this.socket.emit('create-room', {
                roomId: roomId,
                userId: userId,
                userName: userName
            });
        } else {
            console.error('Socket not connected');
            this.emit('error', { message: 'Socket not connected' });
        }
    }

    joinRoom(roomId, userId, userName) {
        if (this.socket && this.isConnected) {
            console.log('Joining room:', { roomId, userId, userName });
            this.socket.emit('join-room', {
                roomId: roomId,
                userId: userId,
                userName: userName
            });
        } else {
            console.error('Socket not connected');
            this.emit('error', { message: 'Socket not connected' });
        }
    }

    leaveRoom(roomId, userId) {
        if (this.socket && this.isConnected) {
            console.log('Leaving room:', { roomId, userId });
            this.socket.emit('leave-room', {
                roomId: roomId,
                userId: userId
            });
        } else {
            console.error('Socket not connected');
        }
    }

    requestParticipantList(roomId) {
        if (this.socket && this.isConnected) {
            console.log('Requesting participant list for room:', roomId);
            this.socket.emit('request-participants', {
                roomId: roomId
            });
        } else {
            console.error('Socket not connected');
        }
    }

    // WebRTC signaling methods
    sendOffer(data) {
        if (this.socket && this.isConnected) {
            console.log('Sending offer to:', data.to);
            this.socket.emit('offer', data);
        } else {
            console.error('Socket not connected');
        }
    }

    sendAnswer(data) {
        if (this.socket && this.isConnected) {
            console.log('Sending answer to:', data.to);
            this.socket.emit('answer', data);
        } else {
            console.error('Socket not connected');
        }
    }

    sendIceCandidate(data) {
        if (this.socket && this.isConnected) {
            console.log('Sending ICE candidate to:', data.to);
            this.socket.emit('ice-candidate', data);
        } else {
            console.error('Socket not connected');
        }
    }

    // Event management system
    on(event, callback) {
        if (!this.eventCallbacks.has(event)) {
            this.eventCallbacks.set(event, []);
        }
        this.eventCallbacks.get(event).push(callback);
    }

    off(event, callback) {
        if (this.eventCallbacks.has(event)) {
            const callbacks = this.eventCallbacks.get(event);
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
    }

    emit(event, data) {
        if (this.eventCallbacks.has(event)) {
            const callbacks = this.eventCallbacks.get(event);
            callbacks.forEach(callback => {
                try {
                    callback(data);
                } catch (error) {
                    console.error(`Error in event callback for ${event}:`, error);
                }
            });
        }
    }

    // Utility methods
    getSocketId() {
        return this.socket ? this.socket.id : null;
    }

    getConnectionStatus() {
        return this.isConnected;
    }

    disconnect() {
        if (this.socket) {
            console.log('Disconnecting socket');
            this.socket.disconnect();
            this.socket = null;
        }
        this.isConnected = false;
        this.eventCallbacks.clear();
    }
}