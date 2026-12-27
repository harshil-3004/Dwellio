import { Component } from 'react';
import { Routes, Route, Navigate, useLocation, Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { useAuth } from './context/AuthContext';
import AppShell from './components/layout/AppShell';
import InstallPrompt from './components/ui/InstallPrompt';
import { ui } from './utils/styles';

import Home from './pages/Home';
import Expenses from './pages/Expenses';
import Bills from './pages/Bills';
import Rent from './pages/Rent';
import Meals from './pages/Meals';
import Chores from './pages/Chores';
import Shopping from './pages/Shopping';
import Calendar from './pages/Calendar';
import People from './pages/People';
import Profile from './pages/Profile';
import Login from './pages/Login';
import Signup from './pages/Signup';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Onboarding from './pages/Onboarding';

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
        <div className="px-5 py-10 text-center bg-background min-h-screen min-h-dvh flex flex-col items-center justify-center">
          <div className="max-w-[380px] rounded-[22px] bg-card border border-border p-7">
            <div className="w-12 h-12 rounded-[14px] bg-[var(--danger-soft)] text-danger flex items-center justify-center mx-auto mb-3 text-[22px]">
              !
            </div>
            <h2 className="font-display text-[22px] font-bold text-foreground mb-2">Something went wrong</h2>
            <p className="text-[13.5px] text-muted-foreground mb-5 leading-relaxed">
              Dwellio hit an unexpected error. Reload to restore your workspace.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                window.location.reload();
              }}
              className={`${ui.btnPrimary} w-full`}
            >
              Reload Dwellio
            </button>
          </div>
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
  if (code && typeof sessionStorage !== 'undefined') {
    sessionStorage.setItem('dwellio_pending_invite', code);
  }
  const activeCode =
    code || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('dwellio_pending_invite') || '' : '');
  if (isAuthenticated) {
    return <Navigate to={activeCode ? `/onboarding?code=${encodeURIComponent(activeCode)}` : '/onboarding'} replace />;
  }
  return <Navigate to={activeCode ? `/signup?code=${encodeURIComponent(activeCode)}` : '/signup'} replace />;
}

export default function App() {
  const location = useLocation();
  const isAuthPage = ['/login', '/signup', '/forgot-password', '/reset-password', '/onboarding', '/join'].includes(
    location.pathname
  );

  const routeContent = (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/login" element={<PageTransition><Login /></PageTransition>} />
        <Route path="/signup" element={<PageTransition><Signup /></PageTransition>} />
        <Route path="/forgot-password" element={<PageTransition><ForgotPassword /></PageTransition>} />
        <Route path="/reset-password" element={<PageTransition><ResetPassword /></PageTransition>} />
        <Route path="/join" element={<JoinRedirect />} />

        <Route path="/onboarding" element={<ProtectedRoute><PageTransition><Onboarding /></PageTransition></ProtectedRoute>} />

        <Route path="/" element={<ProtectedRoute><PageTransition><Home /></PageTransition></ProtectedRoute>} />
        <Route path="/expenses" element={<ProtectedRoute><PageTransition><Expenses /></PageTransition></ProtectedRoute>} />
        <Route path="/bills" element={<ProtectedRoute><PageTransition><Bills /></PageTransition></ProtectedRoute>} />
        <Route path="/rent" element={<ProtectedRoute><PageTransition><Rent /></PageTransition></ProtectedRoute>} />
        <Route path="/meals" element={<ProtectedRoute><PageTransition><Meals /></PageTransition></ProtectedRoute>} />
        <Route path="/chores" element={<ProtectedRoute><PageTransition><Chores /></PageTransition></ProtectedRoute>} />
        <Route path="/shopping" element={<ProtectedRoute><PageTransition><Shopping /></PageTransition></ProtectedRoute>} />
        <Route path="/calendar" element={<ProtectedRoute><PageTransition><Calendar /></PageTransition></ProtectedRoute>} />
        <Route path="/people" element={<ProtectedRoute><PageTransition><People /></PageTransition></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><PageTransition><Profile /></PageTransition></ProtectedRoute>} />

        <Route
          path="*"
          element={
            <PageTransition>
              <div className="max-w-[440px] mx-auto text-center py-20 px-6">
                <p className="font-display text-[56px] font-extrabold text-primary leading-none mb-3 tabular-nums">
                  404
                </p>
                <h1 className="font-display text-[22px] font-bold text-foreground mb-2">Page not found</h1>
                <p className="text-[13.5px] text-muted-foreground mb-6 leading-relaxed">
                  The page you&apos;re looking for doesn&apos;t exist or moved.
                </p>
                <Link to="/" className={ui.btnPrimary}>
                  Go home
                </Link>
              </div>
            </PageTransition>
          }
        />
      </Routes>
    </AnimatePresence>
  );

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        {isAuthPage ? routeContent : <AppShell>{routeContent}</AppShell>}
        <InstallPrompt />
      </ErrorBoundary>
    </MotionConfig>
  );
}
