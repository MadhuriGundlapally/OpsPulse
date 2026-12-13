require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');

const PORT = Number(process.env.PORT) || 5000;
const { MONGO_URI, JWT_SECRET } = process.env;

if (!MONGO_URI) {
  console.error('Missing MONGO_URI. Configure server/.env before starting OpsPulse.');
  process.exit(1);
}

if (!JWT_SECRET || JWT_SECRET.length < 32 || JWT_SECRET.startsWith('CHANGE_ME_') || JWT_SECRET === 'replace-with-a-long-random-string') {
  console.error('JWT_SECRET must be a unique random value of at least 32 characters. Update server/.env.');
  process.exit(1);
}

if (!/^mongodb(\+srv)?:\/\//.test(MONGO_URI)) {
  console.error('MONGO_URI must be a valid MongoDB connection string.');
  process.exit(1);
}

connectDB(MONGO_URI)
  .then(() => {
    const server = app.listen(PORT, () => {
      console.log(`OpsPulse API running at http://localhost:${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/api/health`);
    });

    const shutdown = (signal) => {
      console.log(`${signal} received. Shutting down OpsPulse...`);
      server.close(() => {
        const mongoose = require('mongoose');
        mongoose.disconnect().finally(() => process.exit(0));
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  })
  .catch((err) => {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  });
