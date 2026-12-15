import React from 'react';
import Icon from '../../components/Icon.jsx';
import { renderStudyMarkdown } from '../../utils/studyMarkdown.jsx';
import { hasPlan } from '../../utils/plans.js';

/** Sparky tutor chat panel. State and handlers live in StudySetStudio and arrive as props. */
export default function SparkyChatPanel({
  acceptGuidedPlan,
  beginGuidedSession,
  chatBottomRef,
  chatBusy,
  currentPlanTopic,
  guidedChooserOpen,
  guidedMode,
  guidedPlan,
  guidedPlanBusy,
  guidedPlanEdit,
  guidedPlanEditing,
  guidedPlanError,
  handleSendSparky,
  hasDefaultChat,
  inputMessage,
  messages,
  requestGuidedPlan,
  resumeSavedGuidedSession,
  reviseGuidedPlan,
  savedGuidedPlan,
  setGuidedChooserOpen,
  setGuidedMode,
  setGuidedPlan,
  setGuidedPlanEdit,
  setGuidedPlanEditing,
  setGuidedPlanError,
  setInputMessage,
  setMessages,
  setNotice,
  setUploadModalOpen,
  startFreshGuidedSession,
  studySet,
  toggleChat,
  user
}) {
  return (
    <aside className="studyset-chat-panel" aria-label="Sparky chat">
      <header className="studyset-chat-header">
        <button
          type="button"
          className="studyset-chat-title"
          onClick={() => setNotice('Sparky is your study set tutor.')}
        >
          Chat <span>⌄</span>
        </button>
        <span className="studyset-chat-header-spacer" />
        <button
          type="button"
          aria-label="New chat"
          onClick={() => {
            setMessages([
              {
                role: 'assistant',
                content: `Hi there! I am Sparky, your AI tutor for “${studySet.title}”. What would you like to explore?`
              }
            ]);
            setGuidedPlan(null);
            setGuidedPlanError('');
            setInputMessage('');
            setGuidedChooserOpen(true);
          }}
        >
          ＋
        </button>
        <button type="button" aria-label="Collapse chat" onClick={() => toggleChat(false)}>
          ⇥
        </button>
      </header>
      <div className="studyset-chat-content">
        <img src="/assets/ontrack/mascot-mark.svg" alt="" />
        <h2>
          {guidedPlanBusy
            ? 'Putting your plan together…'
            : guidedPlan
              ? 'Your study plan'
              : hasDefaultChat
                ? 'How can I help?'
                : 'Let’s keep learning.'}
        </h2>
        {guidedPlanBusy && !guidedPlan ? (
          <p className="guided-plan-loading">
            <span />
            Building a study plan from your materials…
          </p>
        ) : guidedPlan ? (
          <>
            <section className="guided-plan-card" aria-live="polite">
              <h3>
                <Icon name="layers" size={17} />
                {guidedPlan.title}
              </h3>
              <ol>
                {guidedPlan.steps.map((step, index) => (
                  <li key={`${step.action}-${index}`}>
                    <span className={`guided-plan-step-icon ${step.action}`}>
                      <Icon
                        name={
                          step.action === 'read'
                            ? 'bookOpen'
                            : step.action === 'flashcards'
                              ? 'cards'
                              : step.action === 'quiz'
                                ? 'check'
                                : step.action === 'test'
                                  ? 'fileText'
                                  : 'chat'
                        }
                        size={16}
                      />
                    </span>
                    <span>{step.label}</span>
                  </li>
                ))}
              </ol>
              <p>{guidedPlan.rationale}</p>
              {guidedPlan.status === 'accepted' ? (
                <div className="guided-plan-accepted">
                  <Icon name="check" size={15} /> Plan accepted · session started
                </div>
              ) : (
                <>
                  {guidedPlanEditing && (
                    <div className="guided-plan-edit">
                      <label htmlFor="guided-plan-edit">What would you like to change?</label>
                      <textarea
                        id="guided-plan-edit"
                        rows="2"
                        value={guidedPlanEdit}
                        onChange={event => setGuidedPlanEdit(event.target.value)}
                        placeholder="e.g. Spend more time on definitions, then give me a short quiz."
                      />
                      <button
                        type="button"
                        onClick={reviseGuidedPlan}
                        disabled={guidedPlanBusy || !guidedPlanEdit.trim()}
                      >
                        {guidedPlanBusy ? 'Updating…' : 'Update plan'}
                      </button>
                    </div>
                  )}
                  {guidedPlanError && (
                    <p className="guided-plan-error" role="alert">
                      {guidedPlanError}
                    </p>
                  )}
                  <div className="guided-plan-actions">
                    <span>Ready to begin?</span>
                    <button
                      type="button"
                      className="guided-plan-accept"
                      onClick={acceptGuidedPlan}
                      disabled={guidedPlanBusy || chatBusy}
                    >
                      {chatBusy ? 'Starting…' : 'Accept Plan'}
                    </button>
                    <button
                      type="button"
                      className="guided-plan-edit-toggle"
                      onClick={() => setGuidedPlanEditing(value => !value)}
                      disabled={guidedPlanBusy}
                    >
                      {guidedPlanEditing ? 'Cancel edits' : 'Make some edits…'}
                    </button>
                  </div>
                </>
              )}
            </section>
            {guidedPlan.status === 'accepted' && (
              <div className="studyset-chat-messages">
                {messages
                  .filter(
                    message => !(message.role === 'assistant' && message.content.startsWith('Hi there! I am Sparky'))
                  )
                  .map((message, index) => (
                    <div className={message.role} key={`${message.role}-${index}`}>
                      <div className="studyset-chat-message-content">{renderStudyMarkdown(message.content)}</div>
                    </div>
                  ))}
                {chatBusy && <p className="assistant">Sparky is thinking…</p>}
                <div ref={chatBottomRef} />
              </div>
            )}
          </>
        ) : hasDefaultChat ? (
          <>
            <div className="studyset-chat-suggestions">
              <button type="button" onClick={() => setInputMessage('What is this study set about?')}>
                ✧ &nbsp;What is this study set about?
              </button>
              <button type="button" onClick={() => beginGuidedSession(studySet.title)}>
                ▤ &nbsp;Create a study plan for me
              </button>
              <button type="button" onClick={() => setInputMessage('Generate flashcards for this set')}>
                ▱ &nbsp;Generate flashcards for this set
              </button>
              <button
                type="button"
                className="chat-view-more"
                onClick={() => setInputMessage('Give me another study suggestion')}
              >
                View More
              </button>
            </div>
            <div className="studyset-chat-pills">
              <button type="button" onClick={() => setInputMessage('Suggest ways to study this set')}>
                ✧ Prompts
              </button>
              <button type="button" onClick={() => setNotice('Study plugins are not connected in this OnTrack build.')}>
                ♧ Plugins
              </button>
            </div>
            <button type="button" className="studyset-guided-session" onClick={() => beginGuidedSession()}>
              ⌁ &nbsp;Start a Guided Session
              {!hasPlan(user, 'premium') && <span className="pro-lock-pill">PRO</span>} <b>→</b>
            </button>
          </>
        ) : (
          <div className="studyset-chat-messages">
            {messages
              .filter(message => !(message.role === 'assistant' && message.content.startsWith('Hi there! I am Sparky')))
              .map((message, index) => (
                <p className={message.role} key={`${message.role}-${index}`}>
                  {message.content}
                </p>
              ))}
            {chatBusy && <p className="assistant">Sparky is thinking…</p>}
            <div ref={chatBottomRef} />
          </div>
        )}
        {guidedPlanError && !guidedPlan && (
          <div className="guided-plan-error" role="alert">
            {guidedPlanError}
            <button type="button" onClick={() => requestGuidedPlan(currentPlanTopic?.title || studySet.title)}>
              Try again
            </button>
          </div>
        )}
      </div>
      {guidedChooserOpen && (
        <div
          className="guided-session-overlay"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setGuidedChooserOpen(false);
          }}
        >
          <section role="dialog" aria-modal="true" aria-labelledby="guided-session-title">
            <button
              type="button"
              className="guided-session-close"
              aria-label="Close"
              onClick={() => setGuidedChooserOpen(false)}
            >
              ×
            </button>
            <h2 id="guided-session-title">What would you like to do?</h2>
            <p>Choose how you want Sparky to help with {studySet.title}.</p>
            {savedGuidedPlan && (
              <button type="button" onClick={resumeSavedGuidedSession}>
                <Icon name="play" size={16} /> Resume Guided: {savedGuidedPlan.goal || savedGuidedPlan.title}
              </button>
            )}
            <button type="button" onClick={startFreshGuidedSession}>
              <Icon name="plus" size={16} /> Create new guided session
            </button>
            <button
              type="button"
              className="guided-session-secondary"
              onClick={() => {
                setGuidedChooserOpen(false);
                setGuidedMode(false);
                setGuidedPlan(null);
              }}
            >
              Something else…
            </button>
          </section>
        </div>
      )}
      <form className="studyset-chat-composer" onSubmit={handleSendSparky}>
        <textarea
          rows="2"
          value={inputMessage}
          onChange={event => setInputMessage(event.target.value)}
          placeholder="Ask your AI tutor anything…"
          disabled={chatBusy || guidedPlanBusy || Boolean(guidedPlan && guidedPlan.status !== 'accepted')}
        />
        <button
          type="submit"
          aria-label="Send message"
          disabled={
            chatBusy || guidedPlanBusy || (guidedPlan && guidedPlan.status !== 'accepted') || !inputMessage.trim()
          }
        >
          {chatBusy ? '…' : '↑'}
        </button>
        <div>
          <button type="button" onClick={() => setUploadModalOpen(true)} aria-label="Attach material">
            ＋
          </button>
          <button
            type="button"
            aria-pressed={guidedMode}
            onClick={() =>
              guidedMode
                ? setGuidedMode(false)
                : beginGuidedSession(guidedPlan?.goal || currentPlanTopic?.title || studySet.title)
            }
          >
            ⌁ &nbsp;{guidedMode ? 'Guided' : 'Direct'}
          </button>
        </div>
      </form>
    </aside>
  );
}
