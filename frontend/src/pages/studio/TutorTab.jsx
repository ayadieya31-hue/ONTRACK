import React from 'react';
import { renderStudyMarkdown } from '../../utils/studyMarkdown.jsx';

/** "tutor" tab of the study set studio. State and handlers live in StudySetStudio and arrive as props. */
export default function TutorTab({
  chatBottomRef,
  chatBusy,
  handleSendSparky,
  inputMessage,
  messages,
  setInputMessage
}) {
  return (
    <section className="studio-tab-view tutor-view">
      <div className="tutor-chat-container">
        <div className="tutor-chat-messages">
          {messages.map((msg, i) => (
            <div key={i} className={`chat-message-row ${msg.role}`}>
              {msg.role === 'assistant' && (
                <div className="sparky-chat-avatar">
                  <img src="/assets/ontrack/mascot-mark.svg" alt="Sparky" />
                </div>
              )}
              <div className="chat-bubble">
                <div className="chat-markdown">{renderStudyMarkdown(msg.content)}</div>
              </div>
            </div>
          ))}
          {chatBusy && (
            <div className="chat-message-row assistant">
              <div className="sparky-chat-avatar">
                <img src="/assets/ontrack/mascot-mark.svg" alt="Sparky" />
              </div>
              <div className="chat-bubble typing">
                <span>Sparky is thinking...</span>
              </div>
            </div>
          )}
          <div ref={chatBottomRef}></div>
        </div>

        <div className="tutor-chips-bar">
          <span>Quick Questions:</span>
          <button type="button" onClick={() => setInputMessage('Explain the hardest concept like I am 5')}>
            Explain like I'm 5
          </button>
          <button type="button" onClick={() => setInputMessage('Give me 3 practice multiple choice questions')}>
            Quiz me on this
          </button>
          <button type="button" onClick={() => setInputMessage('Give me a memorable mnemonic for exam day')}>
            Make a Mnemonic
          </button>
        </div>

        <form onSubmit={handleSendSparky} className="tutor-input-form">
          <input
            type="text"
            placeholder="Ask Sparky any question about this study set..."
            value={inputMessage}
            onChange={e => setInputMessage(e.target.value)}
            disabled={chatBusy}
          />
          <button type="submit" disabled={chatBusy || !inputMessage.trim()}>
            Send →
          </button>
        </form>
      </div>
    </section>
  );
}
