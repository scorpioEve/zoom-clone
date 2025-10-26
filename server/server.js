const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const cors = require('cors');

class ZoomCloneServer {
    constructor() {
        this.app = express();
        this.server = http.createServer(this.app);
        
        // Enhanced CORS for mobile support
        this.io = socketIo(this.server, {
            cors: {
                origin: "*",
                methods: ["GET", "POST"],
                allowedHeaders: ["Content-Type", "Authorization"],
                credentials: true
            },
            transports: ['websocket', 'polling'], // Important for mobile
            pingTimeout: 60000,
            pingInterval: 25000
        });
        
        this.rooms = new Map();
        this.setupMiddleware();
        this.setupRoutes();
        this.setupSocketHandlers();
    }

    setupMiddleware() {
        // Enhanced CORS for mobile
        this.app.use(cors({
            origin: "*",
            methods: ["GET", "POST", "PUT", "DELETE"],
            allowedHeaders: ["Content-Type", "Authorization"]
        }));
        
        this.app.use(express.json());
        this.app.use(express.static(path.join(__dirname, '../client')));
        
        // Mobile-specific headers
        this.app.use((req, res, next) => {
            res.header('Access-Control-Allow-Origin', '*');
            res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
            res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
            
            // Handle preflight
            if (req.method === 'OPTIONS') {
                return res.status(200).end();
            }
            next();
        });
    }

    setupRoutes() {
        // API routes
        this.app.get('/api/health', (req, res) => {
            res.json({ 
                status: 'OK', 
                timestamp: new Date().toISOString(),
                mobileSupport: true,
                websocket: true
            });
        });

        this.app.post('/api/create-room', (req, res) => {
            try {
                const roomId = this.generateRoomId();
                this.rooms.set(roomId, {
                    id: roomId,
                    participants: new Map(),
                    createdAt: new Date(),
                    host: null
                });
                
                console.log('✅ Room created:', roomId);
                res.json({ 
                    roomId: roomId, 
                    success: true,
                    message: 'Room created successfully'
                });
            } catch (error) {
                console.error('❌ Error creating room:', error);
                res.status(500).json({ 
                    success: false, 
                    message: 'Failed to create room' 
                });
            }
        });

        this.app.get('/api/room/:roomId', (req, res) => {
            try {
                const roomId = req.params.roomId;
                console.log('🔍 Checking room existence:', roomId);
                
                const room = this.rooms.get(roomId);
                
                if (room) {
                    console.log('✅ Room exists:', roomId);
                    res.json({ 
                        exists: true, 
                        participantCount: room.participants.size,
                        createdAt: room.createdAt,
                        host: room.host
                    });
                } else {
                    console.log('❌ Room not found:', roomId);
                    res.json({ 
                        exists: false,
                        message: 'Room not found'
                    });
                }
            } catch (error) {
                console.error('❌ Error checking room:', error);
                res.status(500).json({ 
                    exists: false,
                    message: 'Error checking room'
                });
            }
        });

        this.app.get('/api/rooms', (req, res) => {
            const roomsInfo = Array.from(this.rooms.entries()).map(([id, room]) => ({
                id: id,
                participantCount: room.participants.size,
                createdAt: room.createdAt
            }));
            res.json(roomsInfo);
        });

        // Serve the main application
        this.app.get('*', (req, res) => {
            res.sendFile(path.join(__dirname, '../client/index.html'));
        });
    }

