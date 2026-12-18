/** First writer wins. A matched wait stays matched if the timeout tries to claim it, and the reverse. */
export type WaitStatus = 'waiting' | 'matched' | 'timed_out';
export function claimWaitStatus(current: WaitStatus, next: 'matched' | 'timed_out'): WaitStatus {
    return current === 'waiting' ? next : current;
}
