# OpsPulse review and repair report

Reviewed source: `project_cloud.zip` (the latest upload in this conversation).

## Changes made
- Rewrote the README with Windows PowerShell / VS Code setup, run, test, build, and end-to-end verification instructions.
- Strengthened startup checks for `MONGO_URI` and a unique `JWT_SECRET` of at least 32 characters.
- Added graceful shutdown handling for the HTTP server and MongoDB connection.
- Expanded `.env.example` with local MongoDB and Atlas guidance, plus an explicit demo-seed safety flag.
- Protected the destructive demo seed script: it now refuses to run in production and requires `ALLOW_DEMO_SEED=true`.
- Improved malformed JSON error responses.
- Updated `.gitignore` to exclude environment files, dependencies, build output, and logs while keeping `.env.example`.

## Checks completed here
- All backend JavaScript source and test files passed `node --check`.
- `client/package.json`, `server/package.json`, and the Postman collection parsed as valid JSON.
- Both package-lock files were preserved unchanged.
- Confirmed the delivery package excludes `.env` files other than `server/.env.example`, and excludes `node_modules`.

## Checks not completed here
- `npm ci` could not complete because package registry access timed out in this environment.
- Therefore the React production build, Jest/Supertest suite, live MongoDB connection, browser UI, and full end-to-end workflow have **not** been executed here.
- Do not describe the app as fully tested or submission-ready until you run the verification steps in README on your Windows machine and confirm they pass.

## Important
- `npm run seed` deletes all users, incidents, and activity records in the database configured by `MONGO_URI`. Use only a disposable development database.
- Rotate any database password or JWT secret that has ever been shared in a chat, screenshot, or public repository.
