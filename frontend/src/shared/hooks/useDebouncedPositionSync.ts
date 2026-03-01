import { useRef } from 'react';

interface PositionPayload {
  personId: number;
  x: number;
  y: number;
}

export const useDebouncedPositionSync = (
  callback: (payload: PositionPayload) => Promise<unknown>,
  delay = 400
): ((payload: PositionPayload) => void) => {
  const timers = useRef<Record<number, number>>({});

  return (payload: PositionPayload) => {
    if (timers.current[payload.personId]) {
      window.clearTimeout(timers.current[payload.personId]);
    }

    timers.current[payload.personId] = window.setTimeout(() => {
      void callback(payload);
      delete timers.current[payload.personId];
    }, delay);
  };
};