    setupSocketHandlers() {
        this.io.on('connection', (socket) => {
            console.log('✅ User connected:', socket.id);

            // Enhanced connection handling for mobile
            socket.emit('connected', { 
                socketId: socket.id,
                mobileSupport: true,
                timestamp: new Date().toISOString()
            });

            // Room management
            socket.on('create-room', (data) => {
                console.log('📨 Received create-room:', data);
                this.handleCreateRoom(socket, data);
            });

            socket.on('join-room', (data) => {
                console.log('📨 Received join-room:', data);
                this.handleJoinRoom(socket, data);
            });

            socket.on('leave-room', (data) => {
                console.log('📨 Received leave-room:', data);
                this.handleLeaveRoom(socket, data);
            });

            socket.on('request-participants', (data) => {
                console.log('📨 Received request-participants:', data);
                this.handleRequestParticipants(socket, data);
            });

            // WebRTC signaling
            socket.on('offer', (data) => {
                console.log('📨 Received offer from:', data.from, 'to:', data.to);
                this.handleOffer(socket, data);
            });

            socket.on('answer', (data) => {
                console.log('📨 Received answer from:', data.from, 'to:', data.to);
                this.handleAnswer(socket, data);
            });

            socket.on('ice-candidate', (data) => {
                console.log('📨 Received ice-candidate from:', data.from, 'to:', data.to);
                this.handleIceCandidate(socket, data);
            });

            // Device status updates
            socket.on('device-status-update', (data) => {
                console.log('📨 Received device-status-update:', data);
                this.handleDeviceStatusUpdate(socket, data);
            });

            // Mobile-specific events
            socket.on('mobile-join', (data) => {
                console.log('📱 Mobile join request:', data);
                this.handleMobileJoin(socket, data);
            });

            socket.on('mobile-ready', (data) => {
                console.log('📱 Mobile ready:', data);
                socket.emit('mobile-ready-ack', { status: 'ok' });
            });

            // Enhanced error handling for mobile
            socket.on('connect_error', (error) => {
                console.error('❌ Socket connection error:', error);
                socket.emit('connection-error', { 
                    message: 'Connection failed',
                    error: error.message 
                });
            });

            socket.on('reconnect_attempt', (attempt) => {
                console.log('🔄 Reconnection attempt:', attempt);
                socket.emit('reconnecting', { attempt });
            });

            // Disconnection handling
            socket.on('disconnect', (reason) => {
                console.log('❌ User disconnected:', socket.id, 'Reason:', reason);
                this.handleDisconnect(socket);
            });

            socket.on('error', (error) => {
                console.error('❌ Socket error:', error);
            });
        });
    }

    handleCreateRoom(socket, data) {
        try {
            console.log('🏠 Handling create-room:', data);
            const { roomId, userId, userName } = data;
            
            if (!roomId || !userId) {
                socket.emit('room-error', { 
                    message: 'Missing roomId or userId' 
                });
                return;
            }

            const room = this.rooms.get(roomId);
            
            if (!room) {
                socket.emit('room-error', { 
                    message: 'Room not found. Please create room via API first.' 
                });
                return;
            }

            // Check if room already has participants
            const isFirstParticipant = room.participants.size === 0;

            // Add user to room as host if they're the first one
            const isHost = isFirstParticipant;
            
            room.participants.set(userId, {
                id: userId,
                socketId: socket.id,
                name: userName || 'User',
                isHost: isHost,
                joinedAt: new Date(),
                audioEnabled: true,
                videoEnabled: true
            });

            // Set host if this is the first participant
            if (isHost) {
                room.host = userId;
                console.log(`👑 ${userName} set as host for room ${roomId}`);
            }

            socket.join(roomId);

            // Notify user
            socket.emit('room-created', {
                roomId: roomId,
                isHost: isHost,
                participants: Array.from(room.participants.values())
            });

            // Notify others in the room about new participant
            if (!isFirstParticipant) {
                socket.to(roomId).emit('user-joined', {
                    userId: userId,
                    userName: userName || 'User',
                    isHost: isHost
                });
            }

            // Send updated participant list to everyone
            this.sendParticipantList(roomId);

            console.log(`✅ User ${userName} (${userId}) ${isHost ? 'created and' : ''} joined room ${roomId} as ${isHost ? 'HOST' : 'participant'}`);
            
        } catch (error) {
            console.error('❌ Error in handleCreateRoom:', error);
            socket.emit('room-error', { 
                message: 'Internal server error: ' + error.message 
            });
        }
    }

    handleJoinRoom(socket, data) {
        try {
            console.log('🚪 Handling join-room:', data);
            const { roomId, userId, userName } = data;
            
            if (!roomId || !userId) {
                socket.emit('room-error', { 
                    message: 'Missing roomId or userId' 
                });
                return;
            }

            const room = this.rooms.get(roomId);
            
            if (!room) {
                socket.emit('room-error', { 
                    message: 'Room not found. Please check the meeting ID.' 
                });
                return;
            }

            // Check if user is already in the room
            if (room.participants.has(userId)) {
                socket.emit('room-error', { 
                    message: 'You are already in this meeting.' 
                });
                return;
            }

            // Add user to room as participant (never host when joining)
            const isHost = false;
            
            room.participants.set(userId, {
                id: userId,
                socketId: socket.id,
                name: userName || 'User',
                isHost: isHost,
                joinedAt: new Date(),
                audioEnabled: true,
                videoEnabled: true
            });

            socket.join(roomId);

            // Notify user
            socket.emit('room-joined', {
                roomId: roomId,
                isHost: isHost,
                participants: Array.from(room.participants.values())
            });

            // Notify others in the room about new participant
            socket.to(roomId).emit('user-joined', {
                userId: userId,
                userName: userName || 'User',
                isHost: isHost
            });

            // Send updated participant list to everyone
            this.sendParticipantList(roomId);

            console.log(`✅ User ${userName} (${userId}) joined room ${roomId} as participant`);
            
        } catch (error) {
            console.error('❌ Error in handleJoinRoom:', error);
            socket.emit('room-error', { 
                message: 'Internal server error: ' + error.message 
            });
        }
    }

