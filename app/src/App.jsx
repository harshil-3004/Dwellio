import { Component } from 'react';
import { Routes, Route, Navigate, useLocation, Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from './context/AuthContext';
import AppShell from './components/layout/AppShell';
import InstallPrompt from './components/ui/InstallPrompt';

// Direct static page imports for instantaneous PWA loading (no ChunkLoadError / blank screen)
import Home from './pages/Home';
import Expenses from './pages/Expenses';
import Bills from './pages/Bills';
import Chores from './pages/Chores';
import Shopping from './pages/Shopping';
import People from './pages/People';
import Profile from './pages/Profile';
import Login from './pages/Login';
import Signup from './pages/Signup';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Onboarding from './pages/Onboarding';

// Error Boundary to prevent blank screen crashes
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[Dwellio ErrorBoundary]', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '40px 20px', textAlign: 'center', background: '#F7F4EE', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <p style={{ fontSize: 48, marginBottom: 12 }}>🏠</p>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: '#202522', marginBottom: 8 }}>Something went wrong</h2>
          <p style={{ fontSize: 13, color: '#7C817B', marginBottom: 20 }}>Dwellio encountered an unexpected error.</p>
          <button
            onClick={() => {
              this.setState({ hasError: false });
              window.location.reload();
            }}
            style={{ padding: '10px 20px', borderRadius: 10, background: '#243B36', color: '#fff', fontWeight: 600, border: 'none', cursor: 'pointer' }}
          >
            Reload Dwellio
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

function PageTransition({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.15 }}
    >
      {children}
    </motion.div>
  );
}

function JoinRedirect() {
  const [searchParams] = useSearchParams();
  const code = searchParams.get('code') || '';
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <Navigate to={code ? `/onboarding?code=${code}` : '/onboarding'} replace />;
  }
  return <Navigate to={code ? `/signup?code=${code}` : '/signup'} replace />;
}

export default function App() {
  const location = useLocation();
  const isAuthPage = ['/login', '/signup', '/forgot-password', '/reset-password', '/onboarding', '/join'].includes(location.pathname);

  const routeContent = (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        {/* Public Auth routes */}
        <Route path="/login" element={<PageTransition><Login /></PageTransition>} />
        <Route path="/signup" element={<PageTransition><Signup /></PageTransition>} />
        <Route path="/forgot-password" element={<PageTransition><ForgotPassword /></PageTransition>} />
        <Route path="/reset-password" element={<PageTransition><ResetPassword /></PageTransition>} />
        <Route path="/join" element={<JoinRedirect />} />

        {/* Dedicated Household Onboarding */}
        <Route path="/onboarding" element={<ProtectedRoute><PageTransition><Onboarding /></PageTransition></ProtectedRoute>} />

        {/* Protected Main routes */}
        <Route path="/" element={<ProtectedRoute><PageTransition><Home /></PageTransition></ProtectedRoute>} />
        <Route path="/expenses" element={<ProtectedRoute><PageTransition><Expenses /></PageTransition></ProtectedRoute>} />
        <Route path="/bills" element={<ProtectedRoute><PageTransition><Bills /></PageTransition></ProtectedRoute>} />
        <Route path="/chores" element={<ProtectedRoute><PageTransition><Chores /></PageTransition></ProtectedRoute>} />
        <Route path="/shopping" element={<ProtectedRoute><PageTransition><Shopping /></PageTransition></ProtectedRoute>} />
        <Route path="/people" element={<ProtectedRoute><PageTransition><People /></PageTransition></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><PageTransition><Profile /></PageTransition></ProtectedRoute>} />

        {/* 404 Fallback */}
        <Route path="*" element={
          <PageTransition>
            <div style={{ textAlign: 'center', padding: '80px 24px' }}>
              <p style={{ fontSize: 48, marginBottom: 12 }}>🏠</p>
              <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--charcoal)', marginBottom: 8 }}>Page not found</h1>
              <p style={{ fontSize: 13, color: 'var(--sage-gray)', marginBottom: 20 }}>The page you're looking for doesn't exist.</p>
              <Link to="/" className="btn btn--primary" style={{ display: 'inline-flex' }}>Go home</Link>
            </div>
          </PageTransition>
        } />
      </Routes>
    </AnimatePresence>
  );

  return (
    <ErrorBoundary>
      {isAuthPage ? routeContent : <AppShell>{routeContent}</AppShell>}
      <InstallPrompt />
    </ErrorBoundary>
  );
}
