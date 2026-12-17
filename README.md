<div align="center">

<img src="docs/screenshots/hero.png" alt="OnTrack: an AI study platform that turns your own course material into study tools and a plan" width="100%" />

# OnTrack

**An AI study platform that turns your own course material into study tools and a plan, all in one place.**

Upload &nbsp;·&nbsp; Study &nbsp;·&nbsp; Plan

*A project by **Eya Ayadi** and **Eya Ben Mouaddeb***

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_8-47A248?logo=mongodb&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

</div>

---

## Overview

Students already have the material they need to study: lecture slides, PDFs, notes, recordings and syllabi. What they lack is the time to turn it into something they can practise with, and a plan for what to study next.

**OnTrack** closes that gap. A student uploads their own course material (documents, lecture links, or a live lecture recording) and OnTrack builds a **study set** around it: notes, flashcards, quizzes, practice tests, audio recaps and explainer videos, plus **Sparky**, an AI tutor that answers questions grounded in that material. A guided **study plan** breaks each set into topics, tracks what has been covered and mastered, and connects to a **calendar** so exam dates and study sessions live in one place.

The result is a single workspace that takes a student from *"here are my files"* to *"here is what I should do today."*

## Key features

| | Feature | What it does |
|---|---|---|
| 📚 | **Study sets** | Organise courses and materials; upload PDF, Word and text files, or add lecture and YouTube links |
| 📝 | **Notes AI** | Generates structured, editable notes in a rich-text workspace with PDF export |
| 🃏 | **Flashcards** | Spaced-repetition review (Again / Hard / Good / Easy) with progress tracking |
| ✅ | **QuizFetch and practice tests** | Auto-generated quizzes and exam-style tests with instant feedback |
| 🐶 | **Sparky AI tutor** | A chat tutor grounded in the study set, with guided study sessions |
| 🗺️ | **Study plan** | Breaks material into topics with pre-tests, and tracks *covered* and *mastered* progress |
| 🎧 | **Audio recaps and explainer videos** | Listen to summaries or watch short generated explainers |
| 🎙️ | **Live lecture studio** | Records and transcribes a lecture, then turns it into a study set |
| 📅 | **Calendar and syllabus planner** | Plans study sessions around deadlines, with optional Google Calendar sync |
| 🕹️ | **Arcade** | Game-style review modes with saved scores |
| ⏱️ | **Study timer and activity** | Focus timer and activity tracking across all study sets |
| 🛡️ | **Accounts and admin console** | Secure sign-in, Google sign-in, password recovery, plans, support tickets and an admin dashboard |
| 🌍 | **Translations** | A lightweight i18n layer for the interface |

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="frontend/public/assets/ontrack/screenshots/flashcards.png" alt="Flashcards with spaced repetition" /><p align="center"><b>Flashcards</b> with spaced repetition and Sparky alongside</p></td>
    <td width="50%"><img src="frontend/public/assets/ontrack/screenshots/study-plan.png" alt="Guided study plan" /><p align="center"><b>Study plan</b> with topics, pre-tests and mastery</p></td>
  </tr>
  <tr>
    <td><img src="frontend/public/assets/ontrack/screenshots/quiz.png" alt="Quiz" /><p align="center"><b>QuizFetch</b> generated quizzes</p></td>
    <td><img src="frontend/public/assets/ontrack/screenshots/notes.png" alt="Notes" /><p align="center"><b>Notes AI</b> workspace</p></td>
  </tr>
  <tr>
    <td><img src="frontend/public/assets/ontrack/screenshots/tutor.png" alt="AI tutor" /><p align="center"><b>Sparky</b> AI tutor</p></td>
    <td><img src="frontend/public/assets/ontrack/screenshots/calendar.png" alt="Calendar" /><p align="center"><b>Calendar</b> and syllabus planning</p></td>
  </tr>
  <tr>
    <td><img src="frontend/public/assets/ontrack/screenshots/record-lecture.png" alt="Live lecture" /><p align="center"><b>Live lecture</b> recording and transcription</p></td>
    <td><img src="frontend/public/assets/ontrack/screenshots/arcade.png" alt="Arcade" /><p align="center"><b>Arcade</b> review games</p></td>
  </tr>
</table>

## Architecture

```mermaid
flowchart LR
    U[Student browser] --> F[Frontend<br/>React 19 + Vite]
    F -->|REST /api<br/>JWT in HTTP-only cookie| B[Backend<br/>Node.js + Express 5]
    B --> DB[(MongoDB<br/>Mongoose)]
    B --> AI[AI provider layer<br/>OpenRouter / OpenAI / Ollama<br/>+ offline fallback]
    B -.optional.-> G[Google Calendar<br/>and sign-in]
    B -.optional.-> S[Stripe test mode]
    B -.optional.-> E[Resend e-mail]
```

