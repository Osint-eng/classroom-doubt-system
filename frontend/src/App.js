import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Header from './components/Header';
import Login from './pages/Login';
import Register from './pages/Register';
import QuestionList from './pages/QuestionList';
import QuestionDetail from './pages/QuestionDetail';
import AskQuestion from './pages/AskQuestion';

function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading loading-screen">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="loading loading-screen">Loading…</div>;
  }

  return (
    <div className="app-shell">
      {user && <Header />}
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
        <Route path="/register" element={user ? <Navigate to="/" replace /> : <Register />} />
        <Route
          path="/"
          element={
            <PrivateRoute>
              <main className="main">
                <QuestionList />
              </main>
            </PrivateRoute>
          }
        />
        <Route
          path="/ask"
          element={
            <PrivateRoute>
              {user?.role === 'student' ? (
                <main className="main">
                  <AskQuestion />
                </main>
              ) : (
                <Navigate to="/" replace />
              )}
            </PrivateRoute>
          }
        />
        <Route
          path="/q/:id"
          element={
            <PrivateRoute>
              <main className="main">
                <QuestionDetail />
              </main>
            </PrivateRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
