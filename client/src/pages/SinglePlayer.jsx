import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';
import GameBoard from '../components/GameBoard';
import AudioControls from '../components/AudioControls';
import { startSinglePlayerGame, makeSinglePlayerMove } from '../services/gameService';
import { getGameStatus } from '../utils/gameUtils';
import { getInstantAIMove } from '../utils/aiUtils';
import '../styles/SinglePlayer.css';

const SinglePlayer = () => {
    const [aiFirstMove, setAiFirstMove] = useState(null);
    const { error: showError, info: showInfo } = useToast();
    const { activeTheme, playMoveSound } = useTheme();
    const aiTimerRef = useRef(null);

    useEffect(() => {
        return () => {
            if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
        };
    }, []);
    const [gameState, setGameState] = useState('setup'); // setup, playing, finished
    const [difficulty, setDifficulty] = useState('medium');
    const [playerSymbol, setPlayerSymbol] = useState('X');
    const [board, setBoard] = useState(Array(9).fill(null));
    const [matchId, setMatchId] = useState(null);
    const [currentPlayer, setCurrentPlayer] = useState('X');
    const [gameResult, setGameResult] = useState(null);
    const [winningLine, setWinningLine] = useState([]);
    const [isProcessing, setIsProcessing] = useState(false);

    const navigate = useNavigate();

    const handleStartGame = async () => {
        try {
            setIsProcessing(true);
            const response = await startSinglePlayerGame(difficulty, playerSymbol);

            if (response.success) {
                setMatchId(response.data.matchId);
                setBoard(Array(9).fill(null));
                setCurrentPlayer('X');
                setGameState('playing');
                setGameResult(null);
                setWinningLine([]);
                setAiFirstMove(null);

                // If AI goes first (player chose O), AI plays X after a short beat
                if (response.data.firstMove === 'ai') {
                    setIsProcessing(true);
                    aiTimerRef.current = setTimeout(() => {
                        const firstPos = getInstantAIMove(Array(9).fill(null), 'X', difficulty);
                        const openingBoard = Array(9).fill(null);
                        openingBoard[firstPos] = 'X';
                        setAiFirstMove(firstPos);
                        setBoard(openingBoard);
                        setCurrentPlayer('O');
                        setIsProcessing(false);
                        playMoveSound();
                    }, 220);
                }
            }
        } catch (error) {
            console.error('Error starting game:', error);
            if (!error.response) {
                // Offline / server cold-start fallback: allow local Solo play
                setMatchId('local-offline');
                setBoard(Array(9).fill(null));
                setCurrentPlayer('X');
                setGameState('playing');
                setGameResult(null);
                setWinningLine([]);
                showInfo?.('Server unreachable — playing in offline Solo mode.');
            } else {
                showError(error.message || 'Failed to start game. Please try again.');
            }
        } finally {
            setIsProcessing(false);
        }
    };

    const handleCellClick = async (index) => {
        if (isProcessing || gameState !== 'playing' || board[index] !== null) {
            return;
        }

        const aiSymbol = playerSymbol === 'X' ? 'O' : 'X';
        const boardAfterPlayer = [...board];
        boardAfterPlayer[index] = playerSymbol;
        setBoard(boardAfterPlayer);

        const statusAfterPlayer = getGameStatus(boardAfterPlayer);
        if (statusAfterPlayer.isOver) {
            setGameState('finished');
            setGameResult(statusAfterPlayer.result);
            setWinningLine(statusAfterPlayer.winningLine);
            if (matchId && matchId !== 'local-offline') {
                makeSinglePlayerMove(matchId, index).catch((err) => {
                    console.error('Error syncing final player move:', err);
                });
            }
            return;
        }

        // Compute AI move locally in <1ms, then render after a brief 200ms tactile beat
        const aiMove = getInstantAIMove(boardAfterPlayer, aiSymbol, difficulty);
        setIsProcessing(true);
        setCurrentPlayer(aiSymbol);

        const firstAiPos = board.filter(Boolean).length === 1 && playerSymbol === 'O' ? aiFirstMove : null;

        if (matchId && matchId !== 'local-offline') {
            makeSinglePlayerMove(matchId, index, aiMove, firstAiPos).catch((error) => {
                console.error('Error syncing move:', error);
            });
        }

        aiTimerRef.current = setTimeout(() => {
            const boardAfterAI = [...boardAfterPlayer];
            if (aiMove !== null && aiMove !== undefined) {
                boardAfterAI[aiMove] = aiSymbol;
                playMoveSound();
            }

            setBoard(boardAfterAI);
            setIsProcessing(false);

            const statusAfterAI = getGameStatus(boardAfterAI);
            if (statusAfterAI.isOver) {
                setGameState('finished');
                setGameResult(statusAfterAI.result);
                setWinningLine(statusAfterAI.winningLine);
            } else {
                setCurrentPlayer(playerSymbol);
            }
        }, 200);
    };

    const handlePlayAgain = () => {
        setGameState('setup');
        setBoard(Array(9).fill(null));
        setMatchId(null);
        setCurrentPlayer('X');
        setGameResult(null);
        setWinningLine([]);
    };

    const handleBackToHome = () => {
        navigate('/home');
    };

    return (
        <div className="single-player-container">
            <div className="game-header">
                <button onClick={handleBackToHome} className="btn-back">
                    ← Back to Home
                </button>
                <h1>Single Player</h1>
                <AudioControls />
            </div>

            {gameState === 'setup' && (
                <div className="setup-panel">
                    <div className="setup-card">
                        <h2>Game Setup</h2>

                        <div className="setup-group">
                            <label>Choose Difficulty</label>
                            <div className="difficulty-options">
                                {['easy', 'medium', 'hard'].map((level) => (
                                    <button
                                        key={level}
                                        className={`difficulty-btn ${difficulty === level ? 'active' : ''}`}
                                        onClick={() => setDifficulty(level)}
                                    >
                                        {level.charAt(0).toUpperCase() + level.slice(1)}
                                    </button>
                                ))}
                            </div>
                            <p className="difficulty-desc">
                                {difficulty === 'easy' && '🟢 Perfect for beginners'}
                                {difficulty === 'medium' && '🟡 A balanced challenge'}
                                {difficulty === 'hard' && '🔴 Unbeatable AI!'}
                            </p>
                        </div>

                        <div className="setup-group">
                            <label>Choose Your Symbol</label>
                            <div className="symbol-options">
                                <button
                                    className={`symbol-btn ${playerSymbol === 'X' ? 'active' : ''}`}
                                    onClick={() => setPlayerSymbol('X')}
                                >
                                    X
                                </button>
                                <button
                                    className={`symbol-btn ${playerSymbol === 'O' ? 'active' : ''}`}
                                    onClick={() => setPlayerSymbol('O')}
                                >
                                    O
                                </button>
                            </div>
                            <p className="symbol-note">
                                {playerSymbol === 'X' ? 'You go first!' : 'AI goes first!'}
                            </p>
                        </div>

                        <button
                            onClick={handleStartGame}
                            className="btn-start"
                            disabled={isProcessing}
                        >
                            {isProcessing ? 'Starting...' : 'Start Game'}
                        </button>
                    </div>
                </div>
            )}

            {(gameState === 'playing' || gameState === 'finished') && (
                <div className="game-panel">
                    <div className="game-info">
                        <div className="info-item">
                            <span className="label">Difficulty:</span>
                            <span className="value">{difficulty}</span>
                        </div>
                        <div className="info-item">
                            <span className="label">You:</span>
                            <span className="value">{playerSymbol}</span>
                        </div>
                    </div>

                    <GameBoard
                        board={board}
                        onCellClick={handleCellClick}
                        winningLine={winningLine}
                        disabled={gameState === 'finished' || isProcessing}
                        currentPlayer={gameState === 'playing' && !isProcessing ? currentPlayer : null}
                    />

                    {gameResult && (
                        <div className="game-result">
                            <img
                                className="result-gif"
                                src={gameResult.includes('Tie') ? activeTheme.tieGif : activeTheme.winGif}
                                alt={gameResult}
                                onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                }}
                            />
                            <h2>{gameResult}</h2>
                            <div className="result-actions">
                                <button onClick={handlePlayAgain} className="btn-play-again">
                                    Play Again
                                </button>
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

export default SinglePlayer;
