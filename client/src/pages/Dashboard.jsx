import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, AlertTriangle, CheckCircle2, ChevronRight, CircleDot,
  Clock3, Layers, Loader, Plus, Siren
} from 'lucide-react';
import api, { errorMessage, SEVERITIES } from '../api';
import { SeverityBadge, StatusBadge, formatDate } from '../components/Badges';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [critical, setCritical] = useState([]);
  const [activities, setActivities] = useState([]);
  const [error, setError] = useState('');
  const { user } = useAuth();

  useEffect(() => {
    Promise.all([
      api.get('/dashboard/stats'),
      api.get('/incidents', { params: { page: 1, limit: 8 } }),
      api.get('/incidents', { params: { page: 1, limit: 3, severity: 'Critical' } }),
      api.get('/dashboard/recent-activity'),
    ])
      .then(([statsRes, incidentRes, criticalRes, activityRes]) => {
        setStats(statsRes.data);
        setRecent(incidentRes.data.incidents);
        setCritical(criticalRes.data.incidents);
        setActivities(activityRes.data.activities.map((activity) => ({
          ...activity,
          incidentTitle: activity.incident?.title || 'Incident',
          incidentId: activity.incident?._id,
        })));
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <p className="alert">{error}</p>;
  if (!stats) return <p className="state">Loading dashboard…</p>;

  const total = stats.total || 0;
  const statusSegments = [
    { name: 'Open', value: stats.byStatus.Open, color: '#f59e0b' },
    { name: 'In Progress', value: stats.byStatus['In Progress'], color: '#3b82f6' },
    { name: 'Resolved', value: stats.byStatus.Resolved, color: '#14b8a6' },
  ];
  let cursor = 0;
  const gradient = total
    ? statusSegments.map((item) => {
        const start = cursor;
        cursor += (item.value / total) * 360;
        return `${item.color} ${start}deg ${cursor}deg`;
      }).join(', ')
    : '#e5eaf0 0deg 360deg';
  return (
    <div className="dashboard-page page-enter">
      <header className="page-header">
        <div>
          <p className="eyebrow">Operations overview</p>
          <h1>Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, {user?.name?.split(' ')[0]}</h1>
          <p>Monitor incident health and operational response.</p>
        </div>
        <Link className="btn primary" to="/incidents"><Plus size={17} /> Create incident</Link>
      </header>

      <section className="kpi-grid" aria-label="Incident KPIs">
        <Link className="kpi-card" to="/incidents">
          <span className="kpi-icon blue"><Layers size={20} /></span>
          <div><p>Total incidents</p><strong>{stats.total}</strong></div>
          <ChevronRight className="kpi-arrow" size={18} />
        </Link>
        <Link className="kpi-card" to="/incidents?status=Open">
          <span className="kpi-icon amber"><CircleDot size={20} /></span>
          <div><p>Open</p><strong>{stats.byStatus.Open}</strong></div>
          <ChevronRight className="kpi-arrow" size={18} />
        </Link>
        <Link className="kpi-card" to="/incidents?status=In%20Progress">
          <span className="kpi-icon blue"><Loader size={20} /></span>
          <div><p>In progress</p><strong>{stats.byStatus['In Progress']}</strong></div>
          <ChevronRight className="kpi-arrow" size={18} />
        </Link>
        <Link className="kpi-card" to="/incidents?status=Resolved">
          <span className="kpi-icon teal"><CheckCircle2 size={20} /></span>
          <div><p>Resolved</p><strong>{stats.byStatus.Resolved}</strong></div>
          <ChevronRight className="kpi-arrow" size={18} />
        </Link>
      </section>

      {critical.length > 0 && (
        <section className="critical-strip">
          <div className="critical-label"><Siren size={18} /><span>Critical attention</span></div>
          <div className="critical-items">
            {critical.slice(0, 3).map((incident) => (
              <Link key={incident._id} to={`/incidents/${incident._id}`}>
                <span className="critical-dot" />
                <strong>{incident.shortId}</strong>
                <span>{incident.title}</span>
                <ChevronRight size={15} />
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="dashboard-grid">
        <article className="card severity-card">
          <div className="card-header"><div><p className="eyebrow">Distribution</p><h2>Severity</h2></div></div>
          <div className="severity-bars">
            {SEVERITIES.slice().reverse().map((severity) => {
              const value = stats.bySeverity[severity];
              const width = total ? Math.max((value / total) * 100, value ? 5 : 0) : 0;
              return (
                <Link key={severity} to={`/incidents?severity=${severity}`} className="severity-row">
                  <div><span className={`severity-dot dot-${severity.toLowerCase()}`} />{severity}</div>
                  <div className="bar-track"><span className={`bar-${severity.toLowerCase()}`} style={{ width: `${width}%` }} /></div>
                  <strong>{value}</strong>
                </Link>
              );
            })}
          </div>
        </article>

        <article className="card status-card">
          <div className="card-header"><div><p className="eyebrow">Workflow</p><h2>Status distribution</h2></div></div>
          <div className="status-chart-wrap">
            <div className="donut" style={{ background: `conic-gradient(${gradient})` }}>
              <div><strong>{total}</strong><span>Total</span></div>
            </div>
            <div className="chart-legend">
              {statusSegments.map((item) => (
                <Link key={item.name} to={`/incidents?status=${encodeURIComponent(item.name)}`}>
                  <span style={{ background: item.color }} />{item.name}<strong>{item.value}</strong>
                </Link>
              ))}
            </div>
          </div>
        </article>
      </section>

      <section className="dashboard-grid bottom-grid">
        <article className="card table-card">
          <div className="card-header">
            <div><p className="eyebrow">Latest updates</p><h2>Recent incidents</h2></div>
            <Link className="text-link" to="/incidents">View all <ChevronRight size={15} /></Link>
          </div>
          {recent.length === 0 ? (
            <p className="empty-state">No incidents have been recorded yet.</p>
          ) : (
            <div className="table-scroll">
              <table className="data-table dashboard-table">
                <thead><tr><th>Incident</th><th>Severity</th><th>Status</th><th>Owner</th></tr></thead>
                <tbody>
                  {recent.slice(0, 5).map((incident) => (
                    <tr key={incident._id}>
                      <td><Link className="incident-link" to={`/incidents/${incident._id}`}><span>{incident.shortId}</span><strong>{incident.title}</strong></Link></td>
                      <td><SeverityBadge value={incident.severity} /></td>
                      <td><StatusBadge value={incident.status} /></td>
                      <td>{incident.assignedTo?.name || <span className="muted">Unassigned</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>

        <article className="card activity-card">
          <div className="card-header"><div><p className="eyebrow">Audit stream</p><h2>Recent activity</h2></div></div>
          {activities.length === 0 ? (
            <p className="empty-state"><Activity size={20} /> No recent activity</p>
          ) : (
            <div className="activity-feed">
              {activities.map((activity) => (
                <Link key={activity._id} to={`/incidents/${activity.incidentId}`}>
                  <span className="activity-icon"><AlertTriangle size={15} /></span>
                  <div>
                    <strong>{activity.user?.name || 'User'}</strong>
                    <p>{activity.action.replace('_', ' ')}</p>
                    <span>{activity.incidentTitle}</span>
                  </div>
                  <time><Clock3 size={12} />{formatDate(activity.timestamp)}</time>
                </Link>
              ))}
            </div>
          )}
        </article>
      </section>
    </div>
  );
}
