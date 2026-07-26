import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Analysis from './pages/Analysis';
import Dag from './pages/Dag';
import Impact from './pages/Impact';
import Comfort from './pages/Comfort';
import Robustness from './pages/Robustness';
import Report from './pages/Report';
import { Activity, BarChart2, GitMerge, DollarSign, ThermometerSun, ShieldCheck, LogOut, FileText, Sun, Moon } from 'lucide-react';
import './index.css';

const ProtectedRoute = ({ children }) => {
  const { token } = useAuth();
  if (!token) return <Navigate to="/login" replace />;
  return children;
};

const Layout = ({ children }) => {
  const { logout } = useAuth();
  const [theme, setTheme] = React.useState('dark');

  React.useEffect(() => {
    if (theme === 'light') {
      document.body.classList.add('light-mode');
    } else {
      document.body.classList.remove('light-mode');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(t => t === 'dark' ? 'light' : 'dark');
  };

  return (
    <div className="app-container">
      <aside className="glass-panel" style={{ width: '250px', margin: '1rem', padding: '1.5rem', display: 'flex', flexDirection: 'column' }}>
        <h2 className="text-gradient-primary" style={{ marginBottom: '2rem' }}>Eco-Loop</h2>
        <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
            <Activity size={20} className="text-gradient-primary" /> Overview
          </Link>
          <Link to="/impact" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
            <DollarSign size={20} className="text-gradient-primary" /> Financial Impact
          </Link>
          <Link to="/comfort" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
            <ThermometerSun size={20} className="text-gradient-primary" /> Comfort & UX
          </Link>
          <Link to="/robustness" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
            <ShieldCheck size={20} className="text-gradient-primary" /> Diagnostics
          </Link>
          <Link to="/report" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
            <FileText size={20} className="text-gradient-primary" /> Executive Report
          </Link>
          <Link to="/analysis" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
            <BarChart2 size={20} className="text-gradient-primary" /> Analysis (Legacy)
          </Link>
          <Link to="/dag" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
            <GitMerge size={20} className="text-gradient-primary" /> Agent DAG
          </Link>
        </nav>
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <button onClick={toggleTheme} className="btn-primary" style={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', color: 'var(--text-primary)' }}>
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />} Toggle Theme
          </button>
          <button onClick={logout} className="btn-primary" style={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', color: 'var(--text-primary)' }}>
            <LogOut size={18} /> Logout
          </button>
        </div>
      </aside>
      <main style={{ flex: 1, padding: '1rem', overflowY: 'auto' }}>
        {children}
      </main>
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<ProtectedRoute><Layout><Dashboard /></Layout></ProtectedRoute>} />
          <Route path="/impact" element={<ProtectedRoute><Layout><Impact /></Layout></ProtectedRoute>} />
          <Route path="/comfort" element={<ProtectedRoute><Layout><Comfort /></Layout></ProtectedRoute>} />
          <Route path="/robustness" element={<ProtectedRoute><Layout><Robustness /></Layout></ProtectedRoute>} />
          <Route path="/report" element={<ProtectedRoute><Layout><Report /></Layout></ProtectedRoute>} />
          <Route path="/analysis" element={<ProtectedRoute><Layout><Analysis /></Layout></ProtectedRoute>} />
          <Route path="/dag" element={<ProtectedRoute><Layout><Dag /></Layout></ProtectedRoute>} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
