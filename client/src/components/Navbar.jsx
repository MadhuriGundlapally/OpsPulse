import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Activity, LayoutDashboard, ListChecks, LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  if (!user) return null;

  return (
    <>
      <button className="mobile-menu-button" type="button" onClick={() => setOpen(true)} aria-label="Open navigation">
        <Menu size={20} />
      </button>
      {open && <button className="sidebar-overlay" type="button" aria-label="Close navigation" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <span className="brand-mark"><Activity size={21} /></span>
          <div><strong>OpsPulse</strong><span>Incident Command</span></div>
          <button className="sidebar-close" type="button" onClick={() => setOpen(false)} aria-label="Close navigation"><X size={18} /></button>
        </div>
        <nav className="sidebar-nav" aria-label="Primary navigation">
          <span className="nav-label">Workspace</span>
          <NavLink to="/" end onClick={() => setOpen(false)}><LayoutDashboard size={18} />Dashboard</NavLink>
          <NavLink to="/incidents" onClick={() => setOpen(false)}><ListChecks size={18} />Incidents</NavLink>
        </nav>
        <div className="sidebar-user">
          <div className="avatar">{user.name?.charAt(0).toUpperCase()}</div>
          <div className="user-copy"><strong>{user.name}</strong><span><ShieldCheck size={12} /> {user.role}</span></div>
          <button type="button" onClick={() => { logout(); navigate('/login'); }} aria-label="Log out" title="Log out"><LogOut size={17} /></button>
        </div>
      </aside>
    </>
  );
}
