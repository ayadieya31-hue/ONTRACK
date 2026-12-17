// All stylesheets are loaded up front, in the same cascade order as before code-splitting,
// so lazy-loaded pages never change which CSS rule wins (and the design stays identical).
import './styles/onboarding.css';
import './components/upgrade-modal.css';
import './components/upload-modal.css';
import './styles/study-set-settings.css';
import './styles/study-set-art.css';
import './components/notes-workspace.css';
import './styles/live-lecture.css';
import './styles/studyset-layout.css';
import './styles/studyset-tools.css';
import './styles/explainer-video.css';
import './styles/app.css';
import './styles/platform.css';
import './styles/settings.css';
import './styles/site.css';
import './styles/landing.css';
import './styles/auth.css';
import './styles/timer.css';
import './styles/calendar.css';
import './styles/theme.css';
import './styles/billing.css';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { I18nProvider } from './context/I18nContext.jsx';
import { ConfirmProvider } from './context/ConfirmContext.jsx';

createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <BrowserRouter>
      <AuthProvider>
        <I18nProvider>
          <ConfirmProvider>
            <App />
          </ConfirmProvider>
        </I18nProvider>
      </AuthProvider>
    </BrowserRouter>
  </ErrorBoundary>
);
