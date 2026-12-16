import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_VISIBLE_NOTICES, NOTICE_AUTO_DISMISS_MS } from '../constants/config';

/** Inline notices. Errors stay until dismissed; low-priority info clears itself. */
export function useNotices() {
  const [notices, setNotices] = useState([]);
  const timers = useRef(new Map());
  const nextId = useRef(0);

  const dismissNotice = useCallback((id) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setNotices((current) => current.filter((notice) => notice.id !== id));
  }, []);

  const pushNotice = useCallback(
    (notice) => {
      nextId.current += 1;
      const id = nextId.current;
      setNotices((current) => [...current, { ...notice, id }].slice(-MAX_VISIBLE_NOTICES));
      if (notice.autoDismiss) {
        timers.current.set(
          id,
          setTimeout(() => dismissNotice(id), NOTICE_AUTO_DISMISS_MS),
        );
      }
    },
    [dismissNotice],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((timer) => clearTimeout(timer));
      pending.clear();
    };
  }, []);

  return { notices, pushNotice, dismissNotice };
}
