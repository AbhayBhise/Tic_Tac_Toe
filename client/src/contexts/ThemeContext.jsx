import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { selectTheme as selectThemeApi } from '../services/themeService';
import { getUserProfile } from '../services/userService';

const BASE = import.meta.env.BASE_URL || '/';

export const THEME_CONFIGS = {
    default: {
        id: 'default',
        name: 'Default',
        accentX: '#22d3ee',
        accentO: '#fb7185',
        backgroundImage: null,
        moveSound: `${BASE}themes/Pencil.mp3`,
        bgmSound: `${BASE}themes/BGM.mp3`,
        winGif: `${BASE}themes/minion-congrats.gif`,
        tieGif: `${BASE}themes/try.gif`
    },
    star_wars: {
        id: 'star_wars',
        name: 'Star Wars',
        accentX: '#38bdf8',
        accentO: '#ff3b3b',
        backgroundImage: `${BASE}themes/SWbackground.jpg`,
        moveSound: `${BASE}themes/lightsaber-sound.mp3`,
        bgmSound: `${BASE}themes/SW.mp3`,
        winGif: `${BASE}themes/yoda.gif`,
        tieGif: `${BASE}themes/try.gif`
    },
    stranger_things: {
        id: 'stranger_things',
        name: 'Stranger Things',
        accentX: '#ef4444',
        accentO: '#38bdf8',
        backgroundImage: `${BASE}themes/STbackground.jpg`,
        moveSound: `${BASE}themes/can.mp3`,
        bgmSound: `${BASE}themes/Stranger Things.mp3`,
        winGif: `${BASE}themes/YO.gif`,
        tieGif: `${BASE}themes/try.gif`
    },
    harry_potter: {
        id: 'harry_potter',
        name: 'Harry Potter',
        accentX: '#7dd3fc',
        accentO: '#fb7185',
        backgroundImage: `${BASE}themes/HPbackground.jpg`,
        moveSound: `${BASE}themes/Lumos.mp3`,
        bgmSound: `${BASE}themes/HPTheme.mp3`,
        winGif: `${BASE}themes/yes.gif`,
        tieGif: `${BASE}themes/try.gif`
    }
};

const ThemeContext = createContext(null);

