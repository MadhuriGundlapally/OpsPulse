const request = require('supertest');
const app = require('../src/app');
const db = require('./helpers/db');
const { makeUser, auth, sampleIncident } = require('./helpers/users');
const Activity = require('../src/models/Activity');
const Incident = require('../src/models/Incident');

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

const create = (token, body = sampleIncident) => request(app).post('/api/incidents').set(auth(token)).send(body);

describe('Incident API', () => {
  test('creating an incident saves it and logs a "created" activity', async () => {
    const { token } = await makeUser('Engineer', 'Eve');
    const res = await create(token);
    expect(res.status).toBe(201);
    expect(res.body.incident.status).toBe('Open');
    expect(res.body.incident.shortId).toMatch(/^INC-[0-9A-F]{6}$/);

    const acts = await request(app).get(`/api/incidents/${res.body.incident._id}/activities`).set(auth(token));
    expect(acts.body.activities).toHaveLength(1);
    expect(acts.body.activities[0].action).toBe('created');
  });

  test('validation rejects a bad severity, a short title and a malformed id', async () => {
    const { token } = await makeUser('Engineer', 'Eve');
    const bad = await create(token, { title: 'ab', description: 'too short', severity: 'Huge' });
    expect(bad.status).toBe(400);
    expect(bad.body.details.map((d) => d.field)).toEqual(expect.arrayContaining(['title', 'description', 'severity']));
    const badId = await request(app).get('/api/incidents/123').set(auth(token));
    expect(badId.status).toBe(400);
  });

  test('an Engineer cannot assign; an Admin can, and it is logged', async () => {
    const eng = await makeUser('Engineer', 'Eve');
    const admin = await makeUser('Admin', 'Adam');

    const denied = await create(eng.token, { ...sampleIncident, assignedTo: eng.user._id });
    expect(denied.status).toBe(403);

    const created = await create(admin.token);
    const id = created.body.incident._id;
    const res = await request(app).put(`/api/incidents/${id}`).set(auth(admin.token)).send({ assignedTo: eng.user._id });
    expect(res.status).toBe(200);
    expect(res.body.incident.assignedTo.name).toBe('Eve');

    const acts = await Activity.find({ incident: id });
    expect(acts.map((a) => a.action)).toEqual(expect.arrayContaining(['created', 'assigned']));
  });

  test('an incident cannot be assigned to an Admin', async () => {
    const admin = await makeUser('Admin', 'Adam');
    const otherAdmin = await makeUser('Admin', 'Alex');
    const { body } = await create(admin.token);

    const res = await request(app)
      .put(`/api/incidents/${body.incident._id}`)
      .set(auth(admin.token))
      .send({ assignedTo: otherAdmin.user._id });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/only be assigned to Engineer/i);
  });

  test('an Engineer cannot update an incident that is not assigned to them', async () => {
    const eng = await makeUser('Engineer', 'Eve');
    const admin = await makeUser('Admin', 'Adam');
    const { body } = await create(admin.token);
    const res = await request(app).put(`/api/incidents/${body.incident._id}`).set(auth(eng.token)).send({ severity: 'Low' });
    expect(res.status).toBe(403);
  });

  test('an Engineer is rejected if reassigned after the authorization check begins', async () => {
    const originalEngineer = await makeUser('Engineer', 'Eve');
    const replacementEngineer = await makeUser('Engineer', 'Ian');
    const admin = await makeUser('Admin', 'Adam');
    const { body } = await create(
      admin.token,
      { ...sampleIncident, assignedTo: originalEngineer.user._id }
    );

    const originalFindById = Incident.findById.bind(Incident);
    let findCount = 0;
    const findSpy = jest.spyOn(Incident, 'findById').mockImplementation((id) => {
      findCount += 1;
      if (findCount === 2) {
        const reassignedDocument = originalFindById(id).then((incident) => {
          incident.assignedTo = replacementEngineer.user._id;
          return incident;
        });
        return { session: () => reassignedDocument };
      }
      return originalFindById(id);
    });

    try {
      const res = await request(app)
        .put(`/api/incidents/${body.incident._id}`)
        .set(auth(originalEngineer.token))
        .send({ severity: 'Low' });

      expect(res.status).toBe(403);
      expect((await Incident.findById(body.incident._id)).severity).toBe('High');
    } finally {
      findSpy.mockRestore();
    }
  });

  test('the assigned Engineer can change status and severity, and both are logged', async () => {
    const eng = await makeUser('Engineer', 'Eve');
    const admin = await makeUser('Admin', 'Adam');
    const { body } = await create(admin.token, { ...sampleIncident, assignedTo: eng.user._id });
    const id = body.incident._id;

    const res = await request(app)
      .put(`/api/incidents/${id}`)
      .set(auth(eng.token))
      .send({ status: 'In Progress', severity: 'Critical' });
    expect(res.status).toBe(200);
    expect(res.body.incident.status).toBe('In Progress');

    const acts = await Activity.find({ incident: id, action: { $in: ['status_changed', 'severity_changed'] } });
    expect(acts).toHaveLength(2);
    const statusLog = acts.find((a) => a.action === 'status_changed');
    expect([statusLog.oldValue, statusLog.newValue]).toEqual(['Open', 'In Progress']);
  });

  test('incident title and description edits are recorded in the activity history', async () => {
    const admin = await makeUser('Admin', 'Adam');
    const { body } = await create(admin.token);
    const id = body.incident._id;

    const updated = await request(app)
      .put(`/api/incidents/${id}`)
      .set(auth(admin.token))
      .send({ title: 'Updated database CPU alert', description: 'The primary database CPU remains above 90 percent.' });

    expect(updated.status).toBe(200);
    expect(await Activity.find({ incident: id, action: 'details_updated' }).select('newValue').lean())
      .toEqual(expect.arrayContaining([expect.objectContaining({ newValue: 'title' }), expect.objectContaining({ newValue: 'description' })]));
  });

  test('invalid status transitions are rejected', async () => {
    const admin = await makeUser('Admin', 'Adam');
    const { body } = await create(admin.token);
    const res = await request(app).put(`/api/incidents/${body.incident._id}`).set(auth(admin.token)).send({ status: 'Resolved' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Cannot move/);
  });

  test('resolving requires notes and logs a "resolved" activity', async () => {
    const admin = await makeUser('Admin', 'Adam');
    const { body } = await create(admin.token);
    const id = body.incident._id;
    await request(app).put(`/api/incidents/${id}`).set(auth(admin.token)).send({ status: 'In Progress' });

    const noNotes = await request(app).put(`/api/incidents/${id}`).set(auth(admin.token)).send({ status: 'Resolved' });
    expect(noNotes.status).toBe(400);
    expect(noNotes.body.message).toMatch(/Resolution notes/);

    const ok = await request(app)
      .put(`/api/incidents/${id}`)
      .set(auth(admin.token))
      .send({ status: 'Resolved', resolutionNotes: 'Restarted the replica set.' });
    expect(ok.status).toBe(200);
    expect(await Activity.countDocuments({ incident: id, action: 'resolved' })).toBe(1);
  });

  test('reopening a resolved incident clears old resolution notes', async () => {
    const admin = await makeUser('Admin', 'Adam');
    const { body } = await create(admin.token);
    const id = body.incident._id;

    await request(app).put(`/api/incidents/${id}`).set(auth(admin.token)).send({ status: 'In Progress' });
    await request(app)
      .put(`/api/incidents/${id}`)
      .set(auth(admin.token))
      .send({ status: 'Resolved', resolutionNotes: 'Restart complete.' });

    const reopened = await request(app)
      .put(`/api/incidents/${id}`)
      .set(auth(admin.token))
      .send({ status: 'In Progress' });

    expect(reopened.status).toBe(200);
    expect(reopened.body.incident.resolutionNotes).toBe('');
  });

  test('only an Admin can delete, and deleting removes the incident and its history', async () => {
    const eng = await makeUser('Engineer', 'Eve');
    const admin = await makeUser('Admin', 'Adam');
    const { body } = await create(eng.token);
    const id = body.incident._id;

    expect((await request(app).delete(`/api/incidents/${id}`).set(auth(eng.token))).status).toBe(403);
    expect(await Activity.countDocuments({ incident: id })).toBe(1);

    const res = await request(app).delete(`/api/incidents/${id}`).set(auth(admin.token));
    expect(res.status).toBe(200);
    expect(await Activity.countDocuments({ incident: id })).toBe(0);
    expect((await request(app).get(`/api/incidents/${id}`).set(auth(admin.token))).status).toBe(404);
  });

  test('activity records cannot be changed or deleted through the API', async () => {
    const admin = await makeUser('Admin', 'Adam');
    const { body } = await create(admin.token);
    const id = body.incident._id;
    const put = await request(app).put(`/api/incidents/${id}/activities`).set(auth(admin.token)).send({});
    const del = await request(app).delete(`/api/incidents/${id}/activities`).set(auth(admin.token));
    expect(put.status).toBe(404);
    expect(del.status).toBe(404);
  });

  test('list supports filters, search and pagination', async () => {
    const { token } = await makeUser('Engineer', 'Eve');
    await create(token, { ...sampleIncident, title: 'Redis memory warning', severity: 'Low' });
    await create(token, {
      ...sampleIncident,
      title: 'Redis connection errors',
      description: 'The cache cluster lost network connectivity.',
      severity: 'High',
    });
    await create(token, { ...sampleIncident, title: 'Disk almost full', severity: 'High' });

    const bySeverity = await request(app).get('/api/incidents?severity=High').set(auth(token));
    expect(bySeverity.body.total).toBe(2);
    const bySearch = await request(app).get('/api/incidents?search=redis').set(auth(token));
    expect(bySearch.body.total).toBe(2);
    const byDescription = await request(app).get('/api/incidents?search=network%20connectivity').set(auth(token));
    expect(byDescription.body.total).toBe(1);
    const page = await request(app).get('/api/incidents?limit=2&page=2').set(auth(token));
    expect(page.body.incidents).toHaveLength(1);
    expect(page.body.pages).toBe(2);
  });

  test('dashboard stats come from the aggregation and include zero counts', async () => {
    const { token } = await makeUser('Engineer', 'Eve');
    await create(token, { ...sampleIncident, severity: 'Critical' });
    await create(token, { ...sampleIncident, severity: 'Low' });
    const res = await request(app).get('/api/dashboard/stats').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.byStatus).toEqual({ Open: 2, 'In Progress': 0, Resolved: 0 });
    expect(res.body.bySeverity).toEqual({ Low: 1, Medium: 0, High: 0, Critical: 1 });
  });

  test('dashboard recent activity is globally ordered and includes its incident', async () => {
    const admin = await makeUser('Admin', 'Adam');
    const older = await create(admin.token);
    await create(admin.token, { ...sampleIncident, title: 'Newer incident entry' });

    await request(app)
      .put(`/api/incidents/${older.body.incident._id}`)
      .set(auth(admin.token))
      .send({ title: 'Recently updated older incident' });

    const res = await request(app).get('/api/dashboard/recent-activity').set(auth(admin.token));

    expect(res.status).toBe(200);
    expect(res.body.activities[0].action).toBe('details_updated');
    expect(res.body.activities[0].incident.title).toBe('Recently updated older incident');
  });
});
