class WebRTCService {
    constructor() {
        this.localStream = null;
        this.remoteStreams = new Map();
        this.peerConnections = new Map();
        this.socketService = null;
        this.currentRoomId = null;
        this.userId = this.generateUserId();
        
        // Enhanced configuration for cross-device compatibility
        this.configuration = {
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' },
                { urls: 'stun:stun2.l.google.com:19302' },
                { urls: 'stun:stun3.l.google.com:19302' },
                { 
                    urls: 'turn:openrelay.metered.ca:80',
                    username: 'openrelayproject',
                    credential: 'openrelayproject'
                },
                { 
                    urls: 'turn:openrelay.metered.ca:443',
                    username: 'openrelayproject',
                    credential: 'openrelayproject'
                }
            ],
            iceTransportPolicy: 'all',
            bundlePolicy: 'max-bundle',
            rtcpMuxPolicy: 'require'
        };

        this.deviceStatus = {
            hasCamera: false,
            hasMicrophone: false,
            cameraEnabled: false,
            microphoneEnabled: false
        };

        this.isMobile = this.detectMobileDevice();
        this.connectedUsers = new Set();
        this.connectionAttempts = new Map();
    }

    generateUserId() {
        return 'user_' + Math.random().toString(36).substr(2, 9);
    }

    detectMobileDevice() {
        return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    }

    initialize(socketService) {
        this.socketService = socketService;
        this.setupSocketListeners();
        console.log('🎬 WebRTC Service initialized');
        console.log('📱 Mobile device:', this.isMobile);
        console.log('👤 User ID:', this.userId);
    }

    async startLocalStream() {
        try {
            console.log('🎥 Requesting camera and microphone access...');
            
            // Enhanced constraints for better cross-device compatibility
            const constraints = {
                video: {
                    width: { ideal: 1280, min: 640, max: 1920 },
                    height: { ideal: 720, min: 480, max: 1080 },
                    frameRate: { ideal: 30, min: 15, max: 60 },
                    aspectRatio: 1.7777777778,
                    // Mobile-specific settings
                    facingMode: this.isMobile ? 'user' : 'environment'
                },
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                    channelCount: this.isMobile ? 1 : 2,
                    sampleRate: 48000,
                    sampleSize: 16,
                    volume: 1.0
                }
            };

            console.log('📋 Using constraints:', JSON.stringify(constraints, null, 2));
            
            // Request media stream with enhanced error handling
            const mediaPromise = navigator.mediaDevices.getUserMedia(constraints);
            const timeoutPromise = new Promise((_, reject) => 
                setTimeout(() => reject(new Error('Media request timeout - check permissions')), 15000)
            );

            this.localStream = await Promise.race([mediaPromise, timeoutPromise]);
            
            // Log detailed stream information
            this.logStreamDetails(this.localStream);
            
            // Update device status
            this.updateDeviceStatusFromStream(this.localStream);

            console.log('✅ Media stream obtained successfully');
            return this.localStream;

        } catch (error) {
            console.error('❌ Error accessing media devices:', error);
            return this.handleMediaError(error);
        }
    }

    logStreamDetails(stream) {
        const videoTracks = stream.getVideoTracks();
        const audioTracks = stream.getAudioTracks();
        
        console.log('📊 Stream Details:');
        console.log('   Video tracks:', videoTracks.length);
        console.log('   Audio tracks:', audioTracks.length);
        
        if (videoTracks.length > 0) {
            const settings = videoTracks[0].getSettings();
            console.log('   Video settings:', settings);
            console.log('   Video track readyState:', videoTracks[0].readyState);
            console.log('   Video track muted:', videoTracks[0].muted);
        }
        
        if (audioTracks.length > 0) {
            const settings = audioTracks[0].getSettings();
            console.log('   Audio settings:', settings);
            console.log('   Audio track readyState:', audioTracks[0].readyState);
            console.log('   Audio track muted:', audioTracks[0].muted);
        }
    }

    updateDeviceStatusFromStream(stream) {
        const videoTracks = stream.getVideoTracks();
        const audioTracks = stream.getAudioTracks();
        
        this.deviceStatus.hasCamera = videoTracks.length > 0;
        this.deviceStatus.hasMicrophone = audioTracks.length > 0;
        this.deviceStatus.cameraEnabled = videoTracks.length > 0 && videoTracks[0].enabled;
        this.deviceStatus.microphoneEnabled = audioTracks.length > 0 && audioTracks[0].enabled;

        console.log('📱 Device Status Updated:');
        console.log('   Camera:', this.deviceStatus.hasCamera, this.deviceStatus.cameraEnabled);
        console.log('   Microphone:', this.deviceStatus.hasMicrophone, this.deviceStatus.microphoneEnabled);
    }

    async handleMediaError(error) {
        console.error('🎯 Handling media error:', error.name, error.message);
        
        // Try simpler constraints as fallback
        try {
            console.log('🔄 Trying simpler constraints...');
            const fallbackConstraints = {
                video: {
                    width: { min: 640, ideal: 1280 },
                    height: { min: 480, ideal: 720 }
                },
                audio: true
            };
            
            this.localStream = await navigator.mediaDevices.getUserMedia(fallbackConstraints);
            this.updateDeviceStatusFromStream(this.localStream);
            console.log('✅ Got stream with fallback constraints');
            return this.localStream;
        } catch (fallbackError) {
            console.error('❌ Fallback also failed:', fallbackError);
            
            let errorMessage = 'Could not access camera/microphone. ';
            
            if (fallbackError.name === 'NotAllowedError') {
                errorMessage += 'Permission denied. ';
                if (this.isMobile) {
                    errorMessage += 'On mobile: Use HTTPS, allow permissions, and try Chrome/Safari.';
                } else {
                    errorMessage += 'Please allow camera and microphone access in your browser settings.';
                }
            } else if (fallbackError.name === 'NotFoundError') {
                errorMessage += 'No camera/microphone found. Please check your device connections.';
            } else if (fallbackError.name === 'NotReadableError') {
                errorMessage += 'Camera/microphone is already in use by another application.';
            } else {
                errorMessage += `Error: ${fallbackError.message}`;
            }
            
            throw new Error(errorMessage);
        }
    }

    setLocalStream(stream) {
        this.localStream = stream;
        
        if (stream) {
            this.updateDeviceStatusFromStream(stream);
            console.log('✅ Local stream set in WebRTC service');
            
            // Update all existing peer connections with the new stream
            this.updatePeerConnectionsWithStream();
        }
    }

    updatePeerConnectionsWithStream() {
        this.peerConnections.forEach((peerConnection, userId) => {
            if (this.localStream) {
                // Remove existing tracks
                const sender = peerConnection.getSenders();
                sender.forEach(sender => {
                    if (sender.track) {
                        peerConnection.removeTrack(sender);
                    }
                });
                
                // Add new tracks
                this.localStream.getTracks().forEach(track => {
                    peerConnection.addTrack(track, this.localStream);
                });
                console.log('🔄 Updated peer connection with new stream for:', userId);
            }
        });
    }

    stopLocalStream() {
        if (this.localStream) {
            this.localStream.getTracks().forEach(track => {
                track.stop();
                console.log('✅ Stopped track:', track.kind, track.id);
            });
            this.localStream = null;
            this.deviceStatus.cameraEnabled = false;
            this.deviceStatus.microphoneEnabled = false;
        }
    }

    setupSocketListeners() {
        // WebRTC signaling events
        this.socketService.on('offer', async (data) => {
            console.log('📨 Received offer from:', data.from);
            if (data.from !== this.userId) {
                await this.handleOffer(data.from, data.offer);
            }
        });

        this.socketService.on('answer', async (data) => {
            console.log('📨 Received answer from:', data.from);
            if (data.from !== this.userId) {
                await this.handleAnswer(data.from, data.answer);
            }
        });

        this.socketService.on('ice-candidate', async (data) => {
            console.log('🧊 Received ICE candidate from:', data.from);
            if (data.from !== this.userId) {
                await this.handleIceCandidate(data.from, data.candidate);
            }
        });

        // User connection events
        this.socketService.on('user-joined', async (data) => {
            if (data.userId !== this.userId && !this.connectedUsers.has(data.userId)) {
                console.log('👤 New user joined, creating peer connection:', data.userId);
                this.connectedUsers.add(data.userId);
                await this.createOffer(data.userId);
            }
        });

        this.socketService.on('user-left', (data) => {
            if (data.userId !== this.userId) {
                console.log('👤 User left, cleaning up:', data.userId);
                this.connectedUsers.delete(data.userId);
                this.cleanupPeerConnection(data.userId);
            }
        });

        // Handle participant list to establish connections with existing users
        this.socketService.on('participant-list', (data) => {
            console.log('📋 Received participant list, establishing connections...');
            if (data.participants) {
                data.participants.forEach(participant => {
                    if (participant.id !== this.userId && !this.connectedUsers.has(participant.id)) {
                        console.log('🔗 Establishing connection with existing participant:', participant.id);
                        this.connectedUsers.add(participant.id);
                        setTimeout(() => {
                            this.createOffer(participant.id);
                        }, 1000);
                    }
                });
            }
        });
    }

    createPeerConnection(userId) {
        console.log('🔗 Creating peer connection for:', userId);
        
        const peerConnection = new RTCPeerConnection(this.configuration);

        // Add local tracks if available
        if (this.localStream) {
            this.localStream.getTracks().forEach(track => {
                console.log('➕ Adding track:', track.kind, track.id);
                try {
                    peerConnection.addTrack(track, this.localStream);
                } catch (error) {
                    console.error('❌ Error adding track:', error);
                }
            });
        }

        // Handle incoming remote stream
        peerConnection.ontrack = (event) => {
            console.log('🎥 Received remote stream from:', userId);
            console.log('   Streams received:', event.streams.length);
            console.log('   Tracks received:', event.track ? event.track.kind : 'none');
            
            const remoteStream = event.streams[0];
            
            if (remoteStream) {
                console.log('   Remote stream active:', !remoteStream.active);
                console.log('   Remote stream id:', remoteStream.id);
                
                this.remoteStreams.set(userId, remoteStream);
                
                // Notify about new remote stream
                this.socketService.emit('remote-stream-added', {
                    userId: userId,
                    stream: remoteStream
                });
                
                console.log('✅ Remote stream added for user:', userId);
                
                // Monitor stream health
                this.monitorStreamHealth(userId, remoteStream);
            } else {
                console.error('❌ No remote stream received from:', userId);
            }
        };

        // Handle ICE candidates
        peerConnection.onicecandidate = (event) => {
            if (event.candidate) {
                console.log('🧊 Sending ICE candidate to:', userId);
                this.socketService.sendIceCandidate({
                    to: userId,
                    candidate: event.candidate
                });
            } else {
                console.log('✅ All ICE candidates gathered for:', userId);
            }
        };

        // Handle connection state changes
        peerConnection.onconnectionstatechange = () => {
            const state = peerConnection.connectionState;
            console.log(`🔗 Connection state with ${userId}:`, state);
            
            if (state === 'connected') {
                console.log('✅ Successfully connected to:', userId);
                this.connectionAttempts.delete(userId);
            } else if (state === 'failed' || state === 'disconnected') {
                console.log('❌ Connection failed with:', userId);
                this.attemptReconnection(userId);
            }
        };

        // Handle ICE connection state
        peerConnection.oniceconnectionstatechange = () => {
            const iceState = peerConnection.iceConnectionState;
            console.log(`🧊 ICE connection state with ${userId}:`, iceState);
            
            if (iceState === 'failed') {
                console.log('❌ ICE connection failed with:', userId);
                this.attemptReconnection(userId);
            }
        };

        // Handle signaling state
        peerConnection.onsignalingstatechange = () => {
            console.log(`📡 Signaling state with ${userId}:`, peerConnection.signalingState);
        };

        // Handle negotiation needed
        peerConnection.onnegotiationneeded = async () => {
            console.log('🔄 Negotiation needed for:', userId);
            try {
                await this.createOffer(userId);
            } catch (error) {
                console.error('❌ Negotiation error:', error);
            }
        };

        this.peerConnections.set(userId, peerConnection);
        return peerConnection;
    }

    async createOffer(userId) {
        try {
            // Check if we already have an active connection
            if (this.peerConnections.has(userId)) {
                const pc = this.peerConnections.get(userId);
                if (pc.connectionState === 'connected') {
                    console.log('✅ Already connected to:', userId);
                    return;
                }
            }

            // Track connection attempts
            const attempts = this.connectionAttempts.get(userId) || 0;
            if (attempts > 3) {
                console.log('🔄 Max connection attempts reached for:', userId);
                return;
            }
            this.connectionAttempts.set(userId, attempts + 1);

            console.log('📨 Creating offer for:', userId, 'attempt:', attempts + 1);
            
            const peerConnection = this.createPeerConnection(userId);
            
            // Wait for ICE gathering
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            const offer = await peerConnection.createOffer({
                offerToReceiveAudio: true,
                offerToReceiveVideo: true,
                iceRestart: attempts > 0 // Restart ICE on retry
            });
            
            await peerConnection.setLocalDescription(offer);

            this.socketService.sendOffer({
                to: userId,
                offer: offer
            });

            console.log('✅ Offer created and sent to:', userId);
            
        } catch (error) {
            console.error('❌ Error creating offer:', error);
            // Retry after delay with exponential backoff
            const delay = Math.min(1000 * Math.pow(2, this.connectionAttempts.get(userId) || 0), 10000);
            setTimeout(() => {
                if (!this.peerConnections.has(userId) || 
                    this.peerConnections.get(userId).connectionState !== 'connected') {
                    this.createOffer(userId);
                }
            }, delay);
        }
    }

    async handleOffer(userId, offer) {
        try {
            console.log('📨 Handling offer from:', userId);
            
            // Clean up existing connection if any
            if (this.peerConnections.has(userId)) {
                this.cleanupPeerConnection(userId);
            }
            
            const peerConnection = this.createPeerConnection(userId);
            
            await peerConnection.setRemoteDescription(offer);
            console.log('✅ Remote description set for:', userId);
            
            const answer = await peerConnection.createAnswer({
                offerToReceiveAudio: true,
                offerToReceiveVideo: true
            });
            
            await peerConnection.setLocalDescription(answer);

            this.socketService.sendAnswer({
                to: userId,
                answer: answer
            });

            console.log('✅ Answer sent to:', userId);
            
        } catch (error) {
            console.error('❌ Error handling offer:', error);
        }
    }

    async handleAnswer(userId, answer) {
        try {
            console.log('📨 Handling answer from:', userId);
            const peerConnection = this.peerConnections.get(userId);
            
            if (peerConnection) {
                await peerConnection.setRemoteDescription(answer);
                console.log('✅ Remote description set for:', userId);
            } else {
                console.error('❌ No peer connection found for:', userId);
            }
        } catch (error) {
            console.error('❌ Error handling answer:', error);
        }
    }

    async handleIceCandidate(userId, candidate) {
        try {
            console.log('🧊 Handling ICE candidate from:', userId);
            const peerConnection = this.peerConnections.get(userId);
            
            if (peerConnection) {
                await peerConnection.addIceCandidate(candidate);
                console.log('✅ ICE candidate added for:', userId);
            } else {
                console.error('❌ No peer connection found for ICE candidate from:', userId);
            }
        } catch (error) {
            console.error('❌ Error handling ICE candidate:', error);
        }
    }

    attemptReconnection(userId) {
        const attempts = this.connectionAttempts.get(userId) || 0;
        if (attempts < 3) {
            console.log('🔄 Attempting reconnection to:', userId, 'attempt:', attempts + 1);
            setTimeout(() => {
                this.createOffer(userId);
            }, 2000 * (attempts + 1));
        } else {
            console.log('❌ Max reconnection attempts reached for:', userId);
            this.cleanupPeerConnection(userId);
        }
    }

    monitorStreamHealth(userId, stream) {
        const videoTracks = stream.getVideoTracks();
        const audioTracks = stream.getAudioTracks();
        
        console.log('🔍 Monitoring stream health for:', userId);
        console.log('   Video tracks:', videoTracks.length);
        console.log('   Audio tracks:', audioTracks.length);
        
        videoTracks.forEach(track => {
            track.onmute = () => console.log('❌ Video muted for:', userId);
            track.onunmute = () => console.log('✅ Video unmuted for:', userId);
            track.onended = () => console.log('⏹️ Video ended for:', userId);
        });
        
        audioTracks.forEach(track => {
            track.onmute = () => console.log('❌ Audio muted for:', userId);
            track.onunmute = () => console.log('✅ Audio unmuted for:', userId);
            track.onended = () => console.log('⏹️ Audio ended for:', userId);
        });
    }

    cleanupPeerConnection(userId) {
        const peerConnection = this.peerConnections.get(userId);
        if (peerConnection) {
            peerConnection.close();
            this.peerConnections.delete(userId);
            this.remoteStreams.delete(userId);
            this.connectedUsers.delete(userId);
            this.connectionAttempts.delete(userId);
            console.log('✅ Cleaned up peer connection for:', userId);
        }
    }

    joinRoom(roomId) {
        this.currentRoomId = roomId;
        this.connectedUsers.clear();
        this.connectionAttempts.clear();
        console.log('🏠 WebRTC joining room:', roomId);
    }

    leaveRoom() {
        console.log('🚪 Leaving room - cleaning up WebRTC connections');
        
        // Close all peer connections
        this.peerConnections.forEach((peerConnection, userId) => {
            peerConnection.close();
        });
        
        // Clear maps
        this.peerConnections.clear();
        this.remoteStreams.clear();
        this.connectedUsers.clear();
        this.connectionAttempts.clear();
        
        // Stop local stream
        this.stopLocalStream();
        
        this.currentRoomId = null;
        console.log('✅ WebRTC service cleaned up');
    }

    toggleMute() {
        if (this.localStream) {
            const audioTracks = this.localStream.getAudioTracks();
            if (audioTracks.length > 0) {
                const newState = !audioTracks[0].enabled;
                audioTracks[0].enabled = newState;
                this.deviceStatus.microphoneEnabled = newState;
                
                console.log('🔇 Microphone', newState ? 'enabled' : 'disabled');
                
                // Notify other participants
                this.socketService.emit('device-status-update', {
                    microphoneEnabled: newState
                });
                
                return !newState; // Return muted state
            }
        }
        return false;
    }

    toggleVideo() {
        if (this.localStream) {
            const videoTracks = this.localStream.getVideoTracks();
            if (videoTracks.length > 0) {
                const newState = !videoTracks[0].enabled;
                videoTracks[0].enabled = newState;
                this.deviceStatus.cameraEnabled = newState;
                
                console.log('📹 Camera', newState ? 'enabled' : 'disabled');
                
                // Notify other participants
                this.socketService.emit('device-status-update', {
                    cameraEnabled: newState
                });
                
                return !newState; // Return video off state
            }
        }
        return false;
    }

    // Enhanced audio level monitoring
    async startAudioMonitoring() {
        if (!this.localStream || !this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const source = this.audioContext.createMediaStreamSource(this.localStream);
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
            source.connect(this.analyser);
            this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
        }
    }

    getAudioLevel() {
        if (!this.analyser || !this.dataArray) return 0;
        
        this.analyser.getByteFrequencyData(this.dataArray);
        const average = this.dataArray.reduce((a, b) => a + b) / this.dataArray.length;
        return Math.min(average / 255 * 100, 100);
    }

    getRemoteStreams() {
        return this.remoteStreams;
    }

    getUserId() {
        return this.userId;
    }

    getDeviceStatus() {
        return this.deviceStatus;
    }

    isMobileDevice() {
        return this.isMobile;
    }

    // Debug method to check connection status
    getConnectionStatus() {
        const status = {};
        this.peerConnections.forEach((pc, userId) => {
            status[userId] = {
                connectionState: pc.connectionState,
                iceConnectionState: pc.iceConnectionState,
                signalingState: pc.signalingState
            };
        });
        return status;
    }
}