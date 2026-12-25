import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : '?';

  return (
    <header className="header">
      <div className="header-inner">
        <Link to="/" className="logo">
          <span className="logo-mark">D</span>
          Classroom Doubts
        </Link>

        <nav className="nav">
          <NavLink to="/" end className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            Questions
          </NavLink>
          {user?.role === 'student' && (
            <NavLink to="/ask" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              Ask
            </NavLink>
          )}

          <div
            className="user-chip"
            title={`${user?.name} · ${user?.role}${typeof user?.reputation === 'number' ? ` · ${user.reputation} rep` : ''}`}
          >
            <span className="avatar">{initials}</span>
            <span>{user?.name?.split(' ')[0]}</span>
            {typeof user?.reputation === 'number' && (
              <span className="user-rep">{user.reputation} rep</span>
            )}
          </div>

          <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
            Sign out
          </button>
        </nav>
      </div>
    </header>
  );
}
