export type DiffLine = {
    kind: 'added' | 'changed' | 'removed';
    area: 'step' | 'audience' | 'exit' | 'subject' | 'block';
    label: string;
};
type StepLike = {
    id?: string;
    type?: string;
    params?: Record<string, unknown>;
};
function stepsOf(value: unknown): StepLike[] {
    if (!value || typeof value !== 'object')
        return [];
    const steps = (value as {
        steps?: unknown;
    }).steps;
    return Array.isArray(steps) ? steps as StepLike[] : [];
}
function text(value: unknown): string {
    return JSON.stringify(value ?? null);
}
/**
 * A readable list of what changed between two saved campaign graphs.
 *
 * Step identity is the step id. A renamed subject or a different audience is called out on its
 * own line so the reviewer does not have to read the JSON to find it.
 */
export function diffCampaignGraphs(before: unknown, after: unknown): DiffLine[] {
    const lines: DiffLine[] = [];
    const beforeSteps = stepsOf(before);
    const afterSteps = stepsOf(after);
    const beforeById = new Map(beforeSteps.filter((step) => step.id).map((step) => [step.id as string, step]));
    const afterById = new Map(afterSteps.filter((step) => step.id).map((step) => [step.id as string, step]));
    for (const [id, step] of afterById) {
        const previous = beforeById.get(id);
        if (!previous)
            lines.push({ kind: 'added', area: 'step', label: step.type ?? id });
        else if (previous.type !== step.type)
            lines.push({ kind: 'changed', area: 'step', label: `${previous.type ?? id} -> ${step.type ?? id}` });
    }
    for (const [id, step] of beforeById) {
        if (!afterById.has(id))
            lines.push({ kind: 'removed', area: 'step', label: step.type ?? id });
    }
    const beforeAudience = text((before as {
        audience?: unknown;
    } | null)?.audience);
    const afterAudience = text((after as {
        audience?: unknown;
    } | null)?.audience);
    if (beforeAudience !== afterAudience)
        lines.push({ kind: 'changed', area: 'audience', label: 'audience' });
    const beforeExit = text((before as {
        exit?: unknown;
    } | null)?.exit);
    const afterExit = text((after as {
        exit?: unknown;
    } | null)?.exit);
    if (beforeExit !== afterExit)
        lines.push({ kind: 'changed', area: 'exit', label: 'exit' });
    for (const [id, step] of afterById) {
        const previous = beforeById.get(id);
        if (!previous || step.type !== 'send_email')
            continue;
        const beforeSubject = String(previous.params?.subject ?? '');
        const afterSubject = String(step.params?.subject ?? '');
        if (beforeSubject !== afterSubject)
            lines.push({ kind: 'changed', area: 'subject', label: id });
        const beforeBlocks = text(previous.params?.emailDocument);
        const afterBlocks = text(step.params?.emailDocument);
        if (beforeBlocks !== afterBlocks)
            lines.push({ kind: 'changed', area: 'block', label: id });
    }
    return lines;
}
