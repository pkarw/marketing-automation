export type TemplateChange = {
    kind: 'added' | 'removed' | 'changed';
    path: string;
    label: string;
    before?: string;
    after?: string;
};
function asRecord(value: unknown): Record<string, unknown> | null {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        return null;
    return value as Record<string, unknown>;
}
function text(value: unknown): string {
    if (typeof value === 'string')
        return value;
    if (typeof value === 'number' || typeof value === 'boolean')
        return String(value);
    return '';
}
function collectBlocks(document: Record<string, unknown>): Array<{
    id: string;
    type: string;
    label: string;
}> {
    const sections = Array.isArray(document.sections) ? document.sections : [];
    const blocks: Array<{
        id: string;
        type: string;
        label: string;
    }> = [];
    for (const section of sections) {
        const sectionRecord = asRecord(section);
        const columns = Array.isArray(sectionRecord?.columns) ? sectionRecord.columns : [];
        for (const column of columns) {
            const columnRecord = asRecord(column);
            const columnBlocks = Array.isArray(columnRecord?.blocks) ? columnRecord.blocks : [];
            for (const block of columnBlocks) {
                const blockRecord = asRecord(block);
                if (!blockRecord)
                    continue;
                const id = text(blockRecord.id) || `block-${blocks.length + 1}`;
                const type = text(blockRecord.type) || 'block';
                const label = text(blockRecord.label) || text(blockRecord.title) || type;
                blocks.push({ id, type, label });
            }
        }
    }
    return blocks;
}
/**
 * Structural template diff for Email Studio and forms.
 *
 * The visual comparison lists subject, blocks and CTA fields. It never returns raw `{{...}}`
 * tokens as the primary line — sample values belong in the side-by-side preview.
 */
export function diffTemplateSnapshots(before: Record<string, unknown> | null | undefined, after: Record<string, unknown> | null | undefined): TemplateChange[] {
    const left = before ?? {};
    const right = after ?? {};
    const changes: TemplateChange[] = [];
    const beforeSubject = text(left.subject) || text(asRecord(left.locales)?.[text(left.defaultLocale) || 'en'] && asRecord(asRecord(left.locales)?.[text(left.defaultLocale) || 'en'])?.subject);
    const afterSubject = text(right.subject) || text(asRecord(right.locales)?.[text(right.defaultLocale) || 'en'] && asRecord(asRecord(right.locales)?.[text(right.defaultLocale) || 'en'])?.subject);
    if (beforeSubject !== afterSubject) {
        changes.push({
            kind: beforeSubject && afterSubject ? 'changed' : beforeSubject ? 'removed' : 'added',
            path: 'subject',
            label: 'Subject',
            before: beforeSubject || undefined,
            after: afterSubject || undefined,
        });
    }
    const beforeBlocks = collectBlocks(left);
    const afterBlocks = collectBlocks(right);
    const beforeIds = new Set(beforeBlocks.map((block) => block.id));
    const afterIds = new Set(afterBlocks.map((block) => block.id));
    for (const block of afterBlocks) {
        if (!beforeIds.has(block.id)) {
            changes.push({ kind: 'added', path: `block.${block.id}`, label: block.label, after: block.type });
        }
    }
    for (const block of beforeBlocks) {
        if (!afterIds.has(block.id)) {
            changes.push({ kind: 'removed', path: `block.${block.id}`, label: block.label, before: block.type });
            continue;
        }
        const next = afterBlocks.find((entry) => entry.id === block.id);
        if (next && (next.type !== block.type || next.label !== block.label)) {
            changes.push({
                kind: 'changed',
                path: `block.${block.id}`,
                label: next.label,
                before: `${block.type}:${block.label}`,
                after: `${next.type}:${next.label}`,
            });
        }
    }
    const beforeCta = text(left.ctaLabel) || text(asRecord(left.cta)?.label);
    const afterCta = text(right.ctaLabel) || text(asRecord(right.cta)?.label);
    if (beforeCta !== afterCta && (beforeCta || afterCta)) {
        changes.push({
            kind: beforeCta && afterCta ? 'changed' : beforeCta ? 'removed' : 'added',
            path: 'cta',
            label: 'CTA',
            before: beforeCta || undefined,
            after: afterCta || undefined,
        });
    }
    return changes;
}
