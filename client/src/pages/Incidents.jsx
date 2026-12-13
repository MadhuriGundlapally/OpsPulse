import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Filter, Plus, Search, X } from 'lucide-react';
import api, { errorMessage, SEVERITIES, STATUSES } from '../api';
import { SeverityBadge, StatusBadge, formatDate } from '../components/Badges';
import { useAuth } from '../context/AuthContext';

function CreateForm({ users, isAdmin, onCreated, onCancel }) {
  const [form, setForm] = useState({ title: '', description: '', severity: 'Medium', assignedTo: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const body = { ...form };
      if (!body.assignedTo) delete body.assignedTo;
      await api.post('/incidents', body);
      onCreated();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form-modal-backdrop">
      <form className="card create-form" onSubmit={submit}>
        <div className="form-header">
          <div><p className="eyebrow">Incident intake</p><h2>Create new incident</h2></div>
          <button type="button" className="icon-button" onClick={onCancel} aria-label="Close"><X size={18} /></button>
        </div>
        {error && <p className="alert" role="alert">{error}</p>}
        <label>Incident title
          <input name="title" value={form.title} onChange={change} required minLength={3} maxLength={120} placeholder="Brief, descriptive title" />
        </label>
        <label>What is happening?
          <textarea name="description" rows={5} value={form.description} onChange={change} required minLength={10} maxLength={2000} placeholder="Include impact, affected service, and relevant timing…" />
        </label>
        <div className="form-grid">
          <label>Severity
            <select name="severity" value={form.severity} onChange={change}>
              {SEVERITIES.map((severity) => <option key={severity}>{severity}</option>)}
            </select>
          </label>
          {isAdmin && (
            <label>Assign to
              <select name="assignedTo" value={form.assignedTo} onChange={change}>
                <option value="">Unassigned</option>
                {users.filter((user) => user.role === 'Engineer').map((user) => <option key={user._id} value={user._id}>{user.name}</option>)}
              </select>
            </label>
          )}
        </div>
        <div className="form-actions">
          <button type="button" className="btn secondary" onClick={onCancel}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? 'Creating…' : 'Create incident'}</button>
        </div>
      </form>
    </div>
  );
}

export default function Incidents() {
  const { isAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const severity = params.get('severity') || '';
  const assigned = params.get('assigned') || '';
  const urlSearch = params.get('search') || '';
  const page = Number(params.get('page')) || 1;

  const [search, setSearch] = useState(urlSearch);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [users, setUsers] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [reload, setReload] = useState(0);

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (search.trim() !== urlSearch) setParam('search', search.trim());
    }, 350);
    return () => clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    if (isAdmin) api.get('/users').then((response) => setUsers(response.data.users)).catch(() => {});
  }, [isAdmin]);

  useEffect(() => {
    const query = { page, limit: 8 };
    if (status) query.status = status;
    if (severity) query.severity = severity;
    if (assigned) query.assigned = assigned;
    if (urlSearch) query.search = urlSearch;
    setError('');
    api.get('/incidents', { params: query })
      .then((response) => setData(response.data))
      .catch((err) => setError(errorMessage(err)));
  }, [status, severity, assigned, urlSearch, page, reload]);

  const clearFilters = () => setParams(new URLSearchParams());

  return (
    <div className="incidents-page page-enter">
      <header className="page-header">
        <div><p className="eyebrow">Incident workspace</p><h1>Incidents</h1><p>Track response, ownership, and resolution progress.</p></div>
        <button className="btn primary" type="button" onClick={() => setShowForm(true)}><Plus size={17} /> New incident</button>
      </header>

      {showForm && (
        <CreateForm
          users={users}
          isAdmin={isAdmin}
          onCancel={() => setShowForm(false)}
          onCreated={() => { setShowForm(false); setReload((value) => value + 1); }}
        />
      )}

      <section className="card filter-card">
        <div className="search-field">
          <Search size={17} />
          <input type="search" placeholder="Search title or description" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search incidents" />
          {search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search"><X size={15} /></button>}
        </div>
        <div className="filter-selects">
          <Filter size={16} />
          <select value={status} onChange={(event) => setParam('status', event.target.value)} aria-label="Filter by status">
            <option value="">All statuses</option>
            {STATUSES.map((value) => <option key={value}>{value}</option>)}
          </select>
          <select value={severity} onChange={(event) => setParam('severity', event.target.value)} aria-label="Filter by severity">
            <option value="">All severities</option>
            {SEVERITIES.map((value) => <option key={value}>{value}</option>)}
          </select>
          <label className="filter-check">
            <input type="checkbox" checked={assigned === 'me'} onChange={(event) => setParam('assigned', event.target.checked ? 'me' : '')} />
            Assigned to me
          </label>
          {(status || severity || assigned || urlSearch) && <button className="clear-filter" type="button" onClick={clearFilters}>Clear</button>}
        </div>
      </section>

      {error && <p className="alert" role="alert">{error}</p>}
      {!data && !error && <div className="card loading-state">Loading incidents…</div>}

      {data && (
        <section className="card incidents-table-card">
          {data.incidents.length === 0 ? (
            <div className="empty-state"><Search size={22} /><strong>No incidents found</strong><span>Try changing or clearing the active filters.</span></div>
          ) : (
            <div className="table-scroll">
              <table className="data-table incident-table">
                <thead>
                  <tr><th>Incident</th><th>Severity</th><th>Status</th><th>Assigned to</th><th>Created</th><th /></tr>
                </thead>
                <tbody>
                  {data.incidents.map((incident) => (
                    <tr key={incident._id}>
                      <td>
                        <Link className="incident-link" to={`/incidents/${incident._id}`}>
                          <span>{incident.shortId}</span>
                          <strong>{incident.title}</strong>
                        </Link>
                      </td>
                      <td><SeverityBadge value={incident.severity} /></td>
                      <td><StatusBadge value={incident.status} /></td>
                      <td>
                        {incident.assignedTo
                          ? <span className="assignee"><i>{incident.assignedTo.name.charAt(0).toUpperCase()}</i>{incident.assignedTo.name}</span>
                          : <span className="muted">Unassigned</span>}
                      </td>
                      <td className="date-cell">{formatDate(incident.createdAt)}</td>
                      <td><Link className="row-action" to={`/incidents/${incident._id}`} aria-label={`Open ${incident.title}`}><ChevronRight size={17} /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {data.pages > 1 && (
            <footer className="table-footer">
              <span>Page {data.page} of {data.pages} · {data.total} incidents</span>
              <div>
                <button className="pagination-button" disabled={page <= 1} onClick={() => setParam('page', String(page - 1))}><ChevronLeft size={16} /> Previous</button>
                <button className="pagination-button" disabled={page >= data.pages} onClick={() => setParam('page', String(page + 1))}>Next <ChevronRight size={16} /></button>
              </div>
            </footer>
          )}
        </section>
      )}
    </div>
  );
}
