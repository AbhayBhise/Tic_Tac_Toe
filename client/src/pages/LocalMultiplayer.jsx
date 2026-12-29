import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../contexts/ToastContext';
import GameBoard from '../components/GameBoard';
import AudioControls from '../components/AudioControls';
import { startLocalMultiplayerGame, makeLocalMultiplayerMove } from '../services/gameService';
import { getGameStatus } from '../utils/gameUtils';
import '../styles/LocalMultiplayer.css';

const LocalMultiplayer = () => {
    const { error: showError, info: showInfo } = useToast();
    const [gameState, setGameState] = useState('setup'); // setup, playing, finished
    const [player1Name, setPlayer1Name] = useState('');
    const [player2Name, setPlayer2Name] = useState('');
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
            const response = await startLocalMultiplayerGame(player1Name, player2Name);

            if (response.success) {
                setMatchId(response.data.matchId);
                setBoard(Array(9).fill(null));
                setCurrentPlayer('X');
                setGameState('playing');
                setGameResult(null);
                setWinningLine([]);
            }
        } catch (error) {
            console.error('Error starting game:', error);
            if (!error.response) {
                setMatchId('local-offline');
                setBoard(Array(9).fill(null));
                setCurrentPlayer('X');
                setGameState('playing');
                setGameResult(null);
                setWinningLine([]);
                showInfo?.('Server unreachable — playing in offline Local mode.');
            } else {
                showError(error.message || 'Failed to start game. Please try again.');
            }
        } finally {
            setIsProcessing(false);
        }
    };

    const handleCellClick = (index) => {
        if (isProcessing || gameState !== 'playing' || board[index] !== null) {
            return;
        }

        const newBoard = [...board];
        newBoard[index] = currentPlayer;
        setBoard(newBoard);

        const status = getGameStatus(newBoard);
        if (status.isOver) {
            setGameState('finished');
            setGameResult(status.result);
            setWinningLine(status.winningLine);
        } else {
            setCurrentPlayer(currentPlayer === 'X' ? 'O' : 'X');
        }

        if (matchId && matchId !== 'local-offline') {
            makeLocalMultiplayerMove(matchId, index, currentPlayer).catch((error) => {
                console.error('Error syncing local move:', error);
            });
        }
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
        <div className="local-multiplayer-container">
            <div className="game-header">
                <button onClick={handleBackToHome} className="btn-back">
                    ← Back to Home
                </button>
                <h1>Local Multiplayer</h1>
                <AudioControls />
            </div>

            {gameState === 'setup' && (
                <div className="setup-panel">
                    <div className="setup-card">
                        <h2>Player Setup</h2>
                        <p className="subtitle">Pass and play on the same device!</p>

                        <div className="setup-group">
                            <label>
                                <span className="player-icon x">X</span>
                                Player 1 Name
                            </label>
                            <input
                                type="text"
                                value={player1Name}
                                onChange={(e) => setPlayer1Name(e.target.value)}
                                placeholder="Enter Player 1 name (optional)"
                                className="input-field"
                            />
                        </div>

                        <div className="setup-group">
                            <label>
                                <span className="player-icon o">O</span>
                                Player 2 Name
                            </label>
                            <input
                                type="text"
                                value={player2Name}
                                onChange={(e) => setPlayer2Name(e.target.value)}
                                placeholder="Enter Player 2 name (optional)"
                                className="input-field"
                            />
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
                    <div className="players-info">
                        <div className={`player-card ${currentPlayer === 'X' && gameState === 'playing' ? 'active' : ''}`}>
                            <span className="player-symbol">X</span>
                            <span className="player-name">{player1Name || 'Player 1'}</span>
                        </div>
                        <div className="vs">VS</div>
                        <div className={`player-card ${currentPlayer === 'O' && gameState === 'playing' ? 'active' : ''}`}>
                            <span className="player-symbol">O</span>
                            <span className="player-name">{player2Name || 'Player 2'}</span>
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

export default LocalMultiplayer;
