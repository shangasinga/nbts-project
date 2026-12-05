import { useSyncExternalStore } from "react";

// Counts writes the server has not confirmed yet. Offline, Firestore keeps them on the
// device and their promises stay open until the connection returns.
let waiting = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function track<T>(write: Promise<T>): Promise<T> {
  waiting++;
  emit();
  return write.finally(() => {
    waiting--;
    emit();
  });
}

export function useWaitingWrites() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => waiting,
  );
}
