const User = require('../models/User');
const Match = require('../models/Match');
const { getAIMove } = require('../services/aiService');
const { getBoardState, getGameResult } = require('../services/gameLogic');

// @desc    Start single player game
// @route   POST /api/game/single/start
// @access  Private
const startGame = async (req, res) => {
    try {
        const { difficulty, playerSymbol } = req.body;

        const aiSymbol = playerSymbol === 'X' ? 'O' : 'X';

        // Create new match
        const match = await Match.create({
            players: [
                {
                    userId: req.user._id,
                    username: req.user.username,
                    symbol: playerSymbol,
                    isAI: false
                },
                {
                    username: `AI (${difficulty})`,
                    symbol: aiSymbol,
                    isAI: true,
                    aiDifficulty: difficulty
                }
            ],
            mode: 'single',
            status: 'active',
            startedAt: Date.now()
        });

        res.status(201).json({
            success: true,
            data: {
                matchId: match._id,
                playerSymbol,
                aiSymbol,
                difficulty,
                firstMove: playerSymbol === 'X' ? 'player' : 'ai'
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// @desc    Make a move (player or AI)
// @route   POST /api/game/single/move
// @access  Private
const makeMove = async (req, res) => {
    try {
        const { matchId, position, aiPosition, aiFirstPosition } = req.body;

        const match = await Match.findById(matchId);

        if (!match) {
            return res.status(404).json({
                success: false,
                message: 'Match not found'
            });
        }

        if (match.status !== 'active') {
            return res.status(400).json({
                success: false,
                message: 'Match is not active'
            });
        }

        // Determine current player symbol
        const playerSymbol = match.players[0].symbol;
        const aiSymbol = match.players[1].symbol;

        // If AI went first (human chose 'O') and this is the opening exchange, record AI's opening 'X' move first
        if (
            match.moves.length === 0 &&
            playerSymbol === 'O' &&
            Number.isInteger(aiFirstPosition) &&
            aiFirstPosition >= 0 &&
            aiFirstPosition <= 8 &&
            aiFirstPosition !== position
        ) {
            match.moves.push({
                position: aiFirstPosition,
                symbol: aiSymbol
            });
        }

        const currentSymbol = match.moves.length % 2 === 0 ? 'X' : 'O';

        // Add player move
        match.moves.push({
            position,
            symbol: currentSymbol
        });

        // Check game status after player move
        const board = getBoardState(match.moves);
        let gameResult = getGameResult(board);

        if (gameResult.status === 'completed') {
            match.status = 'completed';
            match.result.winner = gameResult.winner;
            match.result.winningLine = gameResult.winningLine;
            match.completedAt = Date.now();

            await Promise.all([
                match.save(),
                updateUserStats(req.user._id, gameResult.winner, playerSymbol)
            ]);

            return res.status(200).json({
                success: true,
                data: {
                    match,
                    gameOver: true,
                    winner: gameResult.winner,
                    winningLine: gameResult.winningLine
                }
            });
        }

        // Use client-computed AI move if valid and cell is empty, otherwise compute server-side
        const isValidClientAIMove =
            Number.isInteger(aiPosition) &&
            aiPosition >= 0 &&
            aiPosition <= 8 &&
            board[aiPosition] === null;

        const aiMove = isValidClientAIMove
            ? aiPosition
            : getAIMove(match.moves, aiSymbol, match.players[1].aiDifficulty);

        match.moves.push({
            position: aiMove,
            symbol: aiSymbol
        });

        // Check game status after AI move
        const newBoard = getBoardState(match.moves);
        gameResult = getGameResult(newBoard);

        if (gameResult.status === 'completed') {
            match.status = 'completed';
            match.result.winner = gameResult.winner;
            match.result.winningLine = gameResult.winningLine;
            match.completedAt = Date.now();

            await Promise.all([
                match.save(),
                updateUserStats(req.user._id, gameResult.winner, playerSymbol)
            ]);

            return res.status(200).json({
                success: true,
                data: {
                    aiMove,
                    match,
                    gameOver: true,
                    winner: gameResult.winner,
                    winningLine: gameResult.winningLine
                }
            });
        }

        await match.save();

        res.status(200).json({
            success: true,
            data: {
                aiMove,
                match,
                gameOver: false
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Atomic stats update (single DB operation, no read-modify-write race)
const updateUserStats = async (userId, winner, playerSymbol) => {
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
};

module.exports = {
    startGame,
    makeMove
};
