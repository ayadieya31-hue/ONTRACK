# Frontend

OnTrack's web client is a React application built with Vite. Source code is under `src/`; static assets are under `public/`.

## Development

From the repository root:

```sh
npm install --prefix frontend
npm run dev:frontend
```

Vite serves the app at `http://localhost:5173` and proxies API requests under `/api` to `http://127.0.0.1:4000`. Start the backend separately with `npm run dev:backend`, or start both applications with `npm run dev` after installing the root dependencies.

## Build

From the repository root:

```sh
npm run build
```

Vite writes the production build to `frontend/dist/`. This generated output is ignored by Git.
