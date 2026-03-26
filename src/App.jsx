import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ReviewProvider } from './context/ReviewContext';

import Sidebar from './components/Layout/Sidebar';
import Header  from './components/Layout/Header';

import Landing           from './pages/Landing';
import Login             from './pages/Login';
import Signup            from './pages/Signup';
import Onboarding        from './pages/Onboarding';
import Dashboard         from './pages/Dashboard';
import UploadReviews     from './pages/UploadReviews';
import ReviewExplorer    from './pages/ReviewExplorer';
import Trends            from './pages/Trends';
import ResponseGenerator from './pages/ResponseGenerator';
import Reports           from './pages/Reports';
import Settings          from './pages/Settings';

// Authenticated app shell with sidebar + header
function AppShell({ children }) {
  return (
    <div className="app-layout">
      <Sidebar/>
      <div className="main-content">
        <Header/>
        <main style={{ padding: '0' }}>
          {children}
        </main>
      </div>
    </div>
  );
}

// Protect routes — redirect to /login if not authenticated
function PrivateRoute({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace/>;
}

// Redirect logged-in users away from auth pages
function PublicOnlyRoute({ children }) {
  const { user } = useAuth();
  return user ? <Navigate to="/dashboard" replace/> : children;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Landing/>}/>
      <Route path="/login"  element={<PublicOnlyRoute><Login/></PublicOnlyRoute>}/>
      <Route path="/signup" element={<PublicOnlyRoute><Signup/></PublicOnlyRoute>}/>
      <Route path="/onboarding" element={<PrivateRoute><Onboarding/></PrivateRoute>}/>

      {/* Protected App */}
      <Route path="/dashboard" element={<PrivateRoute><AppShell><Dashboard/></AppShell></PrivateRoute>}/>
      <Route path="/upload"    element={<PrivateRoute><AppShell><UploadReviews/></AppShell></PrivateRoute>}/>
      <Route path="/reviews"   element={<PrivateRoute><AppShell><ReviewExplorer/></AppShell></PrivateRoute>}/>
      <Route path="/trends"    element={<PrivateRoute><AppShell><Trends/></AppShell></PrivateRoute>}/>
      <Route path="/responses" element={<PrivateRoute><AppShell><ResponseGenerator/></AppShell></PrivateRoute>}/>
      <Route path="/reports"   element={<PrivateRoute><AppShell><Reports/></AppShell></PrivateRoute>}/>
      <Route path="/settings"  element={<PrivateRoute><AppShell><Settings/></AppShell></PrivateRoute>}/>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ReviewProvider>
          <AppRoutes/>
          <Toaster
            position="top-right"
            toastOptions={{
              style: {
                background: '#1A2235',
                color: '#F1F5F9',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '10px',
                fontSize: '0.875rem',
              },
              success: { iconTheme: { primary: '#10B981', secondary: '#fff' } },
              error:   { iconTheme: { primary: '#F43F5E', secondary: '#fff' } },
            }}
          />
        </ReviewProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
