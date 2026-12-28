import { useEffect, useRef } from 'react';

/** Closes on a press outside the returned ref, or on Escape. */
export default function usePopover(open, close) {
  const ref = useRef(null);
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => !ref.current?.contains(e.target) && latest.current(false);
    const escape = (e) => e.key === 'Escape' && latest.current(true);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  return ref;
}
