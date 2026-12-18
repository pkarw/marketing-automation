/** How many snapshots Undo can walk back through. */
export const HISTORY_LIMIT = 50;
/** Keystrokes closer together than this become one snapshot. */
export const HISTORY_GROUP_MS = 500;
export type History<T> = {
    past: T[];
    present: T;
    future: T[];
};
export function createHistory<T>(present: T): History<T> {
    return { past: [], present, future: [] };
}
export function historyPush<T>(history: History<T>, next: T): History<T> {
    if (Object.is(history.present, next))
        return history;
    return {
        past: [...history.past, history.present].slice(-HISTORY_LIMIT),
        present: next,
        future: [],
    };
}
export function historyUndo<T>(history: History<T>): History<T> {
    if (history.past.length === 0)
        return history;
    const present = history.past[history.past.length - 1];
    return {
        past: history.past.slice(0, -1),
        present,
        future: [history.present, ...history.future].slice(0, HISTORY_LIMIT),
    };
}
export function historyRedo<T>(history: History<T>): History<T> {
    if (history.future.length === 0)
        return history;
    const [present, ...future] = history.future;
    return {
        past: [...history.past, history.present].slice(-HISTORY_LIMIT),
        present,
        future,
    };
}
