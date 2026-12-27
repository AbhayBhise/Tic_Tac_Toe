const jwt = require('jsonwebtoken');
const Match = require('../models/Match');
const User = require('../models/User');
const { getGameResult } = require('./gameLogic');

const COUNTDOWN_MS = 3000;

class SocketManager {
    constructor(io) {
        this.io = io;
        this.matchmakingQueue = []; // Players waiting for random match
        this.activeRooms = new Map(); // roomCode -> room data
    }

    initialize() {
        // Authenticate socket handshake using JWT (prevents userId spoofing)
        this.io.use(async (socket, next) => {
            try {
                const token = socket.handshake.auth?.token;
                if (!token) {
                    return next(new Error('Authentication required'));
                }
                const decoded = jwt.verify(token, process.env.JWT_SECRET);
                const user = await User.findById(decoded.id).select('_id username').lean();
                if (!user) {
                    return next(new Error('User not found'));
                }
                socket.user = {
                    userId: user._id.toString(),
                    username: user.username
                };
                next();
            } catch {
                next(new Error('Invalid authentication token'));
            }
        });

        this.io.on('connection', (socket) => {
            console.log(`User connected: ${socket.user.username} (${socket.id})`);

            // Join matchmaking queue
            socket.on('matchmaking:join', (data) => this.handleMatchmakingJoin(socket, data));

            // Leave matchmaking queue
            socket.on('matchmaking:leave', () => this.handleMatchmakingLeave(socket));

            // Create private room
            socket.on('room:create', (data) => this.handleRoomCreate(socket, data));

            // Join private room
            socket.on('room:join', (data) => this.handleRoomJoin(socket, data));

            // Make a move
            socket.on('game:move', (data) => this.handleGameMove(socket, data));

            // Leave room
            socket.on('room:leave', () => this.handleRoomLeave(socket));

            // Rematch flow
            socket.on('rematch:request', () => this.handleRematchRequest(socket));
            socket.on('rematch:decline', () => this.handleRematchDecline(socket));

            // Disconnect
            socket.on('disconnect', () => this.handleDisconnect(socket));
        });
    }

    handleMatchmakingJoin(socket) {
        const { userId, username } = socket.user;

        // Check if already in queue
        if (this.matchmakingQueue.find(p => p.userId === userId)) {
            socket.emit('matchmaking:searching');
            return;
        }

        // Add to queue
        this.matchmakingQueue.push({
            userId,
            username,
            socketId: socket.id
        });

        socket.emit('matchmaking:searching');

        // Try to find a match
        if (this.matchmakingQueue.length >= 2) {
            const player1 = this.matchmakingQueue.shift();
            const player2 = this.matchmakingQueue.shift();

            this.createMatch(player1, player2);
        }
    }

    handleMatchmakingLeave(socket) {
        this.matchmakingQueue = this.matchmakingQueue.filter(
            p => p.socketId !== socket.id
        );
        socket.emit('matchmaking:left');
    }

