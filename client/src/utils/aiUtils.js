import { checkWinner } from './gameUtils';

const getAvailableMoves = (board) => {
    const moves = [];
    for (let i = 0; i < board.length; i++) {
        if (board[i] === null) moves.push(i);
    }
    return moves;
};

const minimax = (board, depth, isMaximizing, aiSymbol, humanSymbol, alpha = -Infinity, beta = Infinity, maxDepth = null) => {
    const win = checkWinner(board);
    if (win) {
        return win.winner === aiSymbol ? 10 - depth : depth - 10;
    }

    const available = getAvailableMoves(board);
    if (available.length === 0 || (maxDepth !== null && depth >= maxDepth)) {
        return 0;
    }

    if (isMaximizing) {
        let best = -Infinity;
        for (const move of available) {
            board[move] = aiSymbol;
            const score = minimax(board, depth + 1, false, aiSymbol, humanSymbol, alpha, beta, maxDepth);
            board[move] = null;
            best = Math.max(best, score);
            alpha = Math.max(alpha, score);
            if (beta <= alpha) break;
        }
        return best;
    }

    let best = Infinity;
    for (const move of available) {
        board[move] = humanSymbol;
        const score = minimax(board, depth + 1, true, aiSymbol, humanSymbol, alpha, beta, maxDepth);
        board[move] = null;
        best = Math.min(best, score);
        beta = Math.min(beta, score);
        if (beta <= alpha) break;
    }
    return best;
};

const getBestMove = (board, aiSymbol, humanSymbol, maxDepth = null) => {
    const available = getAvailableMoves(board);
    if (available.length === 0) return null;
    if (available.length === 9) return 4;

    let bestScore = -Infinity;
    let bestMove = available[0];
    const workBoard = [...board];

    for (const move of available) {
        workBoard[move] = aiSymbol;
        const score = minimax(workBoard, 0, false, aiSymbol, humanSymbol, -Infinity, Infinity, maxDepth);
        workBoard[move] = null;
        if (score > bestScore) {
            bestScore = score;
            bestMove = move;
        }
    }
    return bestMove;
};

/**
 * Real Minimax AI engine matching server/services/aiService.js:
 * - easy:   50% random, 50% depth-1 Minimax
 * - medium: depth 3-4 Minimax (smart, blocks wins, beatable with a double-fork)
 * - hard:   full alpha-beta Minimax (mathematically unbeatable)
 */
export const getInstantAIMove = (board, aiSymbol, difficulty = 'medium') => {
    const available = getAvailableMoves(board);
    if (available.length === 0) return null;

    const humanSymbol = aiSymbol === 'X' ? 'O' : 'X';

    if (difficulty === 'easy') {
        return Math.random() < 0.5
            ? available[Math.floor(Math.random() * available.length)]
            : getBestMove(board, aiSymbol, humanSymbol, 1);
    }

    if (difficulty === 'medium') {
        const mediumDepth = Math.random() < 0.5 ? 3 : 4;
        return getBestMove(board, aiSymbol, humanSymbol, mediumDepth);
    }

    return getBestMove(board, aiSymbol, humanSymbol, null);
};
