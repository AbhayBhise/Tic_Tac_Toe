import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { useTheme } from '../contexts/ThemeContext';
import { ThemeLoader } from './ThemeLoader';
import '../styles/GameBoard.css';

const GameBoard = ({
    board,
    onCellClick,
    winningLine,
    disabled,
    isLoading,
    currentPlayer
}) => {
    const [animatingCells, setAnimatingCells] = useState([]);
    const { playMoveSound } = useTheme();

    useEffect(() => {
        if (winningLine && winningLine.length > 0) {
            setAnimatingCells(winningLine);
        } else {
            setAnimatingCells([]);
        }
    }, [winningLine]);

    const handleCellClick = (index) => {
        if (disabled || board[index] !== null) {
            return;
        }
        playMoveSound();
        onCellClick(index);
    };

    const handleKeyDown = (e, index) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleCellClick(index);
        }
    };

    const getCellClassName = (index) => {
        let className = 'cell';

        if (board[index]) {
            className += ` filled ${board[index].toLowerCase()}`;
        } else if (!disabled && currentPlayer) {
            className += ` preview-${currentPlayer.toLowerCase()}`;
        }

        if (animatingCells.includes(index)) {
            className += ' winning';
        }

        if (disabled) {
            className += ' disabled';
        }

        return className;
    };

    return (
        <div className={`game-board ${disabled ? 'board-disabled' : ''}`}>
            <div className="board-grid" role="grid" aria-label="Tic-Tac-Toe Board">
                {board.map((cell, index) => (
                    <div
                        key={index}
                        role="button"
                        tabIndex={disabled || cell !== null ? -1 : 0}
                        aria-label={`Cell ${index + 1}${cell ? `, ${cell}` : ', empty'}`}
                        className={getCellClassName(index)}
                        onClick={() => handleCellClick(index)}
                        onKeyDown={(e) => handleKeyDown(e, index)}
                        data-preview={!cell && !disabled && currentPlayer ? currentPlayer : ''}
                    >
                        {cell && <span className="cell-value">{cell}</span>}
                    </div>
                ))}
            </div>
            {currentPlayer && !disabled && (
                <div className={`turn-indicator turn-${currentPlayer.toLowerCase()}`}>
                    <span className="turn-dot" />
                    <span className="player-symbol">{currentPlayer}</span>&apos;s Turn
                </div>
            )}
            {isLoading && (
                <div className="board-loading-overlay">
                    <ThemeLoader compact />
                </div>
            )}
        </div>
    );
};

GameBoard.propTypes = {
    board: PropTypes.arrayOf(PropTypes.string).isRequired,
    onCellClick: PropTypes.func.isRequired,
    winningLine: PropTypes.arrayOf(PropTypes.number),
    disabled: PropTypes.bool,
    isLoading: PropTypes.bool,
    currentPlayer: PropTypes.string
};

GameBoard.defaultProps = {
    winningLine: [],
    disabled: false,
    isLoading: false,
    currentPlayer: null
};

export default GameBoard;
