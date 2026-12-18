/**
 * What is wrong with a campaign, computed from the definition the author is looking at.
 *
 * Client-side on purpose. Publishing already refuses a campaign the server will not run; this is
 * the same news, on the node, before they press the button. It does not replace that check.
 */
import { readChildChains } from "../lib/engine/branches.js";
import { readVariants, SPLIT_STEP_TYPE } from "../lib/engine/split.js";
import type { CampaignStep } from "../lib/engine/types.js";
import type { UiFieldSpec } from "../lib/engine/registry.js";
import type { CampaignTriggerInput } from "../data/validators.js";
import { COPY_PLACEHOLDERS } from "../lib/interpolate.js";
import { compileEmailDocument } from "../lib/email/compile-document.js";
import { emailDocumentSchema } from "../lib/email/schema.js";
export type IssueSeverity = 'error' | 'warning';
export type NodeIssue = {
    nodeId: string;
    severity: IssueSeverity;
    messageKey: string;
};
export type ValidationStepMeta = {
    type: string;
    uiFields?: UiFieldSpec[];
    available?: boolean;
};
export type ValidationInput = {
    triggers: CampaignTriggerInput[];
    steps: CampaignStep[];
    stepsMeta?: ValidationStepMeta[];
    /** Content-block keys that exist, so `{{block:missing}}` can be told apart from a real one. */
    blockKeys?: string[];
    /**
     * HTML of the blocks this tenant has, keyed by block key.
     *
     * The unsubscribe check reads the message AFTER these are expanded. A footer that holds
     * `{{unsubscribeUrl}}` is a real link; warning on the raw `{{block:brand-footer}}` is a false alarm.
     */
    blockHtml?: Record<string, string>;
    /** False when no referral link template is configured. Omitted means "unknown, do not warn". */
    referralTemplateConfigured?: boolean;
    /** Event ids the palette currently marks unavailable. */
    unavailableEventIds?: string[];
};
const KNOWN_PATHS = new Set<string>([
    ...COPY_PLACEHOLDERS.map((token) => token.slice(2, -2)),
    'referral.code',
    'referral.url',
    'recommendations',
    'survey.nps',
    'shopUrl',
    'surveyUrl',
    'brand.companyLine',
    'brand.name',
    'product.title',
    'product.price',
    'product.imageUrl',
    'product.url',
    'ctaUrl',
    'firstName',
    'lastName',
    'name',
    'customer.firstName',
    'customer.lastName',
    'customer.name',
]);
const PLACEHOLDER = /\{\{\s*([\w.:-]+)(?:\s*\|\s*default:\s*(?:"[^"]*"|'[^']*'))?\s*\}\}/g;
const FALLBACK = /\{\{\s*[\w.]+\s*\|\s*default:\s*(?:"[^"]*"|'[^']*')\s*\}\}/;
const BROKEN_FALLBACK = /\{\{\s*[\w.]+\s*\|\s*default:[^}]*\}\}/g;
const UNSUBSCRIBE_LINK = /\{\{\s*unsubscribeUrl\s*\}\}/;
/**
 * Whether the message, once known content blocks are filled in, contains an unsubscribe link.
 *
 * One level, the same depth a send expands. A block that is not in `blocks` is left as written, so a
 * missing footer still warns rather than being treated as a link that is not there to read.
 */
export function containsUnsubscribeLink(html: string, blocks: Record<string, string> = {}): boolean {
    const expanded = html.replace(/\{\{\s*block:([a-z0-9][a-z0-9_-]{0,63})\s*\}\}/gi, (match, key: string) => {
        const body = blocks[key.toLowerCase()];
        return body === undefined ? match : body;
    });
    return UNSUBSCRIBE_LINK.test(expanded);
}
function isBlank(value: unknown): boolean {
    return value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
}
function walk(steps: CampaignStep[], visit: (step: CampaignStep, laneKey: string | null) => void, depth = 0): void {
    if (depth > 8)
        return;
    for (const step of steps) {
        visit(step, null);
        if (step.type !== SPLIT_STEP_TYPE) {
            for (const chain of readChildChains(step))
                walk(chain.steps, visit, depth + 1);
            continue;
        }
        for (const variant of readVariants(step)) {
            const inner = (nested: CampaignStep[], level: number) => {
                if (level > 5)
                    return;
                for (const child of nested) {
                    visit(child, variant.key);
                    if (child.type === SPLIT_STEP_TYPE) {
                        for (const nestedVariant of readVariants(child))
                            inner(nestedVariant.steps, level + 1);
                    }
                    else {
                        for (const chain of readChildChains(child))
                            inner(chain.steps, level + 1);
                    }
                }
            };
            if (variant.steps.length === 0) {
                // Empty lane is a warning on the split itself, recorded below.
            }
            inner(variant.steps, depth + 1);
        }
    }
}
function authoredCopy(step: CampaignStep): string {
    const subject = typeof step.params.subject === 'string' ? step.params.subject : '';
    const bodyHtml = typeof step.params.bodyHtml === 'string' ? step.params.bodyHtml : '';
    const parsed = emailDocumentSchema.safeParse(step.params.emailDocument);
    if (!parsed.success)
        return `${subject}\n${bodyHtml}`;
    const compiled = compileEmailDocument({ document: parsed.data });
    // A block document is judged on the mail the compiler emits, not on a JSON dump of the blocks.
    // Stringifying the document escapes a valid `default: "there"` into a form the fallback check rejects.
    if (parsed.data.editorMode !== 'html')
        return `${subject}\n${compiled.html}`;
    return `${subject}\n${bodyHtml}\n${compiled.html}`;
}
function isBlockDocument(step: CampaignStep): boolean {
    const parsed = emailDocumentSchema.safeParse(step.params.emailDocument);
    return parsed.success && parsed.data.editorMode !== 'html';
}
function placeholderIssues(step: CampaignStep, html: string, blockKeys: Set<string>, blockHtml: Record<string, string>): NodeIssue[] {
    const issues: NodeIssue[] = [];
    const seen = new Set<string>();
    // Block mail is compiled from known studio tokens (`{{firstName}}`, `{{shopUrl}}`, brand and product
    // fields, the unsubscribe link). Scanning it for "unrecognized" tokens flagged every starter.
    const blocksMode = isBlockDocument(step);
    if (!blocksMode)
        for (const match of html.matchAll(PLACEHOLDER)) {
            const token = match[1];
            if (token.startsWith('block:')) {
                const key = token.slice('block:'.length).toLowerCase();
                if (!blockKeys.has(key) && !seen.has(`block:${key}`)) {
                    seen.add(`block:${key}`);
                    issues.push({ nodeId: step.id, severity: 'error', messageKey: 'marketing_automation.validation.unknownBlock' });
                }
                continue;
            }
            const path = token.split('|')[0].trim();
            if (path.startsWith('trigger.') || KNOWN_PATHS.has(path))
                continue;
            const withFallback = new RegExp(`\\{\\{\\s*${path.replace(/\./g, '\\.')}\\s*\\|\\s*default:`).test(match[0]);
            if (!withFallback && !seen.has(path)) {
                seen.add(path);
                issues.push({ nodeId: step.id, severity: 'warning', messageKey: 'marketing_automation.validation.unknownPlaceholder' });
            }
        }
    if (!blocksMode)
        for (const match of html.matchAll(BROKEN_FALLBACK)) {
            if (FALLBACK.test(match[0]))
                continue;
            issues.push({ nodeId: step.id, severity: 'warning', messageKey: 'marketing_automation.validation.badFallback' });
            break;
        }
    if (!containsUnsubscribeLink(html, blockHtml)) {
        issues.push({ nodeId: step.id, severity: 'warning', messageKey: 'marketing_automation.validation.missingUnsubscribe' });
    }
    return issues;
}
export const TRIGGER_ENTRY_NODE_ID = 'trigger-entry';
export function validateCampaign(input: ValidationInput): NodeIssue[] {
    const issues: NodeIssue[] = [];
    const meta = new Map((input.stepsMeta ?? []).map((entry) => [entry.type, entry]));
    const blocks = new Set((input.blockKeys ?? []).map((key) => key.toLowerCase()));
    const blockHtml = Object.fromEntries(Object.entries(input.blockHtml ?? {}).map(([key, html]) => [key.toLowerCase(), html]));
    if (input.triggers.length === 0) {
        issues.push({
            nodeId: TRIGGER_ENTRY_NODE_ID,
            severity: 'error',
            messageKey: 'marketing_automation.validation.noTriggers',
        });
    }
    for (const trigger of input.triggers) {
        if (trigger.kind === 'event' && input.unavailableEventIds?.includes(trigger.eventId)) {
            issues.push({
                nodeId: TRIGGER_ENTRY_NODE_ID,
                severity: 'warning',
                messageKey: 'marketing_automation.validation.triggerUnavailable',
            });
            break;
        }
    }
    const seen = new Set<string>();
    walk(input.steps, (step) => {
        if (seen.has(step.id))
            return;
        seen.add(step.id);
        const fields = meta.get(step.type)?.uiFields ?? [];
        for (const field of fields) {
            if (!field.required)
                continue;
            if (field.name === 'bodyHtml' && step.params.emailDocument)
                continue;
            if (isBlank(step.params[field.name])) {
                issues.push({ nodeId: step.id, severity: 'error', messageKey: 'marketing_automation.validation.missingParam' });
                break;
            }
        }
        if (step.type === 'send_email' || step.type === 'nps_survey') {
            if (isBlank(step.params.subject) || (step.type === 'send_email' && isBlank(step.params.bodyHtml) && isBlank(step.params.bodyText) && !step.params.emailDocument)) {
                issues.push({ nodeId: step.id, severity: 'error', messageKey: 'marketing_automation.validation.missingCopy' });
            }
            else if (step.type === 'nps_survey' && isBlank(step.params.question)) {
                issues.push({ nodeId: step.id, severity: 'error', messageKey: 'marketing_automation.validation.missingCopy' });
            }
            issues.push(...placeholderIssues(step, authoredCopy(step), blocks, blockHtml));
        }
        if (step.type === 'wait') {
            const minutes = typeof step.params.minutes === 'number' ? step.params.minutes : Number(step.params.minutes);
            if (!Number.isFinite(minutes) || minutes <= 0) {
                issues.push({ nodeId: step.id, severity: 'error', messageKey: 'marketing_automation.validation.waitPositive' });
            }
        }
        if (step.type === SPLIT_STEP_TYPE) {
            const variants = readVariants(step);
            if (variants.length < 2) {
                issues.push({ nodeId: step.id, severity: 'error', messageKey: 'marketing_automation.validation.splitNeedsTwo' });
            }
            if (variants.some((variant) => variant.steps.length === 0)) {
                issues.push({ nodeId: step.id, severity: 'warning', messageKey: 'marketing_automation.validation.emptyBranch' });
            }
        }
        if (step.type === 'issue_referral_code' && input.referralTemplateConfigured === false) {
            issues.push({ nodeId: step.id, severity: 'warning', messageKey: 'marketing_automation.validation.referralTemplate' });
        }
    });
    return issues;
}
export function issuesForNode(issues: NodeIssue[], nodeId: string): NodeIssue[] {
    return issues.filter((issue) => issue.nodeId === nodeId);
}
export function worstSeverity(issues: NodeIssue[]): IssueSeverity | null {
    if (issues.some((issue) => issue.severity === 'error'))
        return 'error';
    if (issues.some((issue) => issue.severity === 'warning'))
        return 'warning';
    return null;
}
