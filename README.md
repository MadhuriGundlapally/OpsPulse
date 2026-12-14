# OpsPulse — DevOps Incident Tracker

OpsPulse is a MERN application for recording operational incidents, assigning engineers, tracking status changes, and reviewing an audit-style activity history.

## Features

- JWT authentication with bcrypt password hashing
- Admin and Engineer roles
- Create, view, update, and (Admin-only) delete incidents
- Severity levels: Low, Medium, High, Critical
- Controlled workflow: Open → In Progress → Resolved (resolved incidents can be reopened)
- Resolution notes required before resolving
- Admin-only incident assignment
- Read-only activity history
- Dashboard counts by status and severity using MongoDB aggregation
- Search, filters, assigned-to-me view, and pagination
- Request validation, centralized errors, Helmet, CORS, and rate limiting
- Jest and Supertest API tests

## Requirements

- Node.js 18 or later (Node.js 20 or 22 LTS recommended)
- npm
- MongoDB running locally, or a MongoDB Atlas database and connection string
- Internet access on the first test run if `mongodb-memory-server` needs to download its MongoDB test binary

## Project Structure

```text
opspulse/
├── client/                 React + Vite frontend
├── server/
│   ├── src/
│   │   ├── config/          MongoDB connection
│   │   ├── controllers/     API controllers
│   │   ├── middleware/      Authentication, validation, errors
│   │   ├── models/          User, Incident, Activity
│   │   ├── routes/          API routes
│   │   ├── utils/           Shared helpers
│   │   ├── app.js           Express app
│   │   ├── server.js        API startup
│   │   └── seed.js          Optional demo-data seed
│   └── tests/               Jest + Supertest tests
├── postman/                 Postman collection
└── README.md
```

## Windows Setup (PowerShell / VS Code)

Open the `opspulse` folder in VS Code. The `opspulse` folder is the project root containing `client`, `server`, `postman`, and this README.

### 1. Configure the Backend

Open a terminal at the project root:

```powershell
cd server
Copy-Item .env.example .env
```

Open `server/.env` and set:

- `MONGO_URI`: your local MongoDB URI or Atlas connection string
- `JWT_SECRET`: a unique random secret of at least 32 characters
- `CLIENT_URL`: keep `http://localhost:5173` for the default Vite address

Do not share or commit `.env`. The `.env.example` file is safe to share because it contains placeholders.

For MongoDB Atlas, make sure your current IP is allowed in Atlas Network Access and the database user has read/write access to the target database.

### 2. Install Backend Dependencies

From the project root:

```powershell
cd server
npm ci
```

### 3. (Optional) Load Demo Data

**Warning:** The seed script deletes all existing users, incidents, and activity records in the database named by `MONGO_URI`. Only use a new, disposable development database. Never run this against production or data you need.

In `server/.env`, temporarily set:

```dotenv
ALLOW_DEMO_SEED=true
```

Then run:

```powershell
npm run seed
```

After seeding, change `ALLOW_DEMO_SEED=false` again.

Demo accounts:

| Role | Email | Password |
|---|---|---|
| Admin | admin@opspulse.dev | Admin@1234 |
| Engineer | engineer@opspulse.dev | Engineer@1234 |

These are local demonstration credentials only. Do not use them in a deployed environment.

### 4. Start the Backend

In the `server` terminal:

```powershell
npm run dev
```

Expected output includes:

```text
MongoDB connected
OpsPulse API running at http://localhost:5000
Health check: http://localhost:5000/api/health
```

Check the backend in a browser: http://localhost:5000/api/health

Expected response:

```json
{"status":"ok"}
```

Keep this terminal running.

### 5. Install and Start the Frontend

Open a second VS Code terminal at the project root:

```powershell
cd client
npm ci
npm run dev
```

Open the URL printed by Vite, normally http://localhost:5173.

The Vite development server proxies `/api` requests to `http://localhost:5000`.

## Run Automated Backend Tests

Open another terminal:

```powershell
cd server
npm test
```

The tests use `mongodb-memory-server`, so they do not use or erase your configured development database. The first run may download a MongoDB binary and therefore needs internet access. A successful test run ends with Jest reporting all test suites and tests passed.

## Create a Production Frontend Build

```powershell
cd client
npm run build
```

A successful build creates `client/dist`. To preview that build locally:

