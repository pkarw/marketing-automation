export type PreviewDiff = {
    added: string[];
    changed: string[];
    removed: string[];
};
function stepLabels(definition: unknown): string[] {
    if (!definition || typeof definition !== 'object')
        return [];
    const steps = (definition as {
        steps?: unknown;
    }).steps;
    if (!Array.isArray(steps))
        return [];
    return steps.map((step, index) => {
        const typed = step as {
            id?: string;
            type?: string;
        };
        return `${typed.id ?? index + 1}:${typed.type ?? 'step'}`;
    });
}
export function diffStepLists(before: unknown, after: unknown): PreviewDiff {
    const left = new Set(stepLabels(before));
    const right = new Set(stepLabels(after));
    return {
        added: [...right].filter((line) => !left.has(line)),
        changed: [],
        removed: [...left].filter((line) => !right.has(line)),
    };
}
export function diffNamedFields(before: Record<string, unknown> | null, after: Record<string, unknown>): PreviewDiff {
    const added: string[] = [];
    const changed: string[] = [];
    const removed: string[] = [];
    const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after)]);
    for (const key of keys) {
        const previous = before?.[key];
        const next = after[key];
        if (previous === undefined && next !== undefined)
            added.push(key);
        else if (previous !== undefined && next === undefined)
            removed.push(key);
        else if (JSON.stringify(previous) !== JSON.stringify(next))
            changed.push(key);
    }
    return { added, changed, removed };
}
