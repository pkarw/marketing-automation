'use client';
import * as React from "react";
import { HISTORY_GROUP_MS, createHistory, historyPush, historyRedo, historyUndo } from "../../lib/canvas/history.js";
/**
 * Undo and redo for the journey canvas.
 *
 * Text edits land many times a second. They are grouped into one snapshot after 500ms of quiet,
 * and the stack keeps at least the last 50 of those snapshots.
 */
export function useCanvasHistory<T>(value: T, enabled: boolean, onRestore?: (value: T) => void): {
    canUndo: boolean;
    canRedo: boolean;
    undo: () => T | null;
    redo: () => T | null;
} {
    const history = React.useRef(createHistory(value));
    const skip = React.useRef(false);
    const [version, setVersion] = React.useState(0);
    const undoRef = React.useRef<() => T | null>(() => null);
    const redoRef = React.useRef<() => T | null>(() => null);
    const restoreRef = React.useRef(onRestore);
    restoreRef.current = onRestore;
    React.useEffect(() => {
        if (skip.current) {
            skip.current = false;
            return;
        }
        if (!enabled) {
            history.current = createHistory(value);
            setVersion((current) => current + 1);
            return;
        }
        const handle = window.setTimeout(() => {
            const next = historyPush(history.current, value);
            if (next === history.current)
                return;
            history.current = next;
            setVersion((current) => current + 1);
        }, HISTORY_GROUP_MS);
        return () => window.clearTimeout(handle);
    }, [value, enabled]);
    const restore = React.useCallback((direction: 'undo' | 'redo'): T | null => {
        const next = direction === 'undo' ? historyUndo(history.current) : historyRedo(history.current);
        if (next === history.current)
            return null;
        history.current = next;
        skip.current = true;
        setVersion((current) => current + 1);
        restoreRef.current?.(next.present);
        return next.present;
    }, []);
    undoRef.current = () => restore('undo');
    redoRef.current = () => restore('redo');
    React.useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            const target = event.target;
            if (target instanceof HTMLElement) {
                const tag = target.tagName;
                if (tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable)
                    return;
            }
            const meta = event.metaKey || event.ctrlKey;
            if (!meta)
                return;
            const key = event.key.toLowerCase();
            if (key === 'z' && !event.shiftKey) {
                event.preventDefault();
                undoRef.current();
            }
            else if ((key === 'z' && event.shiftKey) || (event.ctrlKey && key === 'y')) {
                event.preventDefault();
                redoRef.current();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);
    void version;
    return {
        canUndo: history.current.past.length > 0,
        canRedo: history.current.future.length > 0,
        undo: () => undoRef.current(),
        redo: () => redoRef.current(),
    };
}