```powershell
npm run preview
```

The preview server serves only the frontend build. The backend API must still be running and deployed/configured separately for a real deployment.

## Manual End-to-End Verification

Use this checklist before submission:

1. Open `/register` and create an Engineer account.
2. Log in and confirm the Dashboard loads.
3. Create an incident with a title, description, and severity.
4. Open the incident and confirm its initial history entry exists.
5. Confirm an Engineer cannot assign an incident or delete one.
6. Log in as the seeded Admin and assign an incident to the Engineer.
7. Log back in as that Engineer and update the assigned incident.
8. Move it from Open to In Progress.
9. Try resolving without notes; the API should reject it.
10. Add resolution notes and resolve it.
11. Confirm the activity history records the changes.
12. Test search, severity/status filters, assigned-to-me, and pagination.
13. Confirm Admin can delete an incident and its history.

## API Endpoints

All endpoints except registration and login require `Authorization: Bearer <token>`.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register an Engineer |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Current user |
| GET | `/api/users` | List users (Admin) |
| GET | `/api/incidents` | List/filter/search/paginate |
| POST | `/api/incidents` | Create incident |
| GET | `/api/incidents/:id` | Get incident |
| PUT | `/api/incidents/:id` | Update incident (Admin or assigned Engineer) |
| DELETE | `/api/incidents/:id` | Delete incident and history (Admin) |
| GET | `/api/incidents/:id/activities` | Read incident history |
| GET | `/api/dashboard/stats` | Dashboard metrics |
| GET | `/api/health` | API health check |

## Postman

Import `postman/OpsPulse.postman_collection.json` into Postman. Use the Admin login request after running the optional demo seed. The collection stores the returned token for authenticated requests.

## Security and Known Limitations

- Never commit `.env` or publish real database credentials.
- The server refuses to start if the JWT secret is missing, still the example placeholder, or shorter than 32 characters.
- Demo seeding is disabled unless `ALLOW_DEMO_SEED=true`, and is blocked in production. It is destructive to the selected database.
- Incident updates and activity-history writes use separate operations in the standalone database fallback. If history logging fails, the API attempts compensating handling and reports a warning. Transaction support depends on the MongoDB deployment.
- Browser tokens are stored in `localStorage`; for a production deployment, consider secure httpOnly cookies and a corresponding CSRF strategy.
- Admin accounts are created through the local seed script; public registration always creates Engineer accounts.
- Password reset, email notifications, real-time updates, and comments are not implemented.
- Incident short IDs are derived from the MongoDB ObjectId and are not sequential.

## AI-Assisted Development – Code0

I used the Code0 VS Code extension during the development, code review, debugging, and verification of OpsPulse.

### Activity 1 – MERN Architecture Analysis

- Analyzed the React, Express, Node.js, and MongoDB architecture.
- Reviewed API routes, authentication flow, and database models.
- Outcome: Improved understanding of the application's architecture and data flow.

### Activity 2 – React Frontend Code Review

- Reviewed React components, state management, API integration, authentication, and error handling.
- Identified frontend state synchronization and asynchronous request handling improvements.

### Activity 3 – Backend Security Review

- Reviewed JWT authentication, authorization, password handling, input validation, and database operations.
- Identified security and data-consistency improvements.

### Activity 4 – Testing and Debugging Review

- Reviewed the existing Jest and Supertest testing setup.
- Identified missing security, regression, and edge-case tests.

### Activity 5 – Independent Verification

- Independently reviewed previously identified frontend and backend issues.
- Investigated the incident reassignment authorization race.
- Used Code0 assistance to implement a targeted fix and add a regression test.

## Verified Test Results

| Verification | Result |
|---|---|
| Backend Jest test suites | 2 passed |
| Backend test cases | 21 passed |
| Frontend production build | Successful |
| Vite modules transformed | 2,297 |

Testing was performed locally after the incident reassignment regression test was added. Other identified security and frontend improvements remain future work.

## Before Submitting

- Do not include `.env`, `node_modules`, or `client/dist` in the source ZIP.
- Run `npm ci` in both `server` and `client`.
- Run `npm test` in `server`.
- Run `npm run build` in `client`.
- Complete the manual end-to-end checklist and capture genuine screenshots of the running app.
- Complete any assignment-specific AI/tool usage or reflection section yourself. Do not claim work or verification you did not perform.
