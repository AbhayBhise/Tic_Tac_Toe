import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { checkUsernameAvailability } from '../services/authService';
import '../styles/Auth.css';

const USERNAME_REGEX = /^[a-zA-Z0-9_]+$/;
const DEBOUNCE_MS = 400;

const Signup = () => {
    const [formData, setFormData] = useState({
        email: '',
        username: '',
        password: '',
        confirmPassword: ''
    });
    const [isLoading, setIsLoading] = useState(false);
    const [localError, setLocalError] = useState('');
    // 'idle' | 'invalid' | 'checking' | 'available' | 'taken' | 'error'
    const [usernameStatus, setUsernameStatus] = useState('idle');
    const [usernameHint, setUsernameHint] = useState('');

    const usernameCacheRef = useRef(new Map());
    const { register } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        const trimmed = formData.username.trim();

        if (!trimmed) {
            setUsernameStatus('idle');
            setUsernameHint('');
            return;
        }

        if (trimmed.length < 3 || trimmed.length > 20) {
            setUsernameStatus('invalid');
            setUsernameHint('Username must be 3–20 characters');
            return;
        }

        if (!USERNAME_REGEX.test(trimmed)) {
            setUsernameStatus('invalid');
            setUsernameHint('Only letters, numbers, and underscores allowed');
            return;
        }

        if (usernameCacheRef.current.has(trimmed)) {
            const isAvailable = usernameCacheRef.current.get(trimmed);
            setUsernameStatus(isAvailable ? 'available' : 'taken');
            setUsernameHint(isAvailable ? 'Username is available' : 'Username is already taken');
            return;
        }

        setUsernameStatus('checking');
        setUsernameHint('Checking availability...');

        const controller = new AbortController();
        const timerId = setTimeout(async () => {
            try {
                const res = await checkUsernameAvailability(trimmed, controller.signal);
                usernameCacheRef.current.set(trimmed, res.available);
                setUsernameStatus(res.available ? 'available' : 'taken');
                setUsernameHint(res.available ? 'Username is available' : 'Username is already taken');
            } catch (err) {
                if (err.name === 'CanceledError' || err.name === 'AbortError' || controller.signal.aborted) {
                    return;
                }
                setUsernameStatus('error');
                setUsernameHint('');
            }
        }, DEBOUNCE_MS);

        return () => {
            clearTimeout(timerId);
            controller.abort();
        };
    }, [formData.username]);

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
        setLocalError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLocalError('');

        const trimmedUsername = formData.username.trim();

        // Validation
        if (!formData.email || !trimmedUsername || !formData.password || !formData.confirmPassword) {
            setLocalError('Please fill in all fields');
            return;
        }

        if (trimmedUsername.length < 3 || trimmedUsername.length > 20 || !USERNAME_REGEX.test(trimmedUsername)) {
            setLocalError('Username must be 3–20 characters (letters, numbers, underscores only)');
            return;
        }

        if (usernameStatus === 'taken') {
            setLocalError('That username is already taken. Please choose another.');
            return;
        }

        if (formData.password !== formData.confirmPassword) {
            setLocalError('Passwords do not match');
            return;
        }

        if (formData.password.length < 6) {
            setLocalError('Password must be at least 6 characters');
            return;
        }

        setIsLoading(true);

        const result = await register({
            email: formData.email,
            username: trimmedUsername,
            password: formData.password
        });

        setIsLoading(false);

        if (result.success) {
            navigate('/');
        } else {
            if (result.message?.toLowerCase().includes('username')) {
                usernameCacheRef.current.set(trimmedUsername, false);
                setUsernameStatus('taken');
                setUsernameHint('Username is already taken');
            }
            setLocalError(result.message);
        }
    };

    const usernameInputClass =
        usernameStatus === 'available'
            ? 'input-valid'
            : usernameStatus === 'taken' || usernameStatus === 'invalid'
                ? 'input-invalid'
                : '';

    return (
        <div className="auth-container">
            <div className="auth-card">
                <div className="auth-header">
                    <h1>Create Account</h1>
                    <p>Join the game and compete with others</p>
                </div>

                {localError && (
                    <div className="error-message">
                        {localError}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="auth-form">
                    <div className="form-group">
                        <label htmlFor="email">Email</label>
                        <input
                            type="email"
                            id="email"
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            placeholder="Enter your email"
                            disabled={isLoading}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="username">Username</label>
                        <input
                            type="text"
                            id="username"
                            name="username"
                            className={usernameInputClass}
                            value={formData.username}
                            onChange={handleChange}
                            placeholder="Choose a username"
                            disabled={isLoading}
                            required
                            minLength={3}
                            maxLength={20}
                            aria-describedby="username-status"
                            aria-invalid={usernameStatus === 'taken' || usernameStatus === 'invalid'}
                        />
                        {usernameStatus !== 'idle' && usernameHint && (
                            <span
                                id="username-status"
                                className={`input-status status-${usernameStatus}`}
                                aria-live="polite"
                            >
                                {usernameStatus === 'checking' && <span className="spinner-inline" aria-hidden="true" />}
                                {usernameStatus === 'available' && '✓ '}
                                {(usernameStatus === 'taken' || usernameStatus === 'invalid') && '✕ '}
                                {usernameHint}
                            </span>
                        )}
                    </div>

                    <div className="form-group">
                        <label htmlFor="password">Password</label>
                        <input
                            type="password"
                            id="password"
                            name="password"
                            value={formData.password}
                            onChange={handleChange}
                            placeholder="Create a password"
                            disabled={isLoading}
                            required
                            minLength={6}
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="confirmPassword">Confirm Password</label>
                        <input
                            type="password"
                            id="confirmPassword"
                            name="confirmPassword"
                            value={formData.confirmPassword}
                            onChange={handleChange}
                            placeholder="Confirm your password"
                            disabled={isLoading}
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        className="btn-primary"
                        disabled={isLoading || usernameStatus === 'taken' || usernameStatus === 'invalid'}
                    >
                        {isLoading ? 'Creating account...' : 'Sign Up'}
                    </button>
                </form>

                <div className="auth-footer">
                    <p>
                        Already have an account?{' '}
                        <Link to="/login">Login</Link>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Signup;
