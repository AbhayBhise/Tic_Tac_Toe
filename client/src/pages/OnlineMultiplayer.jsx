import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useSocket } from '../contexts/SocketContext';
import GameBoard from '../components/GameBoard';
import { ThemeLoader } from '../components/ThemeLoader';
import '../styles/OnlineMultiplayer.css';

const SOLO_FALLBACK_COPY = {
    star_wars: {
        title: 'The Galaxy Is Quiet, Padawan',
        body: 'No live rivals detected in this sector yet. Train against the Droid AI in Solo Mode while our hyperdrive keeps scanning worldwide?',
        cta: 'Train in Solo Mode →'
    },
    stranger_things: {
        title: 'No Signal From Hawkins Yet',
        body: 'No players are online right now. Battle the AI in Solo Mode while we keep scanning the Upside Down in the background?',
        cta: 'Play Solo Mode →'
    },
    harry_potter: {
        title: 'The Marauder’s Map Is Empty',
        body: 'No wizards are available to duel right now. Practice in Solo Mode while we watch for an opponent worldwide?',
        cta: 'Practice in Solo Mode →'
    },
    default: {
        title: 'No Online Players Available Right Now',
        body: 'Play Solo Mode against the AI while we keep searching worldwide for a live opponent in the background!',
        cta: 'Play Solo Mode →'
    }
};

