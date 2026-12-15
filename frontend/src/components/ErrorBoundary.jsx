import React from 'react';

/**
 * Catches rendering errors anywhere below it so one broken widget does not blank
 * the whole app. Shows a friendly recovery screen in the site's info-page style.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('OnTrack UI error:', error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="info-page">
        <main className="info-content" role="alert">
          <p className="studio-eyebrow">ONTRACK</p>
          <h1>Something went wrong</h1>
          <h2>This page hit an unexpected error.</h2>
          <p>Your study sets are saved. Reload the page to try again, or go back to your dashboard.</p>
          <div className="info-actions">
            <button type="button" className="black-button" onClick={() => window.location.reload()}>
              Reload page
            </button>
            <a className="text-link" href="/app">
              Back to dashboard
            </a>
          </div>
        </main>
      </div>
    );
  }
}