    async createMatch(player1, player2) {
        try {
            // Randomly assign symbols
            const player1Symbol = Math.random() < 0.5 ? 'X' : 'O';
            const player2Symbol = player1Symbol === 'X' ? 'O' : 'X';

            // Create match in database
            const match = await Match.create({
                players: [
                    {
                        userId: player1.userId,
                        username: player1.username,
                        symbol: player1Symbol,
                        isAI: false
                    },
                    {
                        userId: player2.userId,
                        username: player2.username,
                        symbol: player2Symbol,
                        isAI: false
                    }
                ],
                mode: 'online',
                status: 'active',
                startedAt: Date.now()
            });

            const roomCode = match._id.toString();

            // X always goes first on both client and server; seq tracks authoritative state
            this.activeRooms.set(roomCode, {
                matchId: match._id,
                roomCode,
                status: 'playing',
                players: {
                    [player1.userId]: { ...player1, symbol: player1Symbol },
                    [player2.userId]: { ...player2, symbol: player2Symbol }
                },
                currentTurn: 'X',
                board: Array(9).fill(null),
                seq: 0,
                rematchVotes: new Set(),
                cleanupTimer: null,
                series: {
                    totalMatches: 0,
                    ties: 0,
                    wins: {
                        [player1.userId]: 0,
                        [player2.userId]: 0
                    }
                }
            });

            // Join both players to room
            const socket1 = this.io.sockets.sockets.get(player1.socketId);
            const socket2 = this.io.sockets.sockets.get(player2.socketId);

            if (socket1) {
                socket1.join(roomCode);
                socket1.matchData = { roomCode, userId: player1.userId, symbol: player1Symbol };
                socket1.emit('matchmaking:found', {
                    matchId: match._id,
                    roomCode,
                    yourSymbol: player1Symbol,
                    opponentName: player2.username,
                    firstMove: player1Symbol === 'X',
                    countdownMs: COUNTDOWN_MS
                });
            }

            if (socket2) {
                socket2.join(roomCode);
                socket2.matchData = { roomCode, userId: player2.userId, symbol: player2Symbol };
                socket2.emit('matchmaking:found', {
                    matchId: match._id,
                    roomCode,
                    yourSymbol: player2Symbol,
                    opponentName: player1.username,
                    firstMove: player2Symbol === 'X',
                    countdownMs: COUNTDOWN_MS
                });
            }

            // Server-authoritative game:start guarantees both clients unlock at the exact same instant
            setTimeout(() => {
                if (this.activeRooms.has(roomCode)) {
                    this.io.to(roomCode).emit('game:start', {
                        currentTurn: 'X',
                        board: Array(9).fill(null),
                        seq: 0
                    });
                }
            }, COUNTDOWN_MS);

            console.log(`Match created: ${roomCode}`);
        } catch (error) {
            console.error('Error creating match:', error);
        }
    }

    async handleRoomCreate(socket) {
        try {
            const { userId, username } = socket.user;

            // Generate 6-character room code
            const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();

            // Create match in database (waiting state)
            const match = await Match.create({
                players: [
                    {
                        userId,
                        username,
                        symbol: 'X',
                        isAI: false
                    }
                ],
                mode: 'online',
                status: 'waiting',
                roomCode,
                startedAt: Date.now()
            });

            // Store room data
            this.activeRooms.set(roomCode, {
                matchId: match._id,
                roomCode,
                status: 'waiting',
                creator: { userId, username, socketId: socket.id },
                players: {
                    [userId]: { userId, username, socketId: socket.id, symbol: 'X' }
                },
                currentTurn: 'X',
                board: Array(9).fill(null),
                seq: 0,
                rematchVotes: new Set(),
                cleanupTimer: null,
                series: {
                    totalMatches: 0,
                    ties: 0,
                    wins: { [userId]: 0 }
                }
            });

            socket.join(roomCode);
            socket.matchData = { roomCode, userId, symbol: 'X' };

            socket.emit('room:created', {
                roomCode,
                matchId: match._id,
                yourSymbol: 'X'
            });

            console.log(`Private room created: ${roomCode}`);
        } catch (error) {
            console.error('Error creating room:', error);
            socket.emit('room:error', { message: 'Failed to create room' });
        }
    }

    async handleRoomJoin(socket, data) {
        try {
            const { userId, username } = socket.user;
            const roomCode = (data?.roomCode || '').trim().toUpperCase();

            const room = this.activeRooms.get(roomCode);

            if (!room) {
                socket.emit('room:error', { message: 'Room not found' });
                return;
            }

            if (room.players[userId]) {
                socket.emit('room:error', { message: 'You are already in this room' });
                return;
            }

            if (Object.keys(room.players).length >= 2) {
                socket.emit('room:error', { message: 'Room is full' });
                return;
            }

            // Add second player
            room.players[userId] = { userId, username, socketId: socket.id, symbol: 'O' };
            room.status = 'playing';
            room.series.wins[userId] = 0;

            // Update match in database
            await Match.findByIdAndUpdate(room.matchId, {
                $push: {
                    players: {
                        userId,
                        username,
                        symbol: 'O',
                        isAI: false
                    }
                },
                status: 'active'
            });

            socket.join(roomCode);
            socket.matchData = { roomCode, userId, symbol: 'O' };

            // Notify both players; server emits game:start after COUNTDOWN_MS
            socket.emit('room:joined', {
                matchId: room.matchId,
                roomCode,
                yourSymbol: 'O',
                opponentName: room.creator.username,
                firstMove: false,
                countdownMs: COUNTDOWN_MS
            });

            const creatorSocket = this.io.sockets.sockets.get(room.creator.socketId);
            if (creatorSocket) {
                creatorSocket.emit('room:opponent-joined', {
                    opponentName: username,
                    countdownMs: COUNTDOWN_MS
                });
            }

            setTimeout(() => {
                if (this.activeRooms.has(roomCode)) {
                    this.io.to(roomCode).emit('game:start', {
                        currentTurn: 'X',
                        board: Array(9).fill(null),
                        seq: 0
                    });
                }
            }, COUNTDOWN_MS);

            console.log(`Player joined room: ${roomCode}`);
        } catch (error) {
            console.error('Error joining room:', error);
            socket.emit('room:error', { message: 'Failed to join room' });
        }
    }

