import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { SocketProvider } from './contexts/SocketContext';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import Toast from './components/Toast';
import MatchFoundBanner from './components/MatchFoundBanner';
import ThemeTransition from './components/ThemeTransition';
import { ThemeLoader } from './components/ThemeLoader';
import Login from './pages/Login';
import Signup from './pages/Signup';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Home from './pages/Home';
import SinglePlayer from './pages/SinglePlayer';
import LocalMultiplayer from './pages/LocalMultiplayer';
import OnlineMultiplayer from './pages/OnlineMultiplayer';
import Profile from './pages/Profile';
import ThemeStore from './pages/ThemeStore';
import './styles/App.css';
import './styles/ArenaOverrides.css';

// Component to handle root route
const RootRoute = () => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-screen">
        <ThemeLoader />
      </div>
    );
  }

  return isAuthenticated ? <Navigate to="/home" replace /> : <Navigate to="/login" replace />;
};

function App() {
  return (
    <ErrorBoundary>
      <Router basename={import.meta.env.BASE_URL}>
        <ToastProvider>
          <AuthProvider>
            <ThemeProvider>
              <SocketProvider>
                <Toast />
                <ThemeTransition />
                <MatchFoundBanner />
                <Routes>
              <Route path="/" element={<RootRoute />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password/:token" element={<ResetPassword />} />

              <Route
                path="/home"
                element={
                  <ProtectedRoute>
                    <Home />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/single-player"
                element={
                  <ProtectedRoute>
                    <SinglePlayer />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/local-multiplayer"
                element={
                  <ProtectedRoute>
                    <LocalMultiplayer />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/online-multiplayer"
                element={
                  <ProtectedRoute>
                    <OnlineMultiplayer />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <Profile />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/theme-store"
                element={
                  <ProtectedRoute>
                    <ThemeStore />
                  </ProtectedRoute>
                }
              />

              {/* 404 route */}
              <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </SocketProvider>
            </ThemeProvider>
          </AuthProvider>
        </ToastProvider>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
