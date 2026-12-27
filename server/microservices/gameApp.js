const express = require('express');
const singlePlayerRoutes = require('../routes/singlePlayer');
const localMultiplayerRoutes = require('../routes/localMultiplayer');
const SocketManager = require('../socket/SocketManager');

/**
 * Game & Matchmaking Microservice router/app.
 * Handles single-player AI, local multiplayer, and real-time Socket.IO rooms.
 */
const createGameRouter = (io) => {
    const router = express.Router();

    router.get('/api/game/health', (req, res) => {
        res.status(200).json({ success: true, service: 'game-matchmaking-service' });
    });

    router.use('/api/game/single', singlePlayerRoutes);
    router.use('/api/game/local', localMultiplayerRoutes);

    if (io) {
        const socketManager = new SocketManager(io);
        socketManager.initialize();
    }

    return router;
};

module.exports = createGameRouter;