- **Frontend:** a React single-page app with React Router, protected and admin routes, context providers for auth, translations and confirmations, and a Vite dev server that proxies `/api` to the backend.
- **Backend:** an Express REST API organised as **routes → controllers → services → models**, with middleware for authentication, validation, rate limiting, security headers and central error handling.
- **AI layer:** a provider-agnostic service (`backend/services/ai.js`) that can use OpenRouter, any OpenAI-compatible API, or a local Ollama model, and falls back to a rule-based generator so the app keeps working offline.
- **Data:** MongoDB through Mongoose, with an in-memory development store when no database is available.

### API surface

| Route | Responsibility |
|---|---|
| `/api/auth` | Sign-up, sign-in, Google sign-in, password recovery |
| `/api/users`, `/api/settings` | Profile, preferences and account settings |
| `/api/study-sets` | Study sets and all generated study tools |
| `/api/materials`, `/api/courses` | Uploaded materials and courses |
| `/api/tutor` | Sparky AI tutor conversations |
| `/api/academic` | Syllabus parsing and academic planning |
| `/api/calendar` | Events and Google Calendar sync |
| `/api/explainer-videos` | Explainer video generation |
| `/api/billing` | Plans and checkout (Stripe test mode) |
| `/api/admin` | Admin console and support tickets |

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, React Router 7, Vite 7, CSS |
| Backend | Node.js 20+, Express 5, Mongoose 8 |
| Auth and security | JWT in HTTP-only cookies, bcrypt, rate limiting, input validation, security headers |
| File parsing | pdf-parse, mammoth (Word), adm-zip |
| AI | OpenRouter, OpenAI-compatible APIs, Ollama (local), Gemini for video |
| Tooling | ESLint, Node test runner, nodemon, concurrently |

## Getting started

### Requirements

- Node.js 20 or newer
- MongoDB (optional: in development the app falls back to an in-memory store)

### Installation

```sh
git clone https://github.com/ayadieya31-hue/ONTRACK.git
cd ONTRACK
npm install
npm install --prefix frontend
cp .env.example .env
```

Open `.env` and set at least a strong `JWT_SECRET`. You can generate one with:

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Set `MONGODB_URI` for persistent storage, and add an AI provider key if you want AI generation. Every integration is optional.

### Run

```sh
npm run dev
```

The frontend runs at **http://localhost:5173** and proxies API requests to the backend on port **4000**.

To create an administrator account:

```sh
npm run create-admin
```

### Scripts

| Command | Description |
|---|---|
| `npm run dev` | Run frontend and backend together in development mode |
| `npm run dev:frontend` | Run the Vite frontend only |
| `npm run dev:backend` | Run the API only |
| `npm run build` | Build the frontend for production |
| `npm start` | Build the frontend, then start the API server |
| `npm test` | Run the backend API and plan tests |
| `npm run lint` | Run ESLint |

## Project structure

```text
ONTRACK/
├── backend/
│   ├── config/         # Environment, database, billing and constants
│   ├── controllers/    # Request handlers for each feature
│   ├── middleware/     # Auth, validation, rate limiting, security, errors
│   ├── models/         # Mongoose schemas (User, StudySet, CalendarEvent, ...)
│   ├── routes/         # Express routers mounted under /api
│   ├── services/       # AI, study planner, Google Calendar, YouTube, Stripe
│   ├── scripts/        # Admin account creation
│   ├── tests/          # API and plan tests (node:test)
│   ├── app.js          # Express app setup
│   └── server.js       # Entry point
├── frontend/
│   ├── public/assets/  # Illustrations, fonts and screenshots
│   └── src/
│       ├── api/        # API client
│       ├── components/ # Reusable UI (Sidebar, UploadModal, StudyTimer, ...)
│       ├── context/    # Auth, translation and confirm providers
│       ├── data/       # Feature catalogue and translations
│       ├── pages/      # Dashboard, Study Set Studio, Calendar, Settings, ...
│       ├── routes/     # Protected and admin routes
│       ├── styles/     # Stylesheets
│       └── utils/      # Markdown, rich text, PDF export, plans
├── docs/screenshots/   # README images
├── .env.example        # Configuration template (no secrets)
└── package.json
```

## Security and configuration

- Real credentials live only in a local `.env` file that is never committed. `.env.example` documents every setting with safe placeholder values.
- Passwords are hashed with bcrypt, and sessions use a signed JWT in an HTTP-only cookie.
- Authentication and AI endpoints are rate limited, and request bodies are validated before they reach controllers.
- Payments run in **Stripe test mode** only, so no real charges are made.

## Testing

```sh
npm test
```

The backend tests use Node's built-in test runner and do not need a production database.

## Authors

OnTrack was designed and built by:

- **Eya Ayadi**
- **Eya Ben Mouaddeb**

## License

This project is licensed under the [MIT License](LICENSE).
