import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { getUserProfile } from '../services/userService';
import { getThemes } from '../services/themeService';
import '../styles/Home.css';

const DEMO_INITIAL = ['X', null, 'O', null, 'X', null, 'O', null, null];

const Home = () => {
    const { user } = useAuth();
    const { activeThemeId, applyTheme, isMusicPlaying, toggleMusic, isMuted, toggleMute } = useTheme();
    const navigate = useNavigate();

    const [profile, setProfile] = useState(null);
    const [nextTheme, setNextTheme] = useState(null);
    const [demoBoard, setDemoBoard] = useState(DEMO_INITIAL);
    const [demoTurn, setDemoTurn] = useState('X');

    useEffect(() => {
        let active = true;
        const loadDashboard = async () => {
            try {
                const [profileRes, themesRes] = await Promise.all([
                    getUserProfile().catch(() => null),
                    getThemes().catch(() => null)
                ]);
                if (!active) return;
                if (profileRes?.data) {
                    setProfile(profileRes.data);
                }
                if (themesRes?.data) {
                    const unowned = themesRes.data.filter((t) => !t.owned && t.price > 0);
                    if (unowned.length > 0) {
                        setNextTheme(unowned[0]);
                    }
                }
            } catch {
                // Non-blocking dashboard enhancement
            }
        };
        loadDashboard();
        return () => {
            active = false;
        };
    }, []);

    const coins = profile?.coins ?? user?.coins ?? 0;
    const winStreak = profile?.stats?.winStreak ?? user?.stats?.winStreak ?? 0;
    const wins = profile?.stats?.wins ?? user?.stats?.wins ?? 0;

    const targetThemeName = nextTheme?.name ?? 'Ocean Breeze';
    const targetPrice = nextTheme?.price ?? 100;
    const rawPct = Math.round((coins / targetPrice) * 100);
    // Goal-Gradient / Endowed Progress: show subtle starter momentum even at 0 coins
    const progressPct = nextTheme || coins < targetPrice ? Math.min(100, Math.max(12, rawPct)) : 100;
    const coinsRemaining = Math.max(0, targetPrice - coins);

    const handleDemoCell = (idx) => {
        if (demoBoard[idx]) {
            setDemoBoard(DEMO_INITIAL);
            setDemoTurn('X');
            return;
        }
        const next = [...demoBoard];
        next[idx] = demoTurn;
        setDemoBoard(next);
        setDemoTurn(demoTurn === 'X' ? 'O' : 'X');
    };

    return (
        <div className="home-container">
            <nav className="navbar">
                <div className="nav-brand">
                    <span className="brand-mark">
                        <span className="mark-x">X</span>
                        <span className="mark-o">O</span>
                    </span>
                    <span className="brand-title">Tic-Tac-Toe Pro</span>
                </div>

                <div className="nav-hud">
                    <div className="hud-pill hud-coins" title="Arcade Coins">
                        <span>🪙</span>
                        <span className="mono">{coins}</span>
                    </div>
                    <div className={`hud-pill hud-streak ${winStreak > 0 ? 'active' : ''}`} title="Current Win Streak">
                        <span>🔥</span>
                        <span className="mono">{winStreak} Streak</span>
                    </div>
                    <Link to="/theme-store" className="nav-link-pill">
                        🎨 Themes
                    </Link>
                    <Link to="/profile" className="nav-link-pill">
                        👤 {user?.username}
                    </Link>
                </div>
            </nav>

            <main className="home-content">
                <section className="hero-stage">
                    <div className="hero-copy">
                        <div className="hero-eyebrow mono">
                            {winStreak > 0
                                ? `🔥 ${winStreak}-WIN STREAK ACTIVE — DON'T BREAK IT`
                                : `${wins} TOTAL WINS • READY FOR ROUND 1`}
                        </div>
                        <h1>Your Arena Awaits.</h1>
                        <p className="hero-subtitle">
                            Fast, tactile matches against smart AI, friends beside you, or live rivals online.
                        </p>

                        <div className="progress-card">
                            <div className="progress-header">
                                <span className="progress-label">
                                    {coinsRemaining === 0
                                        ? `🎉 Ready to unlock ${targetThemeName}!`
                                        : `${coinsRemaining} coins away from ${targetThemeName}`}
                                </span>
                                <span className="mono progress-value">
                                    {coins} / {targetPrice} 🪙
                                </span>
                            </div>
                            <div className="progress-track">
                                <div className="progress-fill" style={{ width: `${progressPct}%` }} />
                            </div>
                        </div>

                        <div className="hero-actions">
                            <button
                                type="button"
                                className="btn-arena-primary"
                                onClick={() => navigate('/single-player')}
                            >
                                Play Quick AI Match →
                            </button>
                            <Link to="/online-multiplayer" className="btn-arena-secondary">
                                Find Online Rival
                            </Link>
                        </div>
                    </div>

                    <div className="hero-preview" aria-label="Interactive mini-board preview">
                        <div className="preview-header">
                            <span className="mono">LIVE PREVIEW</span>
                            <button
                                type="button"
                                className="preview-reset"
                                onClick={() => {
                                    setDemoBoard(Array(9).fill(null));
                                    setDemoTurn('X');
                                }}
                            >
                                Clear
                            </button>
                        </div>
                        <div className="mini-board">
                            {demoBoard.map((val, i) => (
                                <button
                                    key={i}
                                    type="button"
                                    className={`mini-cell ${val ? `filled ${val.toLowerCase()}` : ''}`}
                                    onClick={() => handleDemoCell(i)}
                                >
                                    {val || ''}
                                </button>
                            ))}
                        </div>
                        <span className="preview-hint mono">
                            Click any tile • Next: <strong className={demoTurn === 'X' ? 'mark-x' : 'mark-o'}>{demoTurn}</strong>
                        </span>
                    </div>
                </section>

                <section className="tv-theme-bar" aria-label="Show themes and audio">
                    <span className="theme-bar-label mono">SHOW THEMES:</span>
                    <div className="theme-pills">
                        {[
                            { id: 'default', label: 'Default' },
                            { id: 'star_wars', label: '⚔️ Star Wars' },
                            { id: 'stranger_things', label: '🔦 Stranger Things' },
                            { id: 'harry_potter', label: '⚡ Harry Potter' }
                        ].map((t) => (
                            <button
                                key={t.id}
                                type="button"
                                className={`theme-pill ${activeThemeId === t.id ? 'active' : ''}`}
                                onClick={() => applyTheme(t.id)}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>
                    <div className="audio-controls">
                        <button type="button" className="theme-pill" onClick={toggleMusic}>
                            {isMusicPlaying ? '⏸ Pause BGM' : '▶ Play BGM'}
                        </button>
                        <button type="button" className="theme-pill" onClick={toggleMute}>
                            {isMuted ? '🔇 Unmute' : '🔊 SFX On'}
                        </button>
                    </div>
                </section>

                <section className="game-modes">
                    <Link to="/single-player" className="mode-card mode-ai">
                        <div className="mode-top">
                            <span className="mode-badge mono">SOLO • +50 🪙 PER WIN</span>
                            <span className="mode-arrow">→</span>
                        </div>
                        <h3>Single Player vs AI</h3>
                        <p>Sharpen your strategy against Easy, Medium, or Unbeatable Minimax AI.</p>
                    </Link>

                    <Link to="/local-multiplayer" className="mode-card mode-local">
                        <div className="mode-top">
                            <span className="mode-badge mono">2 PLAYERS • SAME DEVICE</span>
                            <span className="mode-arrow">→</span>
                        </div>
                        <h3>Local Pass &amp; Play</h3>
                        <p>Instant head-to-head rounds with a friend right beside you.</p>
                    </Link>

                    <Link to="/online-multiplayer" className="mode-card mode-online">
                        <div className="mode-top">
                            <span className="mode-badge mono">LIVE • PRIVATE ROOMS</span>
                            <span className="mode-arrow">→</span>
                        </div>
                        <h3>Online Multiplayer</h3>
                        <p>Matchmake globally or share a 6-character room code for a duel.</p>
                    </Link>
                </section>
            </main>
        </div>
    );
};

export default Home;
