const request = require('supertest');
const app = require('../../src/app');
const User = require('../../src/models/User');

// Creates a user directly in the database, logs in through the API, returns { user, token }.
exports.makeUser = async (role, name) => {
  const email = `${name.toLowerCase()}@test.dev`;
  await User.create({ name, email, password: 'Passw0rd!', role });
  const res = await request(app).post('/api/auth/login').send({ email, password: 'Passw0rd!' });
  return { user: res.body.user, token: res.body.token };
};

exports.auth = (token) => ({ Authorization: `Bearer ${token}` });

exports.sampleIncident = {
  title: 'Database CPU spike',
  description: 'CPU at 95% on the primary node for 10 minutes.',
  severity: 'High',
};
