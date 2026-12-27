import { useLocation, useNavigate } from 'react-router-dom';
import { useSocket } from '../contexts/SocketContext';
import { ThemeLoader } from './ThemeLoader';

const MatchFoundBanner = () => {
    const { bgSearching, stopBackgroundSearch, pendingMatch, dismissPendingMatch } = useSocket();
    const location = useLocation();
    const navigate = useNavigate();

    const isOnOnlinePage = location.pathname.includes('/online-multiplayer');

    if (pendingMatch && !isOnOnlinePage) {
        return (
            <div className="bg-match-banner" role="alert">
                <div className="bg-match-info">
                    <span className="bg-match-badge mono">LIVE RIVAL FOUND</span>
                    <p>
                        <strong>{pendingMatch.opponentName}</strong> is ready to play!
                    </p>
                </div>
                <div className="bg-match-actions">
                    <button
                        type="button"
                        className="btn-arena-primary"
                        onClick={() => navigate('/online-multiplayer')}
                    >
                        Join Match →
                    </button>
                    <button
                        type="button"
                        className="btn-logout-subtle"
                        onClick={dismissPendingMatch}
                    >
                        Dismiss
                    </button>
                </div>
            </div>
        );
    }

    if (bgSearching && !isOnOnlinePage) {
        return (
            <div className="bg-search-pill" role="status" aria-live="polite">
                <ThemeLoader compact />
                <span className="mono">Scanning worldwide for rival...</span>
                <button
                    type="button"
                    className="bg-search-cancel"
                    onClick={stopBackgroundSearch}
                    title="Stop searching"
                >
                    ✕
                </button>
            </div>
        );
    }

    return null;
};

export default MatchFoundBanner;
