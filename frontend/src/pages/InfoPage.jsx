import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import PublicNavbar from '../components/PublicNavbar.jsx';

const content = {
  privacy: [
    'Privacy Policy',
    'Your study materials belong to your account.',
    'OnTrack stores your account profile, study sets, highlights, sticky notes, and calendar tasks securely in your workspace database. Passwords are hashed before storage, soft-deleted study sets remain recoverable for 30 days inside Privacy & Data, and you can permanently delete any item or your entire account at any time.'
  ],
  terms: [
    'Terms of Service',
    'Clear expectations for studying with OnTrack.',
    'OnTrack organizes your uploaded lecture notes, PDFs, YouTube transcripts, and recorded study sessions into personal study tools. Only upload materials you have permission to study with, and verify important exam dates extracted from syllabi before finals.'
  ]
};

const notFoundPage = [
  'Page not found',
  'We could not find that page.',
  'The link may be old or mistyped. Head back home or open your study space to keep learning.'
];

export default function InfoPage({ notFound = false }) {
  const slug = useLocation().pathname.slice(1);
  const page = notFound
    ? notFoundPage
    : content[slug] || [
        'Explore OnTrack Tools',
        'Turn your course material into clear study sessions.',
        'Pick a study tool from the home page to see how Study Plan, Notes AI, Sparky, Flashcards, QuizFetch, and Calendar work step by step.'
      ];

  return (
    <div className="info-page">
      <PublicNavbar />
      <main className="info-content">
        <p className="studio-eyebrow">ONTRACK</p>
        <h1>{page[0]}</h1>
        <h2>{page[1]}</h2>
        <p>{page[2]}</p>
        <div className="info-actions">
          <Link className="black-button" to="/signup">
            Create your study space →
          </Link>
          <Link className="text-link" to="/">
            Back to home
          </Link>
        </div>
      </main>
      <footer className="feature-footer section-width">
        <span>© 2026 OnTrack</span>
        <div>
          <Link to="/terms">Terms</Link>
          <Link to="/privacy">Privacy</Link>
        </div>
      </footer>
    </div>
  );
}
