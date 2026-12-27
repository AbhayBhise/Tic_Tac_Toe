import apiClient from '../utils/apiClient';

export const startSinglePlayerGame = async (difficulty, playerSymbol) => {
    const response = await apiClient.post('/api/game/single/start', {
        difficulty,
        playerSymbol
    });
    return response.data;
};

export const makeSinglePlayerMove = async (matchId, position, aiPosition = null, aiFirstPosition = null) => {
    const payload = { matchId, position };
    if (aiPosition !== null && aiPosition !== undefined) {
        payload.aiPosition = aiPosition;
    }
    if (aiFirstPosition !== null && aiFirstPosition !== undefined) {
        payload.aiFirstPosition = aiFirstPosition;
    }
    const response = await apiClient.post('/api/game/single/move', payload);
    return response.data;
};

export const startLocalMultiplayerGame = async (player1Name, player2Name) => {
    const response = await apiClient.post('/api/game/local/start', {
        player1Name,
        player2Name
    });
    return response.data;
};

export const makeLocalMultiplayerMove = async (matchId, position, symbol) => {
    const response = await apiClient.post('/api/game/local/move', {
        matchId,
        position,
        symbol
    });
    return response.data;
};
