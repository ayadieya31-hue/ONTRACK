# Backend

OnTrack's API is an Express application in Node.js. `server.js` connects to MongoDB and starts the HTTP server; `app.js` configures the API, middleware, and routes.

## Development

From the repository root:

```sh
npm install
npm run dev:backend
```

The server listens on port `4000` by default. Set `PORT` to change it. The backend reads configuration from `backend/.env`, then the repository root `.env`, then the process environment. Start MongoDB and configure `MONGODB_URI` for persistent local data. When no database is reachable, development mode can use the in-memory store; that data is lost when the process stops.

## Configuration

Use the root [`.env.example`](../.env.example) as the configuration reference. Keep credentials in a local `.env` file, which Git ignores. AI providers, Google integrations, email, and Stripe are optional and require their own credentials.

## Tests

Run the backend tests from the repository root:

```sh
npm test
```

Or run the backend package's test command:

```sh
npm test --prefix backend
```

The API and plan test files are under `tests/`.
