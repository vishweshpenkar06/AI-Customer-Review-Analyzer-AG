import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ReviewProvider } from './context/ReviewContext';
import { ThemeProvider } from './context/ThemeContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { injectResponsiveStyles } from './styles/responsive';

import Sidebar from './components/Layout/Sidebar';
import Header  from './components/Layout/Header';
import MobileNav from './components/Layout/MobileNav';

// Lazy-loaded pages for code splitting
const Landing           = lazy(() => import('./pages/Landing'));
const Login             = lazy(() => import('./pages/Login'));
const Signup            = lazy(() => import('./pages/Signup'));
const ForgotPassword    = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword     = lazy(() => import('./pages/ResetPassword'));
const Onboarding        = lazy(() => import('./pages/Onboarding'));
const Dashboard         = lazy(() => import('./pages/Dashboard'));
const Home              = lazy(() => import('./pages/Home'));
const Replies           = lazy(() => import('./pages/Replies'));
const Causes            = lazy(() => import('./pages/Causes'));
const UploadReviews     = lazy(() => import('./pages/UploadReviews'));
const ReviewExplorer    = lazy(() => import('./pages/ReviewExplorer'));
const Trends            = lazy(() => import('./pages/Trends'));
const AutoResponder     = lazy(() => import('./pages/AutoResponder'));
const ReviewChat        = lazy(() => import('./pages/ReviewChat'));
const Reports           = lazy(() => import('./pages/Reports'));
const Settings          = lazy(() => import('./pages/Settings'));
const ResponseGenerator = lazy(() => import('./pages/ResponseGenerator'));
const CustomAnalysis    = lazy(() => import('./pages/CustomAnalysis'));

// Page-level loading fallback
function PageLoader() {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      height: '60vh', width: '100%',
    }}>
      <div style={{ textAlign: 'center' }}>
        <div className="spinner" style={{ margin: '0 auto 16px' }} />
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Loading...</p>
      </div>
    </div>
  );
}

// Authenticated app shell with sidebar + header
function AppShell({ children }) {
  return (
    <div className="app-layout">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <Sidebar/>
      <div className="main-content">
        <Header/>
        <main id="main-content" role="main" style={{ padding: '0' }}>
          <Suspense fallback={<PageLoader />}>
            {children}
          </Suspense>
        </main>
      </div>
      <MobileNav/>
    </div>
  );
}

// Protect routes — redirect to /login if not authenticated
function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  return user ? children : <Navigate to="/login" replace/>;
}

// Redirect logged-in users away from auth pages; new accounts go finish onboarding
function PublicOnlyRoute({ children }) {
  const { user } = useAuth();
  return user ? <Navigate to={user.onboardingComplete ? '/home' : '/onboarding'} replace/> : children;
}

function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Public */}
        <Route path="/" element={<Landing/>}/>
        <Route path="/login"  element={<PublicOnlyRoute><Login/></PublicOnlyRoute>}/>
        <Route path="/signup" element={<PublicOnlyRoute><Signup/></PublicOnlyRoute>}/>
        <Route path="/forgot-password" element={<PublicOnlyRoute><ForgotPassword/></PublicOnlyRoute>}/>
        <Route path="/reset-password/:token" element={<PublicOnlyRoute><ResetPassword/></PublicOnlyRoute>}/>
        <Route path="/onboarding" element={<PrivateRoute><Onboarding/></PrivateRoute>}/>

        {/* Protected App */}
        <Route path="/home"      element={<PrivateRoute><AppShell><Home/></AppShell></PrivateRoute>}/>
        <Route path="/dashboard" element={<PrivateRoute><AppShell><Dashboard/></AppShell></PrivateRoute>}/>
        <Route path="/replies"   element={<PrivateRoute><AppShell><Replies/></AppShell></PrivateRoute>}/>
        <Route path="/causes"    element={<PrivateRoute><AppShell><Causes/></AppShell></PrivateRoute>}/>
        <Route path="/upload"    element={<PrivateRoute><AppShell><UploadReviews/></AppShell></PrivateRoute>}/>
        <Route path="/explore"   element={<PrivateRoute><AppShell><ReviewExplorer/></AppShell></PrivateRoute>}/>
        <Route path="/trends"    element={<PrivateRoute><AppShell><Trends/></AppShell></PrivateRoute>}/>
        <Route path="/chat"      element={<PrivateRoute><AppShell><ReviewChat/></AppShell></PrivateRoute>}/>
        <Route path="/respond"   element={<PrivateRoute><AppShell><AutoResponder/></AppShell></PrivateRoute>}/>
        <Route path="/generate"  element={<PrivateRoute><AppShell><ResponseGenerator/></AppShell></PrivateRoute>}/>
        <Route path="/analyze"   element={<PrivateRoute><AppShell><CustomAnalysis/></AppShell></PrivateRoute>}/>
        <Route path="/reports"   element={<PrivateRoute><AppShell><Reports/></AppShell></PrivateRoute>}/>
        <Route path="/settings"  element={<PrivateRoute><AppShell><Settings/></AppShell></PrivateRoute>}/>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace/>}/>
      </Routes>
    </Suspense>
  );
}

export default function App() {
  // Inject responsive styles on mount
  useEffect(() => {
    injectResponsiveStyles();
  }, []);

  return (
    <BrowserRouter>
      <ErrorBoundary>
        <ThemeProvider>
          <AuthProvider>
            <ReviewProvider>
              <AppRoutes/>
              <Toaster
                position="top-right"
                toastOptions={{
                  style: {
                    background: 'var(--paper-raised)',
                    color: 'var(--text)',
                    border: '1px solid var(--border)',
                    boxShadow: 'var(--shadow-lg)',
                    borderRadius: '12px',
                    fontSize: '0.875rem',
                  },
                  success: { iconTheme: { primary: '#0d9488', secondary: '#fff' } },
                  error:   { iconTheme: { primary: '#e11d48', secondary: '#fff' } },
                }}
              />
            </ReviewProvider>
          </AuthProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
