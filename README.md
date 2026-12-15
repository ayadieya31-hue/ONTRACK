# OnTrack

OnTrack is a full-stack study platform that helps students turn course materials into structured study sessions. Upload documents or add lecture links, then use study sets, flashcards, quizzes, practice tests, audio recaps, a study calendar, and Sparky, an AI study tutor.

## Features

- Study sets and materials for organizing courses
- AI assisted notes, flashcards, quizzes, practice tests, audio recaps, and explainer videos
- Live lecture transcription and study set generation
- Sparky tutor and study planning tools
- Calendar, syllabus planning, and optional Google Calendar sync
- Accounts, progress tracking, and an admin console
- Optional billing integration through Stripe test mode

AI features require configuration for a supported provider. A local Ollama setup and basic offline fallback are available in the application.

## Tech stack

- Frontend: React, React Router, Vite
- Backend: Node.js, Express, MongoDB, Mongoose
- Authentication: JWT in an HTTP-only cookie

## Requirements

- Node.js 20 or newer
- MongoDB for persistent storage; the app also has a development in-memory fallback

## Quick start

1. Install the root dependencies:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env` and set at least a strong `JWT_SECRET`. Set `MONGODB_URI` if you want persistent storage. The backend loads `.env` from the repository root or `backend/`.

   Generate a secret with:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
   ```

3. Start MongoDB if using a database, then run the app:

   ```sh
   npm run dev
   ```

   Vite serves the frontend at `http://localhost:5173` and proxies `/api` requests to the backend on port `4000`.

4. To create an administrator account, run:

   ```sh
   npm run create-admin
   ```

The first run of `npm install` installs the dependencies declared by the root package. The frontend has its own package manifest and lockfile; if its dependencies are not present, install them with `npm install --prefix frontend`.

## Useful commands

| Command | Description |
| --- | --- |
| `npm run dev` | Run the frontend and backend in development mode |
| `npm run dev:frontend` | Run Vite only |
| `npm run dev:backend` | Run the API only |
| `npm run build` | Build the frontend for production |
| `npm start` | Build the frontend, then start the API server |
| `npm test` | Run the backend API and plan tests |
| `npm run lint` | Run ESLint |
| `npm run format:check` | Check JavaScript formatting |
| `npm run create-admin` | Create an administrator account |

## Configuration

Copy `.env.example` to `.env`. It documents the supported database, authentication, AI provider, Google sign-in and calendar, email, video, and Stripe settings. Keep real credentials in `.env`; environment files are excluded from Git.

AI and third-party integrations are optional for local development. Configure only the services you plan to use. See [backend/README.md](backend/README.md) for server and integration notes and [frontend/README.md](frontend/README.md) for frontend development details.

## Project layout

```text
backend/       Express API, database models, routes, services, and tests
frontend/      React application, pages, components, and static assets
.env.example   Safe configuration template
```

## Tests

Run the backend test suite with `npm test`. The tests use the project's test setup and do not require a production database.

## License

This project is licensed under the [MIT License](LICENSE).
