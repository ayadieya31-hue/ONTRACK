import { useEffect, useRef } from 'react';

/**
 * Keeps a ref pointing at the latest value of `value`.
 * Lets an effect read the current value without re-running every time it changes
 * (the effect's own dependency list decides when it runs). Call it before the
 * effects that read it, so the ref is already updated when they run.
 */
export function useLatest(value) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