    handleMobileJoin(socket, data) {
        try {
            const { roomId, userId, userName } = data;
            console.log('📱 Handling mobile join for room:', roomId);
            
            const room = this.rooms.get(roomId);
            if (!room) {
                socket.emit('mobile-join-error', { 
                    message: 'Room not found' 
                });
                return;
            }

            // Send immediate response to mobile
            socket.emit('mobile-join-ack', {
                roomId: roomId,
                status: 'joining',
                participantCount: room.participants.size
            });

            // Then proceed with normal join process
            this.handleJoinRoom(socket, data);
            
        } catch (error) {
            console.error('❌ Mobile join error:', error);
            socket.emit('mobile-join-error', { 
                message: 'Join failed: ' + error.message 
            });
        }
    }

    handleLeaveRoom(socket, data) {
        try {
            console.log('👋 Handling leave-room:', data);
            const { roomId, userId } = data;
            const room = this.rooms.get(roomId);
            
            if (room && room.participants.has(userId)) {
                const wasHost = room.participants.get(userId).isHost;
                
                room.participants.delete(userId);
                socket.leave(roomId);
                
                // If host left, assign new host
                if (wasHost && room.participants.size > 0) {
                    const newHost = Array.from(room.participants.values())[0];
                    newHost.isHost = true;
                    room.host = newHost.id;
                    console.log(`👑 New host assigned: ${newHost.name}`);
                }
                
                // Notify others in the room
                socket.to(roomId).emit('user-left', {
                    userId: userId
                });

                // Send updated participant list to everyone
                this.sendParticipantList(roomId);

                // Clean up empty rooms
                if (room.participants.size === 0) {
                    this.rooms.delete(roomId);
                    console.log(`🗑️ Room ${roomId} deleted (empty)`);
                }

                console.log(`✅ User ${userId} left room ${roomId}`);
            }
        } catch (error) {
            console.error('❌ Error in handleLeaveRoom:', error);
        }
    }

    handleRequestParticipants(socket, data) {
        try {
            const { roomId } = data;
            const room = this.rooms.get(roomId);
            
            if (room) {
                const participants = Array.from(room.participants.values());
                socket.emit('participant-list', {
                    participants: participants
                });
                console.log(`📋 Sent participant list for room ${roomId}:`, participants.length, 'participants');
            }
        } catch (error) {
            console.error('❌ Error in handleRequestParticipants:', error);
        }
    }

    sendParticipantList(roomId) {
        try {
            const room = this.rooms.get(roomId);
            if (room) {
                const participants = Array.from(room.participants.values());
                this.io.to(roomId).emit('participant-list', {
                    participants: participants
                });
                console.log(`📢 Broadcast participant list for room ${roomId}:`, participants.length, 'participants');
                
                // Log host information for debugging
                const host = participants.find(p => p.isHost);
                if (host) {
                    console.log(`👑 Current host in room ${roomId}: ${host.name} (${host.id})`);
                }
            }
        } catch (error) {
            console.error('❌ Error in sendParticipantList:', error);
        }
    }

    handleOffer(socket, data) {
        try {
            const { to, offer } = data;
            console.log(`📤 Forwarding offer from ${socket.id} to ${to}`);
            
            const targetSocket = this.findSocketByUserId(to);
            
            if (targetSocket) {
                targetSocket.emit('offer', {
                    from: this.findUserIdBySocket(socket), // FIX: Use user ID, not socket ID
                    offer: offer
                });
                console.log(`✅ Offer forwarded to ${to}`);
            } else {
                console.log(`❌ Target user ${to} not found for offer`);
            }
        } catch (error) {
            console.error('❌ Error in handleOffer:', error);
        }
    }

    handleAnswer(socket, data) {
        try {
            const { to, answer } = data;
            console.log(`📤 Forwarding answer from ${socket.id} to ${to}`);
            
            const targetSocket = this.findSocketByUserId(to);
            
            if (targetSocket) {
                targetSocket.emit('answer', {
                    from: this.findUserIdBySocket(socket), // FIX: Use user ID, not socket ID
                    answer: answer
                });
                console.log(`✅ Answer forwarded to ${to}`);
            } else {
                console.log(`❌ Target user ${to} not found for answer`);
            }
        } catch (error) {
            console.error('❌ Error in handleAnswer:', error);
        }
    }

