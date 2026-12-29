import { useTheme } from '../contexts/ThemeContext';

/**
 * Compact BGM Play/Pause and SFX Mute/Unmute controls for game headers.
 */
const AudioControls = () => {
    const { isMusicPlaying, toggleMusic, isMuted, toggleMute } = useTheme();

    return (
        <div className="playground-audio-controls" aria-label="Audio controls">
            <button
                type="button"
                className={`theme-pill audio-pill ${isMusicPlaying ? 'active' : ''}`}
                onClick={toggleMusic}
                aria-label={isMusicPlaying ? 'Pause background music' : 'Play background music'}
            >
                {isMusicPlaying ? '⏸ BGM' : '▶ BGM'}
            </button>
            <button
                type="button"
                className="theme-pill audio-pill"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute sound effects' : 'Mute sound effects'}
            >
                {isMuted ? '🔇 SFX Off' : '🔊 SFX'}
            </button>
        </div>
    );
};

export default AudioControls;
