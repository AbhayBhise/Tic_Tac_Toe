import PropTypes from 'prop-types';
import { useTheme } from '../contexts/ThemeContext';
import '../styles/ThemeLoader.css';

const THEME_MESSAGES = {
    star_wars: 'Jumping to Hyperspace...',
    stranger_things: 'Scanning the Upside Down...',
    harry_potter: 'Casting Lumos...',
    default: 'Loading Arena...'
};

/**
 * Show-authentic loading animation based on the active theme.
 */
export const ThemeLoader = ({ message, compact = false }) => {
    const { activeThemeId } = useTheme();
    const label = message || THEME_MESSAGES[activeThemeId] || THEME_MESSAGES.default;

    return (
        <div
            className={`theme-loader theme-loader-${activeThemeId} ${compact ? 'compact' : ''}`}
            role="status"
            aria-live="polite"
        >
            {activeThemeId === 'star_wars' && (
                <div className="sw-saber-loader" aria-hidden="true">
                    <span className="sw-hilt" />
                    <span className="sw-blade" />
                </div>
            )}

            {activeThemeId === 'stranger_things' && (
                <div className="st-lights-loader" aria-hidden="true">
                    <span className="st-bulb b1" />
                    <span className="st-bulb b2" />
                    <span className="st-bulb b3" />
                    <span className="st-bulb b4" />
                    <span className="st-bulb b5" />
                </div>
            )}

            {activeThemeId === 'harry_potter' && (
                <div className="hp-lumos-loader" aria-hidden="true">
                    <span className="hp-orb" />
                    <span className="hp-spark s1" />
                    <span className="hp-spark s2" />
                    <span className="hp-spark s3" />
                </div>
            )}

            {(activeThemeId === 'default' ||
                !['star_wars', 'stranger_things', 'harry_potter'].includes(activeThemeId)) && (
                <div className="arcade-grid-loader" aria-hidden="true">
                    <span className="ag-dot" />
                    <span className="ag-dot" />
                    <span className="ag-dot" />
                    <span className="ag-dot" />
                </div>
            )}

            {!compact && <p className="theme-loader-label mono">{label}</p>}
        </div>
    );
};

ThemeLoader.propTypes = {
    message: PropTypes.string,
    compact: PropTypes.bool
};

/**
 * Show-themed skeleton placeholder cards for async data views (Profile, ThemeStore, Match History).
 */
export const ThemeSkeleton = ({ variant = 'cards', count = 6 }) => {
    const { activeThemeId } = useTheme();
    const items = Array.from({ length: count });

    return (
        <div className={`theme-skeleton-grid variant-${variant} skeleton-${activeThemeId}`} aria-hidden="true">
            {items.map((_, idx) => (
                <div key={idx} className="theme-skeleton-card">
                    {variant === 'cards' && <div className="sk-block sk-media" />}
                    <div className="sk-block sk-title" />
                    <div className="sk-block sk-line" />
                    <div className="sk-block sk-line short" />
                </div>
            ))}
        </div>
    );
};

ThemeSkeleton.propTypes = {
    variant: PropTypes.oneOf(['cards', 'rows']),
    count: PropTypes.number
};

export default ThemeLoader;
