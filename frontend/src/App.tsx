import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { JobsProvider } from './context/JobsContext';
import { ResumesProvider } from './context/ResumesContext';
import { MatchingProvider, RankingProvider, ATSProvider } from './context/MatchingContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';

// Pages
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import Dashboard from './pages/Dashboard';

import './App.css';

function App() {
  return (
    <Router>
      <ThemeProvider>
        <AuthProvider>
          <JobsProvider>
            <ResumesProvider>
              <MatchingProvider>
                <RankingProvider>
                  <ATSProvider>
                    <Routes>
                    {/* Public Routes */}
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />

                    {/* Protected Routes */}
                    <Route
                      path="/dashboard/*"
                      element={
                        <ProtectedRoute>
                          <Dashboard />
                        </ProtectedRoute>
                      }
                    />

                    {/* Root redirect */}
                    <Route path="/" element={<Navigate to="/dashboard/jobs" replace />} />
                    <Route path="*" element={<Navigate to="/dashboard/jobs" replace />} />
                  </Routes>
                </ATSProvider>
              </RankingProvider>
            </MatchingProvider>
          </ResumesProvider>
        </JobsProvider>
      </AuthProvider>
      </ThemeProvider>
    </Router>
  );
}

export default App;