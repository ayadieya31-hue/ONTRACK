import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const ConfirmContext = createContext(null);

/**
 * In-app replacement for window.confirm, styled like the other OnTrack dialogs.
 *
 *   const confirm = useConfirm();
 *   if (!await confirm({ title: 'Delete set?', message: '…', confirmLabel: 'Delete', danger: true })) return;
 */
export function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const confirmButtonRef = useRef(null);

  const confirm = useCallback(
    options =>
      new Promise(resolve => {
        setDialog({ title: 'Are you sure?', confirmLabel: 'Confirm', cancelLabel: 'Cancel', ...options, resolve });
      }),
    []
  );

  const close = useCallback(result => {
    setDialog(current => {
      current?.resolve(result);
      return null;
    });
  }, []);

  useEffect(() => {
    if (!dialog) return undefined;
    confirmButtonRef.current?.focus();
    const onKey = event => {
      if (event.key === 'Escape') close(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, close]);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {dialog && (
        <div
          className="set-modal-backdrop"
          style={{ zIndex: 1000 }}
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget) close(false);
          }}
        >
          <div
            className="set-modal group-modal"
            style={{ width: 'min(460px, 100%)' }}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            aria-describedby="confirm-dialog-message"
          >
            <header>
              <h2 id="confirm-dialog-title">{dialog.title}</h2>
              <button type="button" aria-label="Close" onClick={() => close(false)}>
                ×
              </button>
            </header>
            <p id="confirm-dialog-message">{dialog.message}</p>
            <footer>
              <button type="button" className="soft-action" onClick={() => close(false)}>
                {dialog.cancelLabel}
              </button>
              <button
                ref={confirmButtonRef}
                type="button"
                className="solid-action"
                style={dialog.danger ? { background: '#b42318', borderColor: '#b42318' } : undefined}
                onClick={() => close(true)}
              >
                {dialog.confirmLabel}
              </button>
            </footer>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error('useConfirm must be used inside ConfirmProvider.');
  return confirm;
}
