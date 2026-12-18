function stepsOf(value) {
    if (!value || typeof value !== 'object')
        return [];
    const steps = value.steps;
    return Array.isArray(steps) ? steps : [];
}
function text(value) {
    return JSON.stringify(value ?? null);
}
/**
 * A readable list of what changed between two saved campaign graphs.
 *
 * Step identity is the step id. A renamed subject or a different audience is called out on its
 * own line so the reviewer does not have to read the JSON to find it.
 */
export function diffCampaignGraphs(before, after) {
    const lines = [];
    const beforeSteps = stepsOf(before);
    const afterSteps = stepsOf(after);
    const beforeById = new Map(beforeSteps.filter((step) => step.id).map((step) => [step.id, step]));
    const afterById = new Map(afterSteps.filter((step) => step.id).map((step) => [step.id, step]));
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
    const beforeAudience = text(before?.audience);
    const afterAudience = text(after?.audience);
    if (beforeAudience !== afterAudience)
        lines.push({ kind: 'changed', area: 'audience', label: 'audience' });
    const beforeExit = text(before?.exit);
    const afterExit = text(after?.exit);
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
