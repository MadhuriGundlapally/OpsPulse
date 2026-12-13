const request = require('supertest');
const app = require('../src/app');
const db = require('./helpers/db');

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

const valid = { name: 'Asha', email: 'asha@test.dev', password: 'Passw0rd!' };

describe('Auth API', () => {
  test('register creates an Engineer and never returns the password', async () => {
    const res = await request(app).post('/api/auth/register').send(valid);
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.role).toBe('Engineer');
    expect(res.body.user.password).toBeUndefined();
  });

  test('register ignores a role sent by the client (no self-promotion to Admin)', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...valid, role: 'Admin' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('Engineer');
  });

  test('register rejects a duplicate email and a weak password', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const dup = await request(app).post('/api/auth/register').send(valid);
    expect(dup.status).toBe(409);
    const weak = await request(app).post('/api/auth/register').send({ ...valid, email: 'b@test.dev', password: '123' });
    expect(weak.status).toBe(400);
    expect(weak.body.details[0].field).toBe('password');
  });

  test('login succeeds with the right password and fails with the wrong one', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const ok = await request(app).post('/api/auth/login').send({ email: valid.email, password: valid.password });
    expect(ok.status).toBe(200);
    const bad = await request(app).post('/api/auth/login').send({ email: valid.email, password: 'wrong-pass' });
    expect(bad.status).toBe(401);
  });

  test('protected routes reject missing or invalid tokens', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const res = await request(app).get('/api/incidents').set('Authorization', 'Bearer not-a-token');
    expect(res.status).toBe(401);
  });
});
