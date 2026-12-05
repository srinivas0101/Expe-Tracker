import { type ReactNode } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { FinanceProvider } from './context/FinanceContext';
import { useFinance } from './context/useFinance';
import LoadingScreen from './Components/LoadingScreen';
import LandingPage from './Pages/LoginPage';
import Dashboard from './Pages/Dashboard';
import SourcesPage from './Pages/SourcesPage';
import HistoryPage from './Pages/HistoryPage';
import AnalyticsPage from './Pages/AnalyticsPage';
import ProfilePage from './Pages/ProfilePage';

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isAuthChecking } = useFinance();

  if (isAuthChecking) return <LoadingScreen message="Verifying your session..." />;
  if (!isAuthenticated) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isAuthChecking } = useFinance();

  if (isAuthChecking) return <LoadingScreen message="Verifying your session..." />;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <PublicOnlyRoute>
            <LandingPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/sources"
        element={
          <ProtectedRoute>
            <SourcesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/history"
        element={
          <ProtectedRoute>
            <HistoryPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/stats"
        element={
          <ProtectedRoute>
            <AnalyticsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <FinanceProvider>
      <Router>
        <AppRoutes />
      </Router>
    </FinanceProvider>
  );
}

export default App;