    async handleGameMove(socket, data) {
        try {
            const { position } = data;
            const { roomCode, userId, symbol } = socket.matchData || {};

            if (!roomCode) {
                socket.emit('game:error', { message: 'Not in a game' });
                return;
            }

            const room = this.activeRooms.get(roomCode);
            if (!room) {
                socket.emit('game:error', { message: 'Room not found' });
                return;
            }

            // Validate turn
            if (room.currentTurn !== symbol) {
                socket.emit('game:error', { message: 'Not your turn' });
                return;
            }

            // Validate move
            if (position < 0 || position > 8 || room.board[position] !== null) {
                socket.emit('game:error', { message: 'Invalid move' });
                return;
            }

            // Validate game is active
            if (room.status !== 'playing') {
                return;
            }

            // Update in-memory room state with monotonic seq and broadcast immediately
            room.board[position] = symbol;
            room.seq += 1;
            const gameResult = getGameResult(room.board);

            if (gameResult.status === 'completed') {
                room.status = 'finished';
                room.rematchVotes.clear();

                // Update series scoreboard
                const roomPlayers = Object.values(room.players);
                room.series.totalMatches += 1;
                if (gameResult.winner === 'tie') {
                    room.series.ties += 1;
                } else {
                    const winnerPlayer = roomPlayers.find((p) => p.symbol === gameResult.winner);
                    if (winnerPlayer) {
                        room.series.wins[winnerPlayer.userId] = (room.series.wins[winnerPlayer.userId] || 0) + 1;
                    }
                }

                this.io.to(roomCode).emit('game:ended', {
                    seq: room.seq,
                    board: room.board,
                    winner: gameResult.winner,
                    winningLine: gameResult.winningLine,
                    position,
                    series: room.series
                });

                const matchId = room.matchId;

                // Keep room alive for 2 minutes to allow Rematch; auto-clean if idle
                if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
                room.cleanupTimer = setTimeout(() => {
                    this.activeRooms.delete(roomCode);
                }, 120000);

                await Match.updateOne(
                    { _id: matchId },
                    {
                        $push: { moves: { position, symbol } },
                        $set: {
                            status: 'completed',
                            'result.winner': gameResult.winner,
                            'result.winningLine': gameResult.winningLine,
                            completedAt: Date.now()
                        }
                    }
                );

                await Promise.all(
                    roomPlayers
                        .filter((p) => p.userId)
                        .map((p) => this.updateUserStats(p.userId, gameResult.winner, p.symbol))
                );
            } else {
                room.currentTurn = symbol === 'X' ? 'O' : 'X';

                this.io.to(roomCode).emit('game:move-made', {
                    seq: room.seq,
                    position,
                    symbol,
                    board: room.board,
                    nextTurn: room.currentTurn
                });

                await Match.updateOne(
                    { _id: room.matchId },
                    { $push: { moves: { position, symbol } } }
                );
            }
        } catch (error) {
            console.error('Error handling move:', error);
            socket.emit('game:error', { message: 'Failed to process move' });
        }
    }