export const ThemeProvider = ({ children }) => {
    const { user, isAuthenticated, updateUser } = useAuth();
    const [activeThemeId, setActiveThemeId] = useState(
        () => localStorage.getItem('activeTheme') || 'default'
    );
    const [isMuted, setIsMuted] = useState(false);
    const [isMusicPlaying, setIsMusicPlaying] = useState(false);
    const [transitionTarget, setTransitionTarget] = useState(null);
    const bgmRef = useRef(null);
    const audioCtxRef = useRef(null);
    const sfxBuffersRef = useRef(new Map());
    const fallbackAudioRef = useRef(null);
    const transitionTimersRef = useRef([]);

    // Sync from MongoDB profile on auth mount so localStorage can never drift
    useEffect(() => {
        if (!isAuthenticated) return;
        let cancelled = false;
        getUserProfile()
            .then((res) => {
                if (cancelled || !res?.data?.selectedTheme) return;
                const serverTheme = res.data.selectedTheme;
                setActiveThemeId(serverTheme);
                localStorage.setItem('activeTheme', serverTheme);
                if (user && user.selectedTheme !== serverTheme) {
                    updateUser({ ...user, selectedTheme: serverTheme });
                }
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [isAuthenticated]);

    const activeTheme = THEME_CONFIGS[activeThemeId] || THEME_CONFIGS.default;

    // Preload custom show fonts with BASE-aware paths (works on localhost & GitHub Pages)
    useEffect(() => {
        if (typeof FontFace === 'undefined') return;
        const fonts = [
            new FontFace('StrangerFont', `url("${BASE}themes/BenguiatStd-Bold.otf")`),
            new FontFace('HarryPotterFont', `url("${BASE}themes/HarryPotterFont.ttf")`),
            new FontFace('PrismaFont', `url("${BASE}themes/Prisma.ttf")`)
        ];
        fonts.forEach((font) => {
            font.load()
                .then((loaded) => document.fonts.add(loaded))
                .catch(() => {});
        });
    }, []);

    // Apply theme attribute & CSS variables on <html>
    useEffect(() => {
        const root = document.documentElement;
        root.setAttribute('data-theme', activeThemeId);
        root.style.setProperty('--accent-x', activeTheme.accentX);
        root.style.setProperty('--accent-o', activeTheme.accentO);

        if (activeTheme.backgroundImage) {
            root.style.setProperty('--theme-bg-image', `url("${activeTheme.backgroundImage}")`);
        } else {
            root.style.removeProperty('--theme-bg-image');
        }

        if (activeThemeId === 'harry_potter') {
            root.style.setProperty('--theme-cursor', `url("${BASE}themes/wand.cur"), url("${BASE}themes/wand.png"), auto`);
        } else if (activeThemeId === 'star_wars') {
            root.style.setProperty('--theme-cursor', `url("${BASE}themes/LS.png") 16 16, pointer`);
        } else {
            root.style.removeProperty('--theme-cursor');
        }
    }, [activeThemeId, activeTheme]);

    // Preload & decode active theme's move SFX into Web Audio API buffer for <1ms playback
    useEffect(() => {
        const soundUrl = activeTheme.moveSound;
        let cancelled = false;

        // Preload HTMLAudioElement fallback
        const fallback = new Audio(soundUrl);
        fallback.preload = 'auto';
        fallback.volume = 0.45;
        fallbackAudioRef.current = fallback;

        if (sfxBuffersRef.current.has(soundUrl)) {
            return;
        }

        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;

        if (!audioCtxRef.current) {
            audioCtxRef.current = new AudioCtx();
        }

        fetch(soundUrl)
            .then((res) => res.arrayBuffer())
            .then((buf) => audioCtxRef.current.decodeAudioData(buf))
            .then((decoded) => {
                if (!cancelled) {
                    sfxBuffersRef.current.set(soundUrl, decoded);
                }
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [activeTheme.moveSound]);

    // Update BGM track when theme changes while music is playing
    useEffect(() => {
        if (!bgmRef.current) {
            bgmRef.current = new Audio();
            bgmRef.current.loop = true;
            bgmRef.current.volume = 0.25;
        }
        const bgm = bgmRef.current;
        const src = activeTheme.bgmSound;
        if (bgm.src !== new URL(src, window.location.origin).href) {
            const wasPlaying = isMusicPlaying && !isMuted;
            bgm.pause();
            bgm.src = src;
            if (wasPlaying) {
                bgm.play().catch(() => {});
            }
        }
    }, [activeTheme, isMusicPlaying, isMuted]);

    useEffect(() => {
        return () => {
            if (bgmRef.current) {
                bgmRef.current.pause();
            }
        };
    }, []);

    const applyTheme = useCallback(async (themeId, { syncServer = true, animate = true } = {}) => {
        const shouldAnimate = animate && themeId !== activeThemeId;

        if (shouldAnimate) {
            transitionTimersRef.current.forEach(clearTimeout);
            setTransitionTarget(themeId);

            // Swap theme at midpoint (340ms) while overlay covers screen
            const swapTimer = setTimeout(() => {
                setActiveThemeId(themeId);
                localStorage.setItem('activeTheme', themeId);
            }, 340);

            const endTimer = setTimeout(() => {
                setTransitionTarget(null);
            }, 780);

            transitionTimersRef.current = [swapTimer, endTimer];
        } else {
            setActiveThemeId(themeId);
            localStorage.setItem('activeTheme', themeId);
        }

        if (user && user.selectedTheme !== themeId) {
            updateUser({ ...user, selectedTheme: themeId });
        }
        if (isAuthenticated && syncServer) {
            try {
                await selectThemeApi(themeId);
            } catch {
                // Non-blocking sync
            }
        }
    }, [isAuthenticated, user, updateUser, activeThemeId]);

    const playMoveSound = useCallback(() => {
        if (isMuted) return;

        const ctx = audioCtxRef.current;
        const decodedBuffer = sfxBuffersRef.current.get(activeTheme.moveSound);

        if (ctx && decodedBuffer) {
            if (ctx.state === 'suspended') {
                ctx.resume().catch(() => {});
            }
            const source = ctx.createBufferSource();
            const gain = ctx.createGain();
            gain.gain.value = 0.45;
            source.buffer = decodedBuffer;
            source.connect(gain);
            gain.connect(ctx.destination);
            source.start(0);
            return;
        }

        if (fallbackAudioRef.current) {
            const clone = fallbackAudioRef.current.cloneNode();
            clone.volume = 0.45;
            clone.play().catch(() => {});
        }
    }, [isMuted, activeTheme.moveSound]);

    const toggleMusic = useCallback(() => {
        if (!bgmRef.current) return;
        if (isMusicPlaying) {
            bgmRef.current.pause();
            setIsMusicPlaying(false);
        } else {
            bgmRef.current.src = activeTheme.bgmSound;
            bgmRef.current.muted = isMuted;
            bgmRef.current.play().then(() => setIsMusicPlaying(true)).catch(() => {});
        }
    }, [isMusicPlaying, isMuted, activeTheme]);

    const toggleMute = useCallback(() => {
        setIsMuted((prev) => {
            const next = !prev;
            if (bgmRef.current) {
                bgmRef.current.muted = next;
            }
            return next;
        });
    }, []);

    return (
        <ThemeContext.Provider
            value={{
                activeThemeId,
                activeTheme,
                transitionTarget,
                applyTheme,
                isMuted,
                toggleMute,
                isMusicPlaying,
                toggleMusic,
                playMoveSound
            }}
        >
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = () => {
    const ctx = useContext(ThemeContext);
    if (!ctx) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return ctx;
};
