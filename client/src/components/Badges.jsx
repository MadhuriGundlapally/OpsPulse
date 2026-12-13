export const SeverityBadge = ({ value }) => (
  <span className={`badge sev-${value.toLowerCase()}`}>{value}</span>
);

export const StatusBadge = ({ value }) => (
  <span className={`badge st-${value.toLowerCase().replace(' ', '-')}`}>{value}</span>
);

export const formatDate = (iso) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
