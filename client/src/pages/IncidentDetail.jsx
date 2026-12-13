import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Trash2, UserRound } from 'lucide-react';
import api, { errorMessage, SEVERITIES, TRANSITIONS } from '../api';
import { SeverityBadge, StatusBadge, formatDate } from '../components/Badges';
import { useAuth } from '../context/AuthContext';

const toForm = (incident) => ({
  title: incident.title,
  description: incident.description,
  severity: incident.severity,
  status: incident.status,
  assignedTo: incident.assignedTo?._id || '',
  resolutionNotes: incident.resolutionNotes || '',
});

function describe(activity) {
  const who = activity.user?.name || 'Someone';
  switch (activity.action) {
    case 'created': return `${who} created this incident (${activity.newValue})`;
    case 'assigned': return `${who} changed the assignee from ${activity.oldValue} to ${activity.newValue}`;
    case 'severity_changed': return `${who} changed severity from ${activity.oldValue} to ${activity.newValue}`;
    case 'status_changed': return `${who} moved status from ${activity.oldValue} to ${activity.newValue}`;
    case 'resolved': return `${who} resolved this incident`;
    case 'details_updated': return `${who} updated the ${activity.newValue || 'incident details'}`;
    default: return `${who} updated this incident`;
  }
}

export default function IncidentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const [incident, setIncident] = useState(null);
  const [activities, setActivities] = useState([]);
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  const loadActivities = () =>
    api.get(`/incidents/${id}/activities`).then((response) => setActivities(response.data.activities));

  useEffect(() => {
    Promise.all([api.get(`/incidents/${id}`), loadActivities()])
      .then(([response]) => {
        setIncident(response.data.incident);
        setForm(toForm(response.data.incident));
      })
      .catch((err) => setError(errorMessage(err)));
    if (isAdmin) api.get('/users').then((response) => setUsers(response.data.users.filter((item) => item.role === 'Engineer'))).catch(() => {});
  }, [id, isAdmin]);

  if (error && !incident) {
    return <div className="detail-error"><p className="alert">{error}</p><Link className="text-link" to="/incidents"><ArrowLeft size={16} /> Back to incidents</Link></div>;
  }
  if (!incident || !form) return <p className="state">Loading incident…</p>;

  const canEdit = isAdmin || incident.assignedTo?._id === user._id;
  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  const save = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (form.status === 'Resolved' && !form.resolutionNotes.trim()) {
      setError('Resolution notes are required before resolving this incident.');
      return;
    }

    const changes = {};
    Object.keys(form).forEach((key) => {
      if (key === 'assignedTo' && !isAdmin) return;
      const current = key === 'assignedTo' ? incident.assignedTo?._id || '' : incident[key] ?? '';
      if (form[key] !== current) changes[key] = form[key];
    });
    if (!Object.keys(changes).length) {
      setNotice('There are no changes to save.');
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.put(`/incidents/${id}`, changes);
      setIncident(data.incident);
      setForm(toForm(data.incident));
      await loadActivities();
      setNotice(data.warning || 'Changes saved.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('Delete this incident and its whole history? This cannot be undone.')) return;
    try {
      await api.delete(`/incidents/${id}`);
      navigate('/incidents');
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const statusOptions = [incident.status, ...TRANSITIONS[incident.status]];

  return (
    <div className="detail-page page-enter">
      <Link className="back-link" to="/incidents"><ArrowLeft size={16} /> Back to incidents</Link>

      <header className={`detail-hero severity-border-${incident.severity.toLowerCase()}`}>
        <div>
          <span className="detail-id">{incident.shortId}</span>
          <h1>{incident.title}</h1>
          <div className="detail-badges"><SeverityBadge value={incident.severity} /><StatusBadge value={incident.status} /></div>
        </div>
        <div className="detail-meta">
          <span><UserRound size={15} /> Owner</span>
          <strong>{incident.assignedTo?.name || 'Unassigned'}</strong>
          <small>Opened {formatDate(incident.createdAt)}</small>
        </div>
      </header>

      {error && <p className="alert" role="alert">{error}</p>}
      {notice && <p className="notice" role="status">{notice}</p>}

      <div className="detail-grid">
        <section className="card detail-form-card">
          <div className="card-header">
            <div><p className="eyebrow">Incident record</p><h2>{canEdit ? 'Update incident' : 'Incident details'}</h2></div>
          </div>
          {!canEdit && <p className="permission-note">Only an Admin or the assigned engineer can edit this incident.</p>}
          <form className="detail-form" onSubmit={save}>
            <label>Title
              <input name="title" value={form.title} onChange={change} disabled={!canEdit} minLength={3} maxLength={120} />
            </label>
            <label>Description
              <textarea name="description" rows={5} value={form.description} onChange={change} disabled={!canEdit} minLength={10} maxLength={2000} />
            </label>
            <div className="form-grid">
              <label>Severity
                <select name="severity" value={form.severity} onChange={change} disabled={!canEdit}>
                  {SEVERITIES.map((severity) => <option key={severity}>{severity}</option>)}
                </select>
              </label>
              <label>Status
                <select name="status" value={form.status} onChange={change} disabled={!canEdit}>
                  {statusOptions.map((status) => <option key={status}>{status}</option>)}
                </select>
              </label>
            </div>
            {isAdmin && (
              <label>Assignee
                <select name="assignedTo" value={form.assignedTo} onChange={change}>
                  <option value="">Unassigned</option>
                  {users.map((engineer) => <option key={engineer._id} value={engineer._id}>{engineer.name}</option>)}
                </select>
              </label>
            )}
            <label>Resolution notes
              <textarea name="resolutionNotes" rows={4} value={form.resolutionNotes} onChange={change} disabled={!canEdit} placeholder="Required before the incident can be resolved" />
            </label>
            {canEdit && (
              <div className="detail-actions">
                {isAdmin && <button type="button" className="btn danger" onClick={remove}><Trash2 size={16} /> Delete</button>}
                <button className="btn primary" disabled={saving}><Save size={16} /> {saving ? 'Saving…' : 'Save changes'}</button>
              </div>
            )}
          </form>
        </section>

        <aside className="card history-card">
          <div className="card-header"><div><p className="eyebrow">Audit trail</p><h2>History</h2></div></div>
          {activities.length === 0 ? (
            <p className="empty-state">No history recorded for this incident.</p>
          ) : (
            <ol className="timeline">
              {activities.map((activity) => (
                <li key={activity._id}>
                  <span className="timeline-node" />
                  <div><strong>{describe(activity)}</strong><time>{formatDate(activity.timestamp)}</time></div>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
    </div>
  );
}
