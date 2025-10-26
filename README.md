# Zoom Clone

A simple Zoom clone with real-time video conferencing.

## Features
- Start/Join meetings
- Real-time video/audio
- Participant list
- Mobile support

## Setup
1. Install dependencies: `cd server && npm install`
2. Start server: `npm run dev`
3. Access: `http://localhost:3000`

## Usage
- Click "Start New Meeting" to create a room
- Share the meeting ID with others
- Join with meeting ID
- Allow camera/microphone permissions

## API Endpoints
- `GET /api/health` - Health check
- `POST /api/create-room` - Create meeting
- `GET /api/room/:id` - Check room exists