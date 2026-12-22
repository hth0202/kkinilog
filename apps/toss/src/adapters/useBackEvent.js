import { useEffect, useRef } from 'react';
import { graniteEvent } from '@apps-in-toss/web-framework';

// active인 동안만 토스 뒤로가기를 가로챈다. 아니면 토스 기본 동작(미니앱 종료)에 맡긴다.
export function useBackEvent(active, handler) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!active) return undefined;
    let cleanup;
    try {
      cleanup = graniteEvent.addEventListener('backEvent', {
        onEvent: () => handlerRef.current(),
        onError: () => {},
      });
    } catch {
      /* 토스 웹뷰가 아닌 환경 */
    }
    return () => {
      try {
        cleanup?.();
      } catch {
        /* ignore */
      }
    };
  }, [active]);
}
