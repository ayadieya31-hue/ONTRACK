import './config/env.js';
import express from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { securityHeaders } from './middleware/security.js';
import { apiNotFound, errorHandler } from './middleware/errorHandler.js';
import authRouter from './routes/auth.js';
import usersRouter from './routes/users.js';
import studySetsRouter from './routes/studySets.js';
import materialsRouter from './routes/materials.js';
import coursesRouter from './routes/courses.js';
import activityRouter from './routes/activity.js';
import calendarRouter from './routes/calendar.js';
import tutorRouter from './routes/tutor.js';
import academicRouter from './routes/academic.js';
import explainerVideosRouter from './routes/explainerVideos.js';
import adminRouter from './routes/admin.js';
import settingsRouter from './routes/settings.js';
import billingRouter from './routes/billing.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Builds the Express application. Kept separate from server.js so tests can import it. */
export function createApp() {
  const app = express();

  // Security & parsing
  app.disable('x-powered-by');
  app.use(securityHeaders);
  // Large limit: uploads (PDF/DOCX/audio) are sent as base64 inside JSON.
  app.use(express.json({ limit: '12mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', app: 'OnTrack Study Platform', timestamp: new Date().toISOString() });
  });

  // API routes
  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/study-sets', studySetsRouter);
  app.use('/api/materials', materialsRouter);
  app.use('/api/courses', coursesRouter);
  app.use('/api/calendar', calendarRouter);
  app.use('/api/tutor', tutorRouter);
  app.use('/api/academic', academicRouter);
  app.use('/api/explainer-videos', explainerVideosRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/billing', billingRouter);
  app.use('/api', activityRouter);
  app.use('/api', apiNotFound);

  // Serve the built React app (npm run build) with client-side routing fallback
  const clientDist = path.resolve(__dirname, '../frontend/dist');
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api'))
        return res.sendFile(path.join(clientDist, 'index.html'));
      next();
    });
  }

  app.use(errorHandler);
  return app;
}

export default createApp();
