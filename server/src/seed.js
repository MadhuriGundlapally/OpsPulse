// Wipes the database and loads demo data. Demo credentials are printed at the end.
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Incident = require('./models/Incident');
const Activity = require('./models/Activity');

(async () => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo seeding is disabled in production.');
  }
  if (process.env.ALLOW_DEMO_SEED !== 'true') {
    throw new Error(
      'Seeding clears users, incidents and activities. Set ALLOW_DEMO_SEED=true in server/.env only for a disposable development database.'
    );
  }
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is missing from server/.env');

  await mongoose.connect(process.env.MONGO_URI);
  await Promise.all([User.deleteMany({}), Incident.deleteMany({}), Activity.deleteMany({})]);

  const admin = await User.create({ name: 'Demo Admin', email: 'admin@opspulse.dev', password: 'Admin@1234', role: 'Admin' });
  const eng = await User.create({ name: 'Demo Engineer', email: 'engineer@opspulse.dev', password: 'Engineer@1234', role: 'Engineer' });

  const samples = [
    ['Checkout API returning 500 errors', 'Payment service pods are crash-looping after the 14:05 deploy. Error rate above 40%.', 'Critical', 'In Progress', eng],
    ['Database CPU above 90%', 'Primary MongoDB node CPU has stayed above 90% for 20 minutes during the nightly batch job.', 'High', 'Open', null],
    ['SSL certificate expires in 5 days', 'The certificate for api.example.com expires soon and auto-renewal failed last night.', 'Medium', 'Open', eng],
    ['Slow image loading on homepage', 'CDN cache hit ratio dropped from 95% to 60% since this morning.', 'Low', 'Resolved', eng],
    ['Disk usage 85% on log server', 'Log rotation stopped working on logs-01. Disk will fill within two days.', 'High', 'In Progress', eng],
  ];

  for (const [title, description, severity, status, assignee] of samples) {
    const incident = await Incident.create({
      title, description, severity, status,
      createdBy: admin._id,
      assignedTo: assignee ? assignee._id : null,
      resolutionNotes: status === 'Resolved' ? 'Purged the CDN cache and fixed the cache-control headers.' : '',
    });
    const history = [{ action: 'created', newValue: `${severity} severity`, user: admin._id }];
    if (assignee) history.push({ action: 'assigned', oldValue: 'Unassigned', newValue: assignee.name, user: admin._id });
    if (status !== 'Open') history.push({ action: 'status_changed', oldValue: 'Open', newValue: 'In Progress', user: assignee ? assignee._id : admin._id });
    if (status === 'Resolved') history.push({ action: 'resolved', oldValue: 'In Progress', newValue: 'Resolved', user: eng._id });
    await Activity.insertMany(history.map((h) => ({ incident: incident._id, ...h })));
  }

  console.log('Seed complete. Demo logins (for local use only):');
  console.log('  Admin:    admin@opspulse.dev    / Admin@1234');
  console.log('  Engineer: engineer@opspulse.dev / Engineer@1234');
  await mongoose.disconnect();
})().catch(async (err) => {
  console.error('Demo seed failed:', err.message);
  try { await mongoose.disconnect(); } catch (_) {}
  process.exit(1);
});
