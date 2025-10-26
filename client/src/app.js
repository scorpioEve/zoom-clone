class ZoomCloneApp {
    constructor() {
        this.socketService = new SocketService();
        this.webrtcService = new WebRTCService();
        this.currentMeetingId = null;
        this.isHost = false;
        this.participants = new Map();
        this.meetingStartTime = null;
        this.meetingTimer = null;
        this.localUserId = this.webrtcService.getUserId();
        this.isMobile = this.detectMobileDevice();
        this.localStream = null;
        
        this.initializeApp();
    }

    detectMobileDevice() {
        return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    }

    async initializeApp() {
        console.log('🎬 Initializing Zoom Clone App...');
        
        try {
            // Initialize services
            this.socketService.connect();
            this.webrtcService.initialize(this.socketService);

            // Set up event listeners
            this.setupEventListeners();
            this.setupSocketListeners();
            
            // Mobile-specific setup
            if (this.isMobile) {
                this.setupMobileConnection();
                this.showMobileInstructions();
            }

            // Initialize user name
            this.initializeUserName();

            // Check if we should auto-join a meeting from URL
            this.checkAutoJoin();

            console.log('✅ Zoom Clone App initialized');
            console.log('📱 Mobile:', this.isMobile);
            console.log('👤 User ID:', this.localUserId);
            
        } catch (error) {
            console.error('❌ Error initializing app:', error);
            this.showNotification('Failed to initialize app: ' + error.message, 'error');
        }
    }

    setupMobileConnection() {
        if (!this.isMobile) return;
        
        console.log('📱 Setting up mobile connection...');
        
        // Mobile-specific socket events
        this.socketService.on('connected', (data) => {
            console.log('📱 Mobile connected to server:', data);
            this.showNotification('Connected to meeting server', 'success');
        });

        this.socketService.on('connection-error', (data) => {
            console.error('📱 Connection error:', data);
            this.showNotification('Connection error: ' + data.message, 'error');
        });

        this.socketService.on('reconnecting', (data) => {
            console.log('📱 Reconnecting...', data.attempt);
            this.showNotification('Reconnecting to server...', 'info');
        });

        this.socketService.on('mobile-ready-ack', (data) => {
            console.log('📱 Mobile ready acknowledged:', data);
        });

        // Send mobile ready signal
        this.socketService.emit('mobile-ready', {
            userId: this.localUserId,
            userAgent: navigator.userAgent,
            timestamp: new Date().toISOString()
        });
    }

    initializeUserName() {
        const savedName = localStorage.getItem('zoom-clone-username');
        const nameInput = document.getElementById('userNameInput');
        const saveNameBtn = document.getElementById('saveNameBtn');
        
        console.log('👤 Initializing user name, saved name:', savedName);
        
        if (savedName && nameInput) {
            nameInput.value = savedName;
            this.updateNameDisplay(savedName);
        } else {
            // Show input if no name is saved
            this.showNameInput();
        }
        
        if (saveNameBtn) {
            saveNameBtn.addEventListener('click', () => {
                this.saveUserName();
            });
        }
        
        if (nameInput) {
            nameInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.saveUserName();
                }
            });
        }
    }

    saveUserName() {
        const nameInput = document.getElementById('userNameInput');
        if (!nameInput) {
            console.error('❌ Name input not found');
            return;
        }
        
        const userName = nameInput.value.trim();
        console.log('💾 Saving user name:', userName);
        
        if (userName && userName.length > 0) {
            if (userName.length > 20) {
                alert('Name must be 20 characters or less');
                return;
            }
            
            try {
                localStorage.setItem('zoom-clone-username', userName);
                this.updateNameDisplay(userName);
                this.showNotification('✓ Name saved successfully!', 'success');
                console.log('✅ Name saved:', userName);
            } catch (error) {
                console.error('❌ Error saving name to localStorage:', error);
                this.showNotification('Error saving name: ' + error.message, 'error');
            }
        } else {
            alert('Please enter a valid name');
        }
    }

    updateNameDisplay(userName) {
        const nameSection = document.querySelector('.name-section');
        if (!nameSection) {
            console.error('❌ Name section not found');
            return;
        }

        // Remove existing display
        const existingDisplay = nameSection.querySelector('.name-display');
        if (existingDisplay) {
            existingDisplay.remove();
        }

        const nameDisplay = document.createElement('div');
        nameDisplay.className = 'name-display';
        nameDisplay.innerHTML = `
            <div style="display: flex; align-items: center; gap: 10px; justify-content: center;">
                <span>Displaying as: <strong>${userName}</strong></span>
                <button onclick="app.showNameInput()" class="btn btn-secondary" style="padding: 5px 10px; font-size: 0.9rem;">
                    Change Name
                </button>
            </div>
        `;
        
        nameSection.appendChild(nameDisplay);
        
        // Hide the input section
        const inputGroup = nameSection.querySelector('.input-group');
        if (inputGroup) {
            inputGroup.style.display = 'none';
        }
        
        console.log('✅ Name display updated:', userName);
    }

    showNameInput() {
        const nameSection = document.querySelector('.name-section');
        if (!nameSection) return;

        const nameDisplay = nameSection.querySelector('.name-display');
        const inputGroup = nameSection.querySelector('.input-group');
        
        if (nameDisplay) {
            nameDisplay.style.display = 'none';
        }
        if (inputGroup) {
            inputGroup.style.display = 'flex';
            
            // Focus on input
            const nameInput = document.getElementById('userNameInput');
            if (nameInput) {
                nameInput.focus();
                nameInput.select();
            }
        }
        
        console.log('👤 Showing name input');
    }

    getUserName() {
        const userName = localStorage.getItem('zoom-clone-username');
        if (!userName) {
            this.showNameInput();
            throw new Error('Please set your display name first by clicking "Save Name"');
        }
        return userName;
    }

    setupEventListeners() {
        console.log('🔧 Setting up event listeners...');
        
        // Home screen buttons
        const createMeetingBtn = document.getElementById('createMeetingBtn');
        const joinMeetingBtn = document.getElementById('joinMeetingBtn');
        const meetingIdInput = document.getElementById('meetingIdInput');
        const muteBtn = document.getElementById('muteBtn');
        const videoBtn = document.getElementById('videoBtn');
        const leaveBtn = document.getElementById('leaveBtn');

        if (createMeetingBtn) {
            createMeetingBtn.addEventListener('click', () => {
                console.log('🎯 Create Meeting button clicked');
                this.createMeeting();
            });
        } else {
            console.error('❌ Create Meeting button not found');
        }

        if (joinMeetingBtn) {
            joinMeetingBtn.addEventListener('click', () => {
                const meetingId = meetingIdInput ? meetingIdInput.value.trim() : '';
                console.log('🎯 Join Meeting button clicked, meeting ID:', meetingId);
                this.joinMeeting(meetingId);
            });
        } else {
            console.error('❌ Join Meeting button not found');
        }

        // Enter key for joining meeting
        if (meetingIdInput) {
            meetingIdInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    const meetingId = meetingIdInput.value.trim();
                    console.log('↩️ Enter key pressed for meeting ID:', meetingId);
                    this.joinMeeting(meetingId);
                }
            });
        }

        // Meeting controls
        if (muteBtn) {
            muteBtn.addEventListener('click', () => {
                console.log('🎤 Mute button clicked');
                this.toggleMute();
            });
        }

        if (videoBtn) {
            videoBtn.addEventListener('click', () => {
                console.log('📹 Video button clicked');
                this.toggleVideo();
            });
        }

        if (leaveBtn) {
            leaveBtn.addEventListener('click', () => {
                console.log('🚪 Leave button clicked');
                this.leaveMeeting();
            });
        }

        console.log('✅ Event listeners setup complete');
    }

    setupSocketListeners() {
        // Connection events
        this.socketService.on('connected', () => {
            console.log('✅ Connected to server');
            this.showNotification('Connected to server', 'success');
        });

        this.socketService.on('disconnected', () => {
            console.log('❌ Disconnected from server');
            this.showNotification('Connection lost - attempting to reconnect', 'error');
        });

        // Room events
        this.socketService.on('room-created', (data) => {
            console.log('✅ Room created event received:', data);
            this.handleRoomCreated(data);
        });

        this.socketService.on('room-joined', (data) => {
            console.log('✅ Room joined event received:', data);
            this.handleRoomJoined(data);
        });

        this.socketService.on('room-error', (data) => {
            console.error('❌ Room error:', data);
            this.showNotification('Error: ' + (data.message || 'Unknown error'), 'error');
            this.showScreen('homeScreen');
            this.showLoadingState(false);
        });

        // Mobile-specific events
        this.socketService.on('mobile-join-ack', (data) => {
            console.log('📱 Mobile join acknowledged:', data);
        });

        this.socketService.on('mobile-join-error', (data) => {
            console.error('📱 Mobile join error:', data);
            this.showNotification('Mobile join failed: ' + data.message, 'error');
            this.showLoadingState(false);
        });

        // Participant events
        this.socketService.on('user-joined', (data) => {
            console.log('👤 User joined:', data);
            this.addParticipant(data.userId, data.userName, data.isHost);
        });

        this.socketService.on('user-left', (data) => {
            console.log('👤 User left:', data);
            this.removeParticipant(data.userId);
        });

        this.socketService.on('participant-list', (data) => {
            console.log('📋 Participant list received:', data);
            this.updateParticipantList(data.participants);
        });

        // WebRTC events
        this.socketService.on('offer', (data) => {
            console.log('📨 Received offer:', data);
            this.webrtcService.handleOffer(data.offer, data.from);
        });

        this.socketService.on('answer', (data) => {
            console.log('📨 Received answer:', data);
            this.webrtcService.handleAnswer(data.answer, data.from);
        });

        this.socketService.on('ice-candidate', (data) => {
            console.log('📨 Received ICE candidate:', data);
            this.webrtcService.handleIceCandidate(data.candidate, data.from);
        });

        this.socketService.on('remote-stream-added', (data) => {
            console.log('🎥 Remote stream added:', data);
            this.addRemoteVideo(data.userId, data.stream);
        });

        this.socketService.on('device-status-update', (data) => {
            console.log('⚙️ Device status update:', data);
            this.updateParticipantDeviceStatus(data.userId, data);
        });

        // Error handling
        this.socketService.on('error', (data) => {
            console.error('❌ Socket error:', data);
            this.showNotification('Connection error: ' + (data.message || 'Unknown error'), 'error');
        });
    }

    handleRoomCreated(data) {
        console.log('🏠 Handling room creation:', data);
        this.currentMeetingId = data.roomId;
        this.isHost = data.isHost;
        this.updateMeetingUI();
        this.showMeetingLink();
        this.showLoadingState(false);
        
        // Initialize WebRTC for the room
        this.webrtcService.joinRoom(this.currentMeetingId);
        
        console.log('✅ Successfully handled room creation');
    }

    handleRoomJoined(data) {
        console.log('🚪 Handling room join:', data);
        this.currentMeetingId = data.roomId;
        this.isHost = data.isHost;
        this.updateMeetingUI();
        this.showLoadingState(false);
        
        // Initialize WebRTC for the room
        this.webrtcService.joinRoom(this.currentMeetingId);
        
        console.log('✅ Successfully handled room join');
    }

    async createMeeting() {
        try {
            console.log('🚀 Starting meeting creation process...');
            this.showLoadingState(true);
            
            const userName = this.getUserName();
            console.log('👤 Using user name:', userName);
            
            console.log('📞 Creating room via API...');
            const response = await fetch('/api/create-room', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            console.log('✅ API response:', data);
            
            if (!data.success) {
                throw new Error(data.message || 'Failed to create room');
            }
            
            console.log('✅ Room created with ID:', data.roomId);
            
            console.log('🎥 Starting local media...');
            const mediaStarted = await this.startLocalMedia();
            if (!mediaStarted) {
                throw new Error('Failed to start camera/microphone');
            }
            
            console.log('🔗 Joining room via socket...');
            this.socketService.createRoom(data.roomId, this.localUserId, userName);
            
        } catch (error) {
            console.error('❌ Error creating meeting:', error);
            this.showNotification('Error creating meeting: ' + error.message, 'error');
            this.showLoadingState(false);
        }
    }

    async joinMeetingMobile(meetingId) {
        try {
            console.log('📱 Mobile join process started...');
            this.showLoadingState(true);
            
            const userName = this.getUserName();
            
            // Send mobile join request first
            this.socketService.emit('mobile-join', {
                roomId: meetingId,
                userId: this.localUserId,
                userName: userName
            });

            // Set up mobile join listeners
            return new Promise((resolve, reject) => {
                const timeout = setTimeout(() => {
                    reject(new Error('Mobile join timeout'));
                }, 10000);

                this.socketService.on('mobile-join-ack', (data) => {
                    clearTimeout(timeout);
                    console.log('📱 Mobile join acknowledged:', data);
                    resolve(true);
                });

                this.socketService.on('mobile-join-error', (data) => {
                    clearTimeout(timeout);
                    console.error('📱 Mobile join error:', data);
                    reject(new Error(data.message));
                });
            });

        } catch (error) {
            console.error('❌ Mobile join error:', error);
            throw error;
        }
    }

    async joinMeeting(meetingId) {
        if (!meetingId) {
            alert('Please enter a meeting ID');
            return;
        }

        try {
            console.log('🚀 Starting meeting join process for:', meetingId);
            this.showLoadingState(true);
            
            const userName = this.getUserName();
            console.log('👤 Using user name:', userName);
            
            // Mobile-specific join process
            if (this.isMobile) {
                await this.joinMeetingMobile(meetingId);
            }
            
            console.log('🔍 Checking if room exists...');
            const response = await fetch(`/api/room/${meetingId}`);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            console.log('✅ Room check response:', data);
            
            if (!data.exists) {
                throw new Error(data.message || 'Meeting not found. Please check the meeting ID.');
            }
            
            console.log('✅ Room exists, joining...');
            
            console.log('🎥 Starting local media...');
            const mediaStarted = await this.startLocalMedia();
            if (!mediaStarted) {
                throw new Error('Failed to start camera/microphone');
            }
            
            console.log('🔗 Joining room via socket...');
            this.socketService.joinRoom(meetingId, this.localUserId, userName);
            
        } catch (error) {
            console.error('❌ Error joining meeting:', error);
            this.showNotification('Error joining meeting: ' + error.message, 'error');
            this.showLoadingState(false);
        }
    }

    async startLocalMedia() {
        try {
            console.log('🎥 Starting local media...');
            
            // Start local stream through WebRTC service
            this.localStream = await this.webrtcService.startLocalStream();
            
            // Display local video
            const localVideo = document.getElementById('localVideo');
            if (localVideo) {
                console.log('📺 Setting up local video element...');
                
                // Clear any existing stream
                localVideo.srcObject = null;
                
                // Set the new stream
                localVideo.srcObject = this.localStream;
                localVideo.muted = true;
                localVideo.playsInline = true;
                
                // Wait for video to load
                await new Promise((resolve, reject) => {
                    localVideo.onloadedmetadata = () => {
                        console.log('✅ Video metadata loaded');
                        resolve();
                    };
                    
                    localVideo.onerror = (e) => {
                        console.error('❌ Video error:', e);
                        reject(new Error('Video failed to load'));
                    };
                    
                    // Timeout fallback
                    setTimeout(() => {
                        console.log('⚠️ Video load timeout, continuing anyway...');
                        resolve();
                    }, 3000);
                });
                
                // Try to play
                await localVideo.play().catch(e => {
                    console.warn('⚠️ Auto-play prevented:', e);
                });
            }
            
            // Initialize WebRTC with the local stream
            this.webrtcService.setLocalStream(this.localStream);
            
            // Update device status
            const deviceStatus = this.webrtcService.getDeviceStatus();
            this.updateDeviceStatus(deviceStatus);
            
            console.log('✅ Local media started successfully');
            return true;
            
        } catch (error) {
            console.error('❌ Error starting local media:', error);
            
            // Update device status to show errors
            this.updateDeviceStatus({
                hasCamera: false,
                hasMicrophone: false,
                cameraEnabled: false,
                microphoneEnabled: false
            });
            
            this.showNotification('Camera/Mic Error: ' + error.message, 'error');
            return false;
        }
    }

    updateDeviceStatus(deviceStatus) {
        const cameraStatus = document.getElementById('cameraStatus');
        const micStatus = document.getElementById('micStatus');
        
        if (cameraStatus) {
            cameraStatus.textContent = deviceStatus.hasCamera ? 
                (deviceStatus.cameraEnabled ? '📹' : '📹❌') : '📹❌';
            cameraStatus.title = deviceStatus.hasCamera ? 
                (deviceStatus.cameraEnabled ? 'Camera enabled' : 'Camera disabled') : 
                'No camera available';
        }
        
        if (micStatus) {
            micStatus.textContent = deviceStatus.hasMicrophone ? 
                (deviceStatus.microphoneEnabled ? '🎤' : '🎤❌') : '🎤❌';
            micStatus.title = deviceStatus.hasMicrophone ? 
                (deviceStatus.microphoneEnabled ? 'Microphone enabled' : 'Microphone disabled') : 
                'No microphone available';
        }
    }

    addParticipant(userId, userName, isHost = false) {
        if (userId === this.localUserId) return;
        
        this.participants.set(userId, {
            id: userId,
            name: userName,
            audioEnabled: true,
            videoEnabled: true,
            isHost: isHost
        });
        
        this.updateParticipantsDisplay();
        console.log('✅ Added participant:', userName, 'isHost:', isHost);
    }

    removeParticipant(userId) {
        this.participants.delete(userId);
        this.removeRemoteVideo(userId);
        this.updateParticipantsDisplay();
        console.log('✅ Removed participant:', userId);
    }

    updateParticipantList(participants) {
        console.log('📋 Updating participant list with', participants.length, 'participants');
        
        this.participants.clear();
        
        participants.forEach(participant => {
            if (participant.id !== this.localUserId) {
                this.participants.set(participant.id, participant);
            }
        });
        
        this.updateParticipantsDisplay();
    }

    updateParticipantDeviceStatus(userId, deviceStatus) {
        const participant = this.participants.get(userId);
        if (participant) {
            if (deviceStatus.cameraEnabled !== undefined) {
                participant.videoEnabled = deviceStatus.cameraEnabled;
            }
            if (deviceStatus.microphoneEnabled !== undefined) {
                participant.audioEnabled = deviceStatus.microphoneEnabled;
            }
            this.updateParticipantsDisplay();
        }
    }

    updateParticipantsDisplay() {
        const participantsList = document.getElementById('participantsList');
        const participantsCount = document.getElementById('participantsCount');
        
        if (!participantsList) return;
        
        // Update count (include local user)
        const totalCount = this.participants.size + 1;
        if (participantsCount) {
            participantsCount.textContent = totalCount;
        }
        
        // Clear current list
        participantsList.innerHTML = '';
        
        // Add local user first
        const localUserName = localStorage.getItem('zoom-clone-username') || 'You';
        this.addParticipantToList(this.localUserId, localUserName, true, this.isHost);
        
        // Add other participants
        this.participants.forEach((participant, userId) => {
            this.addParticipantToList(userId, participant.name, false, participant.isHost);
        });
    }

    addParticipantToList(userId, userName, isLocal, isHost = false) {
        const participantsList = document.getElementById('participantsList');
        const participantElement = document.createElement('div');
        participantElement.className = 'participant-item';
        participantElement.id = `participant-${userId}`;
        
        const participant = this.participants.get(userId);
        const avatarColor = this.getRandomColor();
        const initials = userName.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
        
        participantElement.innerHTML = `
            <div class="participant-avatar" style="background: ${avatarColor}">
                ${initials}
            </div>
            <div class="participant-info">
                <div class="participant-name">
                    ${userName}
                    ${isLocal ? '<span class="you-badge">(You)</span>' : ''}
                    ${isHost ? '<span class="host-badge">Host</span>' : ''}
                </div>
                <div class="participant-status">
                    ${participant ? (participant.audioEnabled ? '🎤' : '🎤❌') : '🎤'} • 
                    ${participant ? (participant.videoEnabled ? '📹' : '📹❌') : '📹'} •
                    <span class="status-indicator online"></span> Online
                </div>
            </div>
        `;
        
        participantsList.appendChild(participantElement);
    }

    getRandomColor() {
        const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8'];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    addRemoteVideo(userId, stream) {
        const videoContainer = document.getElementById('videoContainer');
        if (!videoContainer) return;
        
        // Check if video already exists
        const existingVideo = document.getElementById(`remoteVideo-${userId}`);
        if (existingVideo) {
            existingVideo.srcObject = stream;
            return;
        }

        const videoWrapper = document.createElement('div');
        videoWrapper.className = 'video-wrapper';
        videoWrapper.id = `videoWrapper-${userId}`;

        const video = document.createElement('video');
        video.id = `remoteVideo-${userId}`;
        video.autoplay = true;
        video.playsInline = true;
        video.srcObject = stream;

        const participant = this.participants.get(userId);
        const videoLabel = document.createElement('div');
        videoLabel.className = 'video-label';
        videoLabel.textContent = participant ? participant.name : `User ${userId.substring(0, 8)}`;

        videoWrapper.appendChild(video);
        videoWrapper.appendChild(videoLabel);
        videoContainer.appendChild(videoWrapper);

        console.log('✅ Added remote video for user:', userId);
    }

    removeRemoteVideo(userId) {
        const videoWrapper = document.getElementById(`videoWrapper-${userId}`);
        if (videoWrapper) {
            videoWrapper.remove();
            console.log('✅ Removed remote video for user:', userId);
        }
    }

    toggleMute() {
        const isMuted = this.webrtcService.toggleMute();
        const muteBtn = document.getElementById('muteBtn');
        
        if (muteBtn) {
            if (isMuted) {
                muteBtn.classList.add('muted');
                muteBtn.innerHTML = '🎤❌';
                muteBtn.title = 'Unmute';
            } else {
                muteBtn.classList.remove('muted');
                muteBtn.innerHTML = '🎤';
                muteBtn.title = 'Mute';
            }
        }
        
        // Update device status display
        const deviceStatus = this.webrtcService.getDeviceStatus();
        this.updateDeviceStatus(deviceStatus);
        
        console.log('🔇 Microphone', isMuted ? 'muted' : 'unmuted');
    }

    toggleVideo() {
        const isVideoOff = this.webrtcService.toggleVideo();
        const videoBtn = document.getElementById('videoBtn');
        
        if (videoBtn) {
            if (isVideoOff) {
                videoBtn.classList.add('video-off');
                videoBtn.innerHTML = '📹❌';
                videoBtn.title = 'Start Video';
            } else {
                videoBtn.classList.remove('video-off');
                videoBtn.innerHTML = '📹';
                videoBtn.title = 'Stop Video';
            }
        }
        
        // Update device status display
        const deviceStatus = this.webrtcService.getDeviceStatus();
        this.updateDeviceStatus(deviceStatus);
        
        console.log('📹 Camera', isVideoOff ? 'turned off' : 'turned on');
    }

    updateMeetingUI() {
        this.showScreen('meetingScreen');
        
        const currentMeetingId = document.getElementById('currentMeetingId');
        if (currentMeetingId) {
            currentMeetingId.textContent = this.currentMeetingId;
        }
        
        // Update URL
        const newUrl = `${window.location.origin}${window.location.pathname}?meeting=${this.currentMeetingId}`;
        window.history.pushState({ path: newUrl }, '', newUrl);
        
        // Start meeting timer
        this.startMeetingTimer();
        
        console.log('✅ Meeting UI updated for room:', this.currentMeetingId);
    }

    showMeetingLink() {
        const meetingLink = document.getElementById('meetingLink');
        const meetingUrl = `${window.location.origin}${window.location.pathname}?meeting=${this.currentMeetingId}`;
        
        if (meetingLink) {
            meetingLink.innerHTML = `
                <h3>🎉 Meeting Created Successfully!</h3>
                <p><strong>Meeting ID:</strong> <code style="background: #f1f1f1; padding: 2px 6px; border-radius: 3px;">${this.currentMeetingId}</code></p>
                <p>Share this link with others:</p>
                <div style="background: white; padding: 12px; border-radius: 8px; margin: 10px 0; border: 1px solid #ddd; word-break: break-all;">
                    <a href="${meetingUrl}" target="_blank" style="color: #2D8CFF; text-decoration: none;">${meetingUrl}</a>
                </div>
                <div style="display: flex; gap: 10px; justify-content: center;">
                    <button onclick="app.copyToClipboard('${meetingUrl}')" class="btn btn-secondary" style="margin-top: 5px;">
                        📋 Copy Meeting Link
                    </button>
                    <button onclick="app.copyToClipboard('${this.currentMeetingId}')" class="btn btn-secondary" style="margin-top: 5px;">
                        🔢 Copy Meeting ID
                    </button>
                </div>
            `;
            meetingLink.classList.remove('hidden');
        }
    }

    copyToClipboard(text) {
        navigator.clipboard.writeText(text).then(() => {
            this.showNotification('Copied to clipboard!', 'success');
        }).catch(err => {
            // Fallback for older browsers
            const textArea = document.createElement('textarea');
            textArea.value = text;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            this.showNotification('Copied to clipboard!', 'success');
        });
    }

    leaveMeeting() {
        console.log('🚪 Leaving meeting...');
        
        // Stop meeting timer
        this.stopMeetingTimer();

        // Leave the room
        if (this.currentMeetingId) {
            this.socketService.leaveRoom(this.currentMeetingId, this.localUserId);
        }

        // Clean up WebRTC
        this.webrtcService.leaveRoom();

        // Clear participants and videos
        this.participants.clear();
        this.clearRemoteVideos();

        // Reset states
        this.currentMeetingId = null;
        this.isHost = false;

        // Show home screen
        this.showScreen('homeScreen');
        window.history.pushState({}, '', window.location.pathname);

        this.showLoadingState(false);
        console.log('✅ Successfully left meeting');
    }

    showScreen(screenId) {
        // Hide all screens
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.add('hidden');
        });
        
        // Show target screen
        const targetScreen = document.getElementById(screenId);
        if (targetScreen) {
            targetScreen.classList.remove('hidden');
        }
        
        console.log('🖥️ Switched to screen:', screenId);
    }

    startMeetingTimer() {
        this.meetingStartTime = new Date();
        this.meetingTimer = setInterval(() => {
            const elapsed = Math.floor((new Date() - this.meetingStartTime) / 1000);
            const hours = Math.floor(elapsed / 3600);
            const minutes = Math.floor((elapsed % 3600) / 60);
            const seconds = elapsed % 60;
            
            const timerElement = document.getElementById('meetingTimer');
            if (timerElement) {
                timerElement.textContent = 
                    `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            }
        }, 1000);
        
        console.log('⏰ Meeting timer started');
    }

    stopMeetingTimer() {
        if (this.meetingTimer) {
            clearInterval(this.meetingTimer);
            this.meetingTimer = null;
            console.log('⏰ Meeting timer stopped');
        }
    }

    showLoadingState(show) {
        const buttons = document.querySelectorAll('button');
        buttons.forEach(btn => {
            btn.disabled = show;
        });
        
        if (show) {
            document.body.classList.add('loading');
        } else {
            document.body.classList.remove('loading');
        }
        
        console.log('🔄 Loading state:', show ? 'enabled' : 'disabled');
    }

    showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'error' ? '#ff6b6b' : type === 'success' ? '#51cf66' : '#339af0'};
            color: white;
            padding: 15px 20px;
            border-radius: 8px;
            z-index: 10000;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            animation: slideIn 0.3s ease;
        `;
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 3000);
    }

    showMobileInstructions() {
        if (!this.isMobile) return;
        
        const instructions = `
            <div class="mobile-instructions">
                <h4>📱 Mobile Instructions:</h4>
                <p><strong>For best results:</strong></p>
                <ul>
                    <li>• Use <strong>WiFi</strong> connection</li>
                    <li>• Allow <strong>camera & microphone</strong> permissions</li>
                    <li>• Use <strong>Chrome or Safari</strong> browser</li>
                    <li>• Keep screen <strong>awake</strong> during meeting</li>
                </ul>
                <p style="color: #dc3545; font-size: 0.9rem;">
                    ⚠️ <strong>Note:</strong> HTTP may not work for camera on some devices. 
                    For full functionality, use HTTPS or ngrok.
                </p>
            </div>
        `;
        
        const homeScreen = document.getElementById('homeScreen');
        if (homeScreen) {
            const existingInstructions = homeScreen.querySelector('.mobile-instructions');
            if (!existingInstructions) {
                const instructionsElement = document.createElement('div');
                instructionsElement.className = 'mobile-instructions';
                instructionsElement.innerHTML = instructions;
                homeScreen.insertBefore(instructionsElement, homeScreen.querySelector('.button-group'));
            }
        }
    }

    clearRemoteVideos() {
        const videoContainer = document.getElementById('videoContainer');
        if (videoContainer) {
            const remoteVideos = videoContainer.querySelectorAll('.video-wrapper:not(:first-child)');
            remoteVideos.forEach(video => video.remove());
            console.log('✅ Cleared all remote videos');
        }
    }

    checkAutoJoin() {
        const urlParams = new URLSearchParams(window.location.search);
        const meetingId = urlParams.get('meeting');
        
        if (meetingId && meetingId.trim() !== '') {
            const meetingIdInput = document.getElementById('meetingIdInput');
            if (meetingIdInput) {
                meetingIdInput.value = meetingId;
            }
            setTimeout(() => {
                this.joinMeeting(meetingId);
            }, 1000);
        }
    }

    // Test methods
    async testMicrophone() {
        try {
            console.log('🎤 Testing microphone...');
            this.showNotification('Testing microphone... Speak now!', 'info');
            
            const isWorking = await this.webrtcService.testMicrophone();
            
            if (isWorking) {
                this.showNotification('✅ Microphone is working!', 'success');
                console.log('✅ Microphone test passed');
            } else {
                this.showNotification('❌ No audio detected. Check microphone permissions.', 'error');
                console.log('❌ Microphone test failed - no audio detected');
            }
            
            return isWorking;
        } catch (error) {
            console.error('❌ Microphone test error:', error);
            this.showNotification('Microphone test failed: ' + error.message, 'error');
            return false;
        }
    }

    testCamera() {
        try {
            console.log('📹 Testing camera...');
            const localVideo = document.getElementById('localVideo');
            if (localVideo && localVideo.srcObject) {
                this.showNotification('✅ Camera is working!', 'success');
                return true;
            } else {
                this.showNotification('❌ Camera not working. Check permissions.', 'error');
                return false;
            }
        } catch (error) {
            console.error('❌ Camera test error:', error);
            this.showNotification('Camera test failed: ' + error.message, 'error');
            return false;
        }
    }
}

// Initialize the app when the page loads
document.addEventListener('DOMContentLoaded', () => {
    window.app = new ZoomCloneApp();
    console.log('🎉 Zoom Clone App initialized successfully');
});

// Handle page refresh/closing
window.addEventListener('beforeunload', () => {
    if (window.app && window.app.currentMeetingId) {
        window.app.leaveMeeting();
    }
});