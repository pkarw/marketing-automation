const FORK_TYPES = new Set(['if_else', 'wait_for_event']);
const BRANCH_LABELS: Record<string, [
    string,
    string
]> = {
    yes: ['marketing_automation.canvas.branch.yes', 'Yes'],
    no: ['marketing_automation.canvas.branch.no', 'No'],
    matched: ['marketing_automation.canvas.branch.occurred', 'Event occurred'],
    timeout: ['marketing_automation.canvas.branch.elapsed', 'Time elapsed'],
};
const FORK_ORDER = ['yes', 'no', 'matched', 'timeout'];
/**
 * The line under a branching node.
 *
 * An if/else or a wait names its branches in the reader's language and does not prefix them with
 * "Variant A". A raw translation key is never shown.
 */
export function branchSummary(stepType: string, variants: Array<{
    key: string;
    label?: string;
}>, translate: (key: string, fallback: string) => string): string {
    const fork = FORK_TYPES.has(stepType);
    const ordered = fork
        ? [...variants].sort((left, right) => FORK_ORDER.indexOf(left.key) - FORK_ORDER.indexOf(right.key))
        : variants;
    return ordered.map((variant, index) => humanBranch(variant, index, fork, translate)).join(' / ');
}
function humanBranch(variant: {
    key: string;
    label?: string;
}, index: number, fork: boolean, translate: (key: string, fallback: string) => string): string {
    const known = BRANCH_LABELS[variant.key];
    if (fork && known)
        return translate(known[0], known[1]);
    const written = variant.label?.startsWith('marketing_automation.')
        ? translate(variant.label, known?.[1] ?? variant.key)
        : variant.label;
    if (fork)
        return written || variant.key;
    const letter = translate('marketing_automation.canvas.variant.letter', 'Variant {letter}')
        .replace('{letter}', String.fromCharCode(65 + index));
    return written ? `${letter} — ${written}` : letter;
}
