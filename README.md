# Skill Swap - Peer-to-Peer Skill Exchange Platform

A MERN stack application for matching users based on skills they offer and want to learn, with an integrated classroom workspace.

## Features

- **Offer & Want Profiles**: Users list skills they master and want to learn
- **Intelligent Matching**: Automated algorithm matches users for skill exchange
- **In-Platform Classroom**: Live video/audio, collaborative whiteboard, and chat
- **Trust Score System**: Mutual confirmation and rating system

## Tech Stack

- **Frontend**: React, Vite, Socket.io-client
- **Backend**: Node.js, Express, Socket.io
- **Database**: MongoDB, Mongoose
- **Authentication**: JWT

## Setup Instructions

### Backend Setup

1. Navigate to backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env` file from `.env.example`:
```bash
cp .env.example .env
```

4. Update `.env` with your MongoDB connection string and JWT secret

5. Start the server:
```bash
npm run dev
```

### Frontend Setup

1. Navigate to frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

## Project Structure

```
project-x/
├── backend/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   ├── controllers/
│   ├── utils/
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── context/
│   │   ├── utils/
│   │   └── App.jsx
│   └── index.html
└── README.md
```