const OnlineMultiplayer = () => {
    const { user } = useAuth();
    const { activeThemeId, playMoveSound } = useTheme();
    const {
        socket,
        isConnected,
        startBackgroundSearch,
        stopBackgroundSearch,
        pendingMatch,
        consumePendingMatch
    } = useSocket();
    const navigate = useNavigate();

    const [gameMode, setGameMode] = useState('selection'); // selection, matchmaking, private-create, private-join, playing, finished
    const [matchmakingStatus, setMatchmakingStatus] = useState('idle'); // idle, searching, found
    const [showSoloFallback, setShowSoloFallback] = useState(false);
    const [roomCode, setRoomCode] = useState('');
    const [inputRoomCode, setInputRoomCode] = useState('');
    const [matchData, setMatchData] = useState(null);
    const [board, setBoard] = useState(Array(9).fill(null));
    const [currentTurn, setCurrentTurn] = useState('X');
    const [mySymbol, setMySymbol] = useState(null);
    const [opponentName, setOpponentName] = useState('');
    const [gameResult, setGameResult] = useState(null);
    const [winningLine, setWinningLine] = useState([]);
    const [opponentLeft, setOpponentLeft] = useState(false);
    const [error, setError] = useState('');
    const [countdown, setCountdown] = useState(null); // null, 3, 2, 1, 'GO!'
    const confirmedStateRef = useRef({ board: Array(9).fill(null), turn: 'X', seq: 0 });
    const countdownTimersRef = useRef([]);

    const clearCountdownTimers = () => {
        countdownTimersRef.current.forEach(clearTimeout);
        countdownTimersRef.current = [];
    };

    // Visual-only countdown; server's authoritative `game:start` transitions both players simultaneously
    const startVisualCountdown = (countdownMs = 3000) => {
        clearCountdownTimers();
        const step = Math.floor(countdownMs / 3);
        setCountdown(3);
        countdownTimersRef.current.push(
            setTimeout(() => setCountdown(2), step),
            setTimeout(() => setCountdown(1), step * 2),
            setTimeout(() => setCountdown('GO!'), Math.max(countdownMs - 250, step * 2 + 200))
        );
    };

    const gameModeRef = useRef('selection');
    useEffect(() => {
        gameModeRef.current = gameMode;
    }, [gameMode]);

    // Leave any active/finished room cleanly if user navigates away
    useEffect(() => {
        return () => {
            clearCountdownTimers();
            if (socket && (gameModeRef.current === 'playing' || gameModeRef.current === 'finished' || gameModeRef.current === 'private-create')) {
                socket.emit('room:leave');
            }
        };
    }, [socket]);

    // If a background match was found while in Solo mode, launch it immediately
    useEffect(() => {
        if (pendingMatch && gameMode === 'selection') {
            const match = consumePendingMatch();
            if (match) {
                setOpponentLeft(false);
                setMatchmakingStatus('found');
                setMatchData(match);
                setMySymbol(match.yourSymbol);
                setOpponentName(match.opponentName);
                setBoard(Array(9).fill(null));
                setCurrentTurn('X');
                confirmedStateRef.current = { board: Array(9).fill(null), turn: 'X', seq: 0 };
                setGameResult(null);
                setWinningLine([]);
                setError('');
                startVisualCountdown(match.countdownMs || 3000);
            }
        }
    }, [pendingMatch, gameMode, consumePendingMatch]);

    // Show theme-specific Solo fallback prompt after 8s of searching with no match
    useEffect(() => {
        if (gameMode !== 'matchmaking' || matchmakingStatus !== 'searching') {
            setShowSoloFallback(false);
            return;
        }
        const timer = setTimeout(() => {
            setShowSoloFallback(true);
        }, 8000);
        return () => clearTimeout(timer);
    }, [gameMode, matchmakingStatus]);

    // Socket event listeners
    useEffect(() => {
        if (!socket) return;

        const onSearching = () => {
            setMatchmakingStatus('searching');
            setError('');
        };

        const onFound = (data) => {
            setShowSoloFallback(false);
            setOpponentLeft(false);
            setMatchmakingStatus('found');
            setMatchData(data);
            setMySymbol(data.yourSymbol);
            setOpponentName(data.opponentName);
            setBoard(Array(9).fill(null));
            setCurrentTurn('X');
            confirmedStateRef.current = { board: Array(9).fill(null), turn: 'X', seq: 0 };
            setGameResult(null);
            setWinningLine([]);
            setError('');
            startVisualCountdown(data.countdownMs || 3000);
        };

        const onLeft = () => {
            setMatchmakingStatus('idle');
            setShowSoloFallback(false);
        };

        const onRoomCreated = (data) => {
            setRoomCode(data.roomCode);
            setMatchData(data);
            setMySymbol(data.yourSymbol);
            setGameMode('private-create');
        };

        const onOpponentJoined = (data) => {
            setOpponentLeft(false);
            setOpponentName(data.opponentName);
            setMatchmakingStatus('found');
            confirmedStateRef.current = { board: Array(9).fill(null), turn: 'X', seq: 0 };
            startVisualCountdown(data.countdownMs || 3000);
        };

        const onRoomJoined = (data) => {
            setOpponentLeft(false);
            setMatchData(data);
            setMySymbol(data.yourSymbol);
            setOpponentName(data.opponentName);
            setRoomCode(data.roomCode);
            setMatchmakingStatus('found');
            confirmedStateRef.current = { board: Array(9).fill(null), turn: 'X', seq: 0 };
            startVisualCountdown(data.countdownMs || 3000);
        };

        const onRoomError = (data) => {
            setError(data.message);
            setTimeout(() => setError(''), 3000);
        };

        socket.on('matchmaking:searching', onSearching);
        socket.on('matchmaking:found', onFound);
        socket.on('matchmaking:left', onLeft);
        socket.on('room:created', onRoomCreated);
        socket.on('room:opponent-joined', onOpponentJoined);
        socket.on('room:joined', onRoomJoined);
        socket.on('room:error', onRoomError);

        // Game events (server-authoritative sync)
        socket.on('game:start', (data) => {
            clearCountdownTimers();
            setCountdown(null);
            setMatchmakingStatus('idle');
            setGameMode('playing');
            const initialBoard = data.board || Array(9).fill(null);
            const initialTurn = data.currentTurn || 'X';
            confirmedStateRef.current = { board: initialBoard, turn: initialTurn, seq: data.seq || 0 };
            setBoard([...initialBoard]);
            setCurrentTurn(initialTurn);
        });

        socket.on('game:move-made', (data) => {
            if (typeof data.seq === 'number' && data.seq <= confirmedStateRef.current.seq) {
                return;
            }
            const nextBoard = [...data.board];
            confirmedStateRef.current = {
                board: nextBoard,
                turn: data.nextTurn,
                seq: data.seq ?? confirmedStateRef.current.seq + 1
            };
            setBoard(nextBoard);
            setCurrentTurn(data.nextTurn);
            if (data.symbol !== mySymbol) {
                playMoveSound();
            }
        });

        socket.on('game:ended', (data) => {
            const finalBoard = [...data.board];
            confirmedStateRef.current = {
                board: finalBoard,
                turn: null,
                seq: data.seq ?? confirmedStateRef.current.seq + 1
            };
            setBoard(finalBoard);
            setGameMode('finished');
            setGameResult(data.winner === 'tie' ? "It's a Tie!" : `${data.winner} Wins!`);
            setWinningLine(data.winningLine || []);
        });

        socket.on('game:error', (data) => {
            // Roll back optimistic move to last server-confirmed state
            setBoard([...confirmedStateRef.current.board]);
            setCurrentTurn(confirmedStateRef.current.turn);
            setError(data.message);
            setTimeout(() => setError(''), 3000);
        });

        socket.on('player:left', () => {
            setOpponentLeft(true);
            if (gameModeRef.current !== 'finished') {
                setError('Opponent left the game');
                setGameMode('finished');
                setGameResult('Opponent Left the Match');
            }
        });

        return () => {
            socket.off('matchmaking:searching', onSearching);
            socket.off('matchmaking:found', onFound);
            socket.off('matchmaking:left', onLeft);
            socket.off('room:created', onRoomCreated);
            socket.off('room:opponent-joined', onOpponentJoined);
            socket.off('room:joined', onRoomJoined);
            socket.off('room:error', onRoomError);
            socket.off('game:start');
            socket.off('game:move-made');
            socket.off('game:ended');
            socket.off('game:error');
            socket.off('player:left');
        };
    }, [socket]);

    const handleJoinMatchmaking = () => {
        if (!socket || !isConnected || !user) {
            setError('Connecting to game server... please try again in a moment.');
            return;
        }
        socket.emit('matchmaking:join', {
            userId: user._id,
            username: user.username
        });
        setGameMode('matchmaking');
        setMatchmakingStatus('searching');
    };

    const handleLeaveMatchmaking = () => {
        stopBackgroundSearch();
        setShowSoloFallback(false);
        setGameMode('selection');
        setMatchmakingStatus('idle');
    };

    const handleSwitchToSoloInBg = () => {
        startBackgroundSearch();
        navigate('/single-player');
    };

    const handleCreatePrivateRoom = () => {
        if (!socket || !isConnected || !user) {
            setError('Connecting to game server... please try again in a moment.');
            return;
        }
        socket.emit('room:create', {
            userId: user._id,
            username: user.username
        });
    };

    const handleJoinPrivateRoom = () => {
        if (!socket || !isConnected || !user || !inputRoomCode) {
            if (!isConnected) setError('Connecting to game server... please try again in a moment.');
            return;
        }
        socket.emit('room:join', {
            userId: user._id,
            username: user.username,
            roomCode: inputRoomCode.toUpperCase()
        });
    };

    const handleCellClick = (index) => {
        if (gameMode !== 'playing' || currentTurn !== mySymbol || board[index] !== null) {
            return;
        }

        // Optimistically update the board locally for instant feedback
        const newBoard = [...board];
        newBoard[index] = mySymbol;
        setBoard(newBoard);

        // Update turn locally immediately
        const nextTurn = mySymbol === 'X' ? 'O' : 'X';
        setCurrentTurn(nextTurn);

        // Emit move to server
        socket.emit('game:move', { position: index });

        // Safety timeout: if server doesn't respond in 5s, revert or fetch state
        // (In a more complex app, we'd have a pendingMoves queue)
    };

    const handlePlayAgain = () => {
        if (socket) {
            socket.emit('room:leave');
        }
        setOpponentLeft(false);
        setGameMode('selection');
        setBoard(Array(9).fill(null));
        setMatchData(null);
        setMySymbol(null);
        setOpponentName('');
        setGameResult(null);
        setWinningLine([]);
        setRoomCode('');
    };

    const handleFindNewMatch = () => {
        if (socket) {
            socket.emit('room:leave');
        }
        setOpponentLeft(false);
        setBoard(Array(9).fill(null));
        setMatchData(null);
        setMySymbol(null);
        setOpponentName('');
        setGameResult(null);
        setWinningLine([]);
        setRoomCode('');
        handleJoinMatchmaking();
    };

    const handleBackToHome = () => {
        if (socket && (gameMode === 'playing' || gameMode === 'finished' || gameMode === 'private-create')) {
            socket.emit('room:leave');
        }
        navigate('/home');
    };

    const copyRoomCode = () => {
        navigator.clipboard.writeText(roomCode);
        alert('Room code copied to clipboard!');
    };

    return (
        <div className="online-multiplayer-container">
            <div className="game-header">
                <button onClick={handleBackToHome} className="btn-back">
                    ← Back to Home
                </button>
                <h1>Online Multiplayer</h1>
            </div>

            {error && (
                <div className="error-banner">
                    {error}
                </div>
            )}

            {/* Mode Selection */}
            {gameMode === 'selection' && (
                <div className="mode-selection">
                    <div className="mode-card">
                        <div className="mode-icon">🎲</div>
                        <h2>Random Match</h2>
                        <p>Get matched with a random opponent</p>
                        <button onClick={handleJoinMatchmaking} className="btn-mode">
                            Find Match
                        </button>
                    </div>

                    <div className="mode-card">
                        <div className="mode-icon">👥</div>
                        <h2>Play with Friend</h2>
                        <p>Create a private room and invite your friend</p>
                        <button onClick={handleCreatePrivateRoom} className="btn-mode">
                            Create Room
                        </button>
                        <div className="divider">OR</div>
                        <div className="join-room">
                            <input
                                type="text"
                                value={inputRoomCode}
                                onChange={(e) => setInputRoomCode(e.target.value.toUpperCase())}
                                placeholder="Enter room code"
                                className="room-code-input"
                                maxLength={6}
                            />
                            <button onClick={handleJoinPrivateRoom} className="btn-join" disabled={!inputRoomCode}>
                                Join Room
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Matchmaking */}
            {gameMode === 'matchmaking' && matchmakingStatus === 'searching' && (
                <div className="matchmaking-panel">
                    <div className="matchmaking-content">
                        <ThemeLoader />
                        <h2>Finding an opponent...</h2>
                        <p>Searching worldwide for a live player</p>

                        {showSoloFallback && (
                            <div className="solo-fallback-card">
                                <h3>{(SOLO_FALLBACK_COPY[activeThemeId] || SOLO_FALLBACK_COPY.default).title}</h3>
                                <p>{(SOLO_FALLBACK_COPY[activeThemeId] || SOLO_FALLBACK_COPY.default).body}</p>
                                <div className="solo-fallback-actions">
                                    <button onClick={handleSwitchToSoloInBg} className="btn-arena-primary">
                                        {(SOLO_FALLBACK_COPY[activeThemeId] || SOLO_FALLBACK_COPY.default).cta}
                                    </button>
                                    <button onClick={() => setShowSoloFallback(false)} className="btn-logout-subtle">
                                        Keep Waiting
                                    </button>
                                </div>
                            </div>
                        )}

                        <button onClick={handleLeaveMatchmaking} className="btn-cancel">
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            {/* Match Found Animation */}
            {matchmakingStatus === 'found' && opponentName && countdown === null && gameMode !== 'playing' && (
                <div className="match-found-panel">
                    <div className="match-found-content">
                        <div className="celebration-icon">🎉</div>
                        <h1 className="match-found-title">Match Found!</h1>
                        <p className="opponent-intro">You'll be playing against <strong>{opponentName}</strong></p>
                        <div className="loading-dots">
                            <span></span>
                            <span></span>
                            <span></span>
                        </div>
                    </div>
                </div>
            )}

            {/* Countdown Overlay */}
            {countdown !== null && (
                <div className="countdown-overlay">
                    <div className={`countdown-number ${countdown === 'GO!' ? 'go' : ''}`}>
                        {countdown}
                    </div>
                </div>
            )}

            {/* Private Room Created */}
            {gameMode === 'private-create' && !opponentName && (
                <div className="private-room-panel">
                    <div className="room-waiting-content">
                        <h2>Room Created!</h2>
                        <p>Share this code with your friend:</p>
                        <div className="room-code-display">
                            <span className="code">{roomCode}</span>
                            <button onClick={copyRoomCode} className="btn-copy">
                                📋 Copy
                            </button>
                        </div>
                        <div className="waiting-animation">
                            <div className="dot"></div>
                            <div className="dot"></div>
                            <div className="dot"></div>
                        </div>
                        <p className="waiting-text">Waiting for opponent to join...</p>
                        <button onClick={() => setGameMode('selection')} className="btn-cancel">
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            {/* Playing */}
            {(gameMode === 'playing' || gameMode === 'finished') && (
                <div className="game-panel">
                    <div className="game-info-online">
                        <div className="player-info">
                            <div className="player-label">You</div>
                            <div className={`player-display ${currentTurn === mySymbol && gameMode === 'playing' ? 'active' : ''}`}>
                                <span className="symbol">{mySymbol}</span>
                                <span className="name">{user.username}</span>
                            </div>
                        </div>
                        <div className="vs-divider">VS</div>
                        <div className="player-info">
                            <div className="player-label">Opponent</div>
                            <div className={`player-display ${currentTurn !== mySymbol && gameMode === 'playing' ? 'active' : ''}`}>
                                <span className="symbol">{mySymbol === 'X' ? 'O' : 'X'}</span>
                                <span className="name">{opponentName}</span>
                            </div>
                        </div>
                    </div>

                    <GameBoard
                        board={board}
                        onCellClick={handleCellClick}
                        winningLine={winningLine}
                        disabled={gameMode === 'finished' || currentTurn !== mySymbol}
                        currentPlayer={gameMode === 'playing' ? currentTurn : null}
                    />

                    {gameMode === 'playing' && currentTurn !== mySymbol && (
                        <div className="waiting-turn">
                            <div className="spinner-small"></div>
                            <span>Waiting for opponent...</span>
                        </div>
                    )}

                    {gameResult && (
                        <div className="game-result">
                            <h2>{gameResult}</h2>
                            {opponentLeft && (
                                <div className="opponent-left-banner" role="status">
                                    👋 <strong>{opponentName || 'Your opponent'}</strong> left the match. What&apos;s next?
                                </div>
                            )}
                            <div className="post-match-actions">
                                {opponentLeft ? (
                                    <>
                                        <button onClick={handleFindNewMatch} className="btn-play-again">
                                            Find New Rival
                                        </button>
                                        <button onClick={() => navigate('/single-player')} className="btn-home">
                                            Play Solo vs AI
                                        </button>
                                        <button onClick={() => navigate('/local-multiplayer')} className="btn-home">
                                            Pass &amp; Play
                                        </button>
                                    </>
                                ) : (
                                    <button onClick={handlePlayAgain} className="btn-play-again">
                                        New Game
                                    </button>
                                )}
                                <button onClick={handleBackToHome} className="btn-home">
                                    Home
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default OnlineMultiplayer;
