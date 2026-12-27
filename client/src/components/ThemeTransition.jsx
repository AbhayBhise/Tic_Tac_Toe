import { useTheme } from '../contexts/ThemeContext';
import '../styles/ThemeTransition.css';

const TRANSITION_LABELS = {
    star_wars: 'HYPERSPACE JUMP',
    stranger_things: 'OPENING THE GATE',
    harry_potter: 'APPARATING',
    default: 'ARCADE MODE'
};

/**
 * Full-screen cinematic entrance/exit transition when switching themes.
 * Swaps the underlying theme at the midpoint so exit and entrance feel seamless.
 */
const ThemeTransition = () => {
    const { transitionTarget } = useTheme();

    if (!transitionTarget) return null;

    const label = TRANSITION_LABELS[transitionTarget] || TRANSITION_LABELS.default;

    return (
        <div
            className={`theme-transition-overlay transition-${transitionTarget}`}
            aria-hidden="true"
        >
            {transitionTarget === 'star_wars' && <div className="tt-hyperspace-streaks" />}
            {transitionTarget === 'stranger_things' && <div className="tt-gate-rift" />}
            {transitionTarget === 'harry_potter' && <div className="tt-apparition-vortex" />}
            {transitionTarget === 'default' && <div className="tt-arcade-wipe" />}
            <span className="tt-label mono">{label}</span>
        </div>
    );
};

export default ThemeTransition;