    handleIceCandidate(socket, data) {
        try {
            const { to, candidate } = data;
            console.log(`📤 Forwarding ICE candidate from ${socket.id} to ${to}`);
            
            const targetSocket = this.findSocketByUserId(to);
            
            if (targetSocket) {
                targetSocket.emit('ice-candidate', {
                    from: this.findUserIdBySocket(socket), // FIX: Use user ID, not socket ID
                    candidate: candidate
                });
                console.log(`✅ ICE candidate forwarded to ${to}`);
            } else {
                console.log(`❌ Target user ${to} not found for ICE candidate`);
            }
        } catch (error) {
            console.error('❌ Error in handleIceCandidate:', error);
        }
    }

    handleDeviceStatusUpdate(socket, data) {
        try {
            // Broadcast device status to all other users in the same room
            const room = this.findRoomBySocket(socket);
            if (room) {
                socket.to(room.id).emit('device-status-update', {
                    ...data,
                    userId: this.findUserIdBySocket(socket)
                });
                console.log(`📢 Broadcast device status update in room ${room.id}`);
            }
        } catch (error) {
            console.error('❌ Error in handleDeviceStatusUpdate:', error);
        }
    }

    handleDisconnect(socket) {
        try {
            console.log('🔍 Finding and removing user from rooms...');
            
            // Find and remove user from all rooms
            for (const [roomId, room] of this.rooms.entries()) {
                for (const [userId, participant] of room.participants.entries()) {
                    if (participant.socketId === socket.id) {
                        const wasHost = participant.isHost;
                        
                        room.participants.delete(userId);
                        
                        // If host disconnected, assign new host
                        if (wasHost && room.participants.size > 0) {
                            const newHost = Array.from(room.participants.values())[0];
                            newHost.isHost = true;
                            room.host = newHost.id;
                            console.log(`👑 New host assigned after disconnect: ${newHost.name}`);
                        }
                        
                        // Notify others in the room
                        socket.to(roomId).emit('user-left', {
                            userId: userId
                        });

                        // Send updated participant list
                        this.sendParticipantList(roomId);

                        console.log(`✅ Removed user ${userId} from room ${roomId} due to disconnect`);
                        
                        // Clean up empty rooms
                        if (room.participants.size === 0) {
                            this.rooms.delete(roomId);
                            console.log(`🗑️ Room ${roomId} deleted (empty after disconnect)`);
                        }
                        break;
                    }
                }
            }
        } catch (error) {
            console.error('❌ Error in handleDisconnect:', error);
        }
    }

    // Utility methods
    generateRoomId() {
        let roomId;
        do {
            roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
        } while (this.rooms.has(roomId));
        return roomId;
    }

    findSocketByUserId(userId) {
        for (const room of this.rooms.values()) {
            const participant = room.participants.get(userId);
            if (participant) {
                return this.io.sockets.sockets.get(participant.socketId);
            }
        }
        return null;
    }

    findRoomBySocket(socket) {
        for (const room of this.rooms.values()) {
            for (const participant of room.participants.values()) {
                if (participant.socketId === socket.id) {
                    return room;
                }
            }
        }
        return null;
    }

    findUserIdBySocket(socket) {
        for (const room of this.rooms.values()) {
            for (const [userId, participant] of room.participants.entries()) {
                if (participant.socketId === socket.id) {
                    return userId;
                }
            }
        }
        return null;
    }

    start(port = 3000) {
        this.server.listen(port, '0.0.0.0', () => { // Listen on all interfaces
            console.log(`🚀 Zoom Clone Server running on port ${port}`);
            console.log(`📱 Mobile access: http://YOUR-IP:${port}`);
            console.log(`💻 Local access: http://localhost:${port}`);
            console.log(`🔍 Health check: http://localhost:${port}/api/health`);
            
            // Get local IP for mobile testing
            this.getLocalIP().then(ip => {
                console.log(`📱 Use this IP on mobile: http://${ip}:${port}`);
            });
        });
    }

    async getLocalIP() {
        const { networkInterfaces } = require('os');
        const nets = networkInterfaces();
        
        for (const name of Object.keys(nets)) {
            for (const net of nets[name]) {
                // Skip internal and non-IPv4 addresses
                if (net.family === 'IPv4' && !net.internal) {
                    return net.address;
                }
            }
        }
        return 'localhost';
    }
}

// Start the server
const server = new ZoomCloneServer();
server.start(process.env.PORT || 3000);

module.exports = ZoomCloneServer;