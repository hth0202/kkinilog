import { useEffect, useRef } from 'react';
import { pushOverlay, removeOverlay } from '../utils/historyOverlay';

export function useHistoryBack(onClose) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closedByPopRef = useRef(false);

  useEffect(() => {
    closedByPopRef.current = false;
    const fn = () => {
      const closed = onCloseRef.current();
      if (closed && typeof closed.then === 'function') {
        closedByPopRef.current = true;
        return closed.then((result) => {
          if (result === false) closedByPopRef.current = false;
          return result;
        });
      }
      closedByPopRef.current = closed !== false;
      return closed;
    };
    pushOverlay(fn);
    return () => removeOverlay(fn, closedByPopRef.current);
  }, []);
}
