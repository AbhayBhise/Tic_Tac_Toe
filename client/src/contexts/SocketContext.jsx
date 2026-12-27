import { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import io from 'socket.io-client';
import { useAuth } from './AuthContext';

const SOCKET_URL =
    import.meta.env.VITE_GAME_SERVICE_URL ||
    import.meta.env.VITE_SOCKET_URL ||
    'http://localhost:5000';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
    const { isAuthenticated } = useAuth();
    const [socket, setSocket] = useState(null);
    const [isConnected, setIsConnected] = useState(false);
    const [bgSearching, setBgSearching] = useState(false);
    const [pendingMatch, setPendingMatch] = useState(null);
    const bgSearchingRef = useRef(false);

    useEffect(() => {
        bgSearchingRef.current = bgSearching;
    }, [bgSearching]);

    useEffect(() => {
        if (!isAuthenticated) {
            if (socket) {
                socket.disconnect();
                setSocket(null);
                setIsConnected(false);
                setBgSearching(false);
                setPendingMatch(null);
            }
            return;
        }

        const newSocket = io(SOCKET_URL, {
            auth: (cb) => cb({ token: localStorage.getItem('token') }),
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionAttempts: 20,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
            timeout: 20000
        });

        newSocket.on('connect', () => setIsConnected(true));
        newSocket.on('disconnect', () => setIsConnected(false));

        newSocket.on('matchmaking:found', (data) => {
            if (bgSearchingRef.current) {
                setBgSearching(false);
                setPendingMatch(data);
            }
        });

        newSocket.on('matchmaking:left', () => {
            setBgSearching(false);
        });

        setSocket(newSocket);

        return () => {
            newSocket.disconnect();
        };
    }, [isAuthenticated]);

    const startBackgroundSearch = useCallback(() => {
        setBgSearching(true);
        setPendingMatch(null);
    }, []);

    const stopBackgroundSearch = useCallback(() => {
        if (socket) {
            socket.emit('matchmaking:leave');
        }
        setBgSearching(false);
    }, [socket]);

    const consumePendingMatch = useCallback(() => {
        const match = pendingMatch;
        setPendingMatch(null);
        setBgSearching(false);
        return match;
    }, [pendingMatch]);

    const dismissPendingMatch = useCallback(() => {
        if (socket && pendingMatch) {
            socket.emit('room:leave');
        }
        setPendingMatch(null);
    }, [socket, pendingMatch]);

    return (
        <SocketContext.Provider
            value={{
                socket,
                isConnected,
                bgSearching,
                startBackgroundSearch,
                stopBackgroundSearch,
                pendingMatch,
                consumePendingMatch,
                dismissPendingMatch
            }}
        >
            {children}
        </SocketContext.Provider>
    );
};

export const useSocket = () => {
    const ctx = useContext(SocketContext);
    if (!ctx) {
        throw new Error('useSocket must be used within a SocketProvider');
    }
    return ctx;
};
