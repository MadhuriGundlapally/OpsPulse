import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../api';
import { Activity, ArrowRight, CheckCircle2, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react';

export default function AuthPage({ mode }) {
  const isLogin = mode === 'login';
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (isLogin) await login(form.email, form.password);
      else await register(form.name, form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-layout">
      <section className="auth-brand-panel">
        <div className="auth-brand">
          <span className="brand-mark"><Activity size={22} /></span>
          <strong>OpsPulse</strong>
        </div>
        <div className="auth-hero">
          <span className="auth-kicker"><ShieldCheck size={15} /> Incident command center</span>
          <h1>Keep every incident under control.</h1>
          <p>Coordinate response, ownership, and resolution from one professional operations workspace.</p>
          <ul>
            <li><CheckCircle2 size={16} /> Centralized incident tracking</li>
            <li><CheckCircle2 size={16} /> Clear team ownership</li>
            <li><CheckCircle2 size={16} /> Complete audit history</li>
          </ul>
        </div>
        <p className="auth-footer">Operational visibility for modern engineering teams.</p>
      </section>

      <main className="auth-form-panel">
        <div className="auth-mobile-brand"><span className="brand-mark"><Activity size={20} /></span><strong>OpsPulse</strong></div>
        <form className="auth-form" onSubmit={submit}>
          <div className="auth-form-heading">
            <p className="eyebrow">{isLogin ? 'Welcome back' : 'Get started'}</p>
            <h2>{isLogin ? 'Sign in to OpsPulse' : 'Create your account'}</h2>
            <p>{isLogin ? 'Enter your credentials to open the workspace.' : 'Create an Engineer account to start managing incidents.'}</p>
          </div>
          {error && <p className="alert" role="alert">{error}</p>}
          {!isLogin && (
            <label>
              Full name
              <span className="input-with-icon"><UserRound size={16} /><input name="name" value={form.name} onChange={change} required minLength={2} maxLength={60} placeholder="Your name" /></span>
            </label>
          )}
          <label>
            Email address
            <span className="input-with-icon"><Mail size={16} /><input type="email" name="email" value={form.email} onChange={change} required placeholder="you@company.com" /></span>
          </label>
          <label>
            Password
            <span className="input-with-icon"><LockKeyhole size={16} /><input type="password" name="password" value={form.password} onChange={change} required minLength={isLogin ? 1 : 8} placeholder={isLogin ? 'Enter password' : 'At least 8 characters'} /></span>
          </label>
          {!isLogin && <p className="auth-hint">Use at least 8 characters.</p>}
          <button className="btn auth-submit" disabled={busy}>
            {busy ? 'Please wait…' : isLogin ? 'Sign in' : 'Create account'}
            {!busy && <ArrowRight size={17} />}
          </button>
          <p className="auth-switch">
            {isLogin ? <>New to OpsPulse? <Link to="/register">Create an account</Link></> : <>Already registered? <Link to="/login">Sign in</Link></>}
          </p>
        </form>
      </main>
    </div>
  );
}