    async handleRematchRequest(socket) {
        try {
            const { roomCode, userId } = socket.matchData || {};
            if (!roomCode) return;

            const room = this.activeRooms.get(roomCode);
            if (!room || room.status !== 'finished') return;

            room.rematchVotes.add(userId);

            if (room.rematchVotes.size === 1) {
                socket.emit('rematch:waiting');
                socket.to(roomCode).emit('rematch:requested', {
                    fromUsername: socket.user.username
                });
                return;
            }

            // Mutual acceptance: start next round with swapped X/O symbols
            if (room.cleanupTimer) {
                clearTimeout(room.cleanupTimer);
                room.cleanupTimer = null;
            }
            room.rematchVotes.clear();

            const playersList = Object.values(room.players);
            playersList.forEach((p) => {
                p.symbol = p.symbol === 'X' ? 'O' : 'X';
                const playerSocket = this.io.sockets.sockets.get(p.socketId);
                if (playerSocket?.matchData) {
                    playerSocket.matchData.symbol = p.symbol;
                }
            });

            const newMatch = await Match.create({
                players: playersList.map((p) => ({
                    userId: p.userId,
                    username: p.username,
                    symbol: p.symbol,
                    isAI: false
                })),
                mode: 'online',
                status: 'active',
                roomCode,
                startedAt: Date.now()
            });

            room.matchId = newMatch._id;
            room.board = Array(9).fill(null);
            room.currentTurn = 'X';
            room.seq = 0;
            room.status = 'playing';

            playersList.forEach((p) => {
                const playerSocket = this.io.sockets.sockets.get(p.socketId);
                if (playerSocket) {
                    playerSocket.emit('rematch:started', {
                        matchId: newMatch._id,
                        yourSymbol: p.symbol,
                        currentTurn: 'X',
                        board: room.board,
                        seq: 0,
                        series: room.series
                    });
                }
            });
        } catch (error) {
            console.error('Error handling rematch:', error);
            socket.emit('game:error', { message: 'Failed to start rematch' });
        }
    }

    handleRematchDecline(socket) {
        const { roomCode } = socket.matchData || {};
        if (!roomCode) return;

        const room = this.activeRooms.get(roomCode);
        if (room) {
            room.rematchVotes.clear();
        }
        socket.to(roomCode).emit('rematch:declined', {
            username: socket.user.username
        });
    }

    handleRoomLeave(socket) {
        const { roomCode } = socket.matchData || {};

        if (roomCode) {
            socket.leave(roomCode);

            // Notify other player (works both mid-game and post-match)
            socket.to(roomCode).emit('player:left', {
                username: socket.user?.username || 'Opponent'
            });

            const room = this.activeRooms.get(roomCode);
            if (room?.cleanupTimer) {
                clearTimeout(room.cleanupTimer);
            }
            this.activeRooms.delete(roomCode);

            delete socket.matchData;
        }
    }

    handleDisconnect(socket) {
        console.log(`User disconnected: ${socket.id}`);

        // Remove from matchmaking queue
        this.handleMatchmakingLeave(socket);

        // Handle room disconnect
        this.handleRoomLeave(socket);
    }

    // Atomic stats update (prevents read-modify-write races)
    async updateUserStats(userId, winner, playerSymbol) {
        try {
            if (winner === 'tie') {
                await User.updateOne(
                    { _id: userId },
                    {
                        $inc: { 'stats.gamesPlayed': 1, 'stats.ties': 1 },
                        $set: { 'stats.winStreak': 0 }
                    }
                );
                return;
            }

            if (winner === playerSymbol) {
                const updated = await User.findOneAndUpdate(
                    { _id: userId },
                    {
                        $inc: {
                            'stats.gamesPlayed': 1,
                            'stats.wins': 1,
                            'stats.winStreak': 1,
                            coins: 50
                        }
                    },
                    { new: true }
                ).select('stats.winStreak stats.bestStreak').lean();

                if (updated && updated.stats.winStreak > updated.stats.bestStreak) {
                    await User.updateOne(
                        { _id: userId },
                        { $set: { 'stats.bestStreak': updated.stats.winStreak } }
                    );
                }
                return;
            }

            await User.updateOne(
                { _id: userId },
                {
                    $inc: { 'stats.gamesPlayed': 1, 'stats.losses': 1 },
                    $set: { 'stats.winStreak': 0 }
                }
            );
        } catch (error) {
            console.error('Error updating user stats:', error);
        }
    }
}

module.exports = SocketManager;
