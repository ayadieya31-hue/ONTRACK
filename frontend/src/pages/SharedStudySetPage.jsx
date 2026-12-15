import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import '../styles/study-set-art.css';

import { apiFetch } from '../api/client.js';
export default function SharedStudySetPage() {
  const { shareToken } = useParams();
  const [set, setSet] = useState(null);
  const [error, setError] = useState('');
  const [openCard, setOpenCard] = useState(-1);
  useEffect(() => {
    let active = true;
    apiFetch(`/api/study-sets/shared/${encodeURIComponent(shareToken)}`)
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not open this shared set.');
        return data;
      })
      .then(data => {
        if (active) setSet(data);
      })
      .catch(err => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [shareToken]);
  if (error)
    return (
      <main className="shared-study-set-page">
        <p className="eyebrow">ONTRACK STUDY SET</p>
        <h1>Link unavailable</h1>
        <p>{error}</p>
        <Link to="/">Go to OnTrack</Link>
      </main>
    );
  if (!set)
    return (
      <main className="shared-study-set-page">
        <p>Opening shared study set…</p>
      </main>
    );
  const background = set.coverColor || (String(set.color || '').startsWith('#') ? set.color : '#f2d8fa');
  return (
    <main className="shared-study-set-page">
      <header>
        <Link className="shared-brand" to="/">
          OnTrack
        </Link>
        <Link className="shared-signup" to="/signup">
          Start for free
        </Link>
      </header>
      <section className="shared-set-intro">
        <div className="shared-set-cover" style={{ background }}>
          {set.coverImage ? <img src={set.coverImage} alt="" /> : <span>{set.sticker || set.icon || '📖'}</span>}
        </div>
        <div>
          <p className="eyebrow">SHARED STUDY SET{set.course && set.course !== 'General' ? ` · ${set.course}` : ''}</p>
          <h1>{set.title}</h1>
          <p>{set.description || `${set.cards?.length || 0} study cards to explore.`}</p>
        </div>
      </section>
      <section className="shared-cards">
        <h2>
          Study cards <small>{set.cards?.length || 0}</small>
        </h2>
        {(set.cards || []).map((card, index) => (
          <button
            type="button"
            key={index}
            className={`shared-card ${openCard === index ? 'is-open' : ''}`}
            onClick={() => setOpenCard(openCard === index ? -1 : index)}
          >
            <small>
              {openCard === index ? 'ANSWER' : 'QUESTION'} · {index + 1}
            </small>
            <span>{openCard === index ? card.answer : card.prompt}</span>
            <i>{openCard === index ? 'Hide answer' : 'Show answer'}</i>
          </button>
        ))}
      </section>
    </main>
  );
}
