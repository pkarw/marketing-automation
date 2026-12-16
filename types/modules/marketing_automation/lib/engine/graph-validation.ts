import { isConditionGroup } from "./audience.js";
import { getStepDefinition } from "./steps.js";
import { detectCascadeCycles, KNOWN_EVENT_TRIGGER_IDS, KNOWN_SWEEP_SOURCE_IDS } from "./triggers.js";
import type { CampaignStep, ConditionExpression, TriggerSpec } from "./types.js";
export type GraphValidationIssue = {
    code: string;
    path?: string;
    detail?: string;
};
function validateStepsRecursive(steps: CampaignStep[], seenIds: Set<string>, issues: GraphValidationIssue[], pathPrefix = 'steps'): void {
    if (steps.length > 0 && steps[steps.length - 1].type === 'wait') {
        issues.push({
            code: 'marketing_automation.errors.trailingWait',
            path: `${pathPrefix}[${steps.length - 1}]`,
        });
    }
    steps.forEach((step, idx) => {
        const stepPath = `${pathPrefix}[${idx}]`;
        if (seenIds.has(step.id)) {
            issues.push({ code: 'marketing_automation.errors.duplicateStepId', path: stepPath, detail: step.id });
        }
        seenIds.add(step.id);
        const def = getStepDefinition(step.type);
        if (!def) {
            issues.push({ code: 'marketing_automation.errors.unknownStepType', path: stepPath, detail: step.type });
            return;
        }
        if (def.validateParams) {
            const err = def.validateParams(step.params ?? {});
            if (err) {
                issues.push({ code: 'marketing_automation.errors.invalidStepParams', path: stepPath, detail: err });
            }
        }
        if (step.type === 'split' && Array.isArray(step.params.variants)) {
            for (const variant of step.params.variants as Array<{
                key?: string;
                steps?: CampaignStep[];
            }>) {
                if (Array.isArray(variant.steps)) {
                    validateStepsRecursive(variant.steps, seenIds, issues, `${stepPath}.variants[${variant.key ?? ''}]`);
                }
            }
        }
    });
}
/**
 * Strict save-time validation for a campaign graph:
 * - Rejects unknown step types, invalid params, trailing waits, duplicate step ids
 * - Rejects duplicate or unknown triggers (schedule identity includes both interval and sweepSource)
 * - Refuses save-time cascade cycles (e.g., triggered by tag assigned + adds a tag)
 */
export function validateCampaignGraph(input: {
    triggers: TriggerSpec[];
    steps: CampaignStep[];
    reentryPolicy?: 'unlimited' | 'once' | 'cooldown';
    reentryCooldownDays?: number | null;
}): GraphValidationIssue[] {
    const issues: GraphValidationIssue[] = [];
    const seenTriggerKeys = new Set<string>();
    input.triggers.forEach((trigger, index) => {
        if (trigger.kind === 'event') {
            if (!KNOWN_EVENT_TRIGGER_IDS.has(trigger.eventId)) {
                issues.push({
                    code: 'marketing_automation.errors.unknownTrigger',
                    path: `triggers[${index}]`,
                    detail: trigger.eventId,
                });
            }
            const key = `event:${trigger.eventId}`;
            if (seenTriggerKeys.has(key)) {
                issues.push({
                    code: 'marketing_automation.errors.duplicateTrigger',
                    path: `triggers[${index}]`,
                    detail: trigger.eventId,
                });
            }
            seenTriggerKeys.add(key);
        }
        else {
            if (!KNOWN_SWEEP_SOURCE_IDS.has(trigger.sweepSource)) {
                issues.push({
                    code: 'marketing_automation.errors.unknownSweepSource',
                    path: `triggers[${index}]`,
                    detail: trigger.sweepSource,
                });
            }
            const key = `schedule:${trigger.sweepSource}:${trigger.scheduleValue}`;
            if (seenTriggerKeys.has(key)) {
                issues.push({
                    code: 'marketing_automation.errors.duplicateTrigger',
                    path: `triggers[${index}]`,
                    detail: key,
                });
            }
            seenTriggerKeys.add(key);
        }
    });
    if (input.reentryPolicy === 'cooldown' && (!input.reentryCooldownDays || input.reentryCooldownDays < 1)) {
        issues.push({ code: 'marketing_automation.errors.cooldownDaysRequired', path: 'definition.reentryCooldownDays' });
    }
    validateStepsRecursive(input.steps, new Set<string>(), issues);
    const cycles = detectCascadeCycles(input.triggers, input.steps);
    for (const eventId of cycles) {
        issues.push({
            code: 'marketing_automation.errors.cascadeCycle',
            path: 'triggers',
            detail: eventId,
        });
    }
    return issues;
}
function collectExpressionFields(expr: ConditionExpression | null | undefined, out: Set<string>): void {
    if (!expr)
        return;
    if (isConditionGroup(expr)) {
        for (const rule of expr.rules)
            collectExpressionFields(rule, out);
    }
    else {
        out.add(expr.field);
    }
}
/**
 * Score rules may never read `score.*` or `segments` (prevents feedback cycles).
 */
export function validateScoreRuleExpression(expr: ConditionExpression | null | undefined): string | null {
    const fields = new Set<string>();
    collectExpressionFields(expr, fields);
    for (const field of fields) {
        if (field === 'score' || field.startsWith('score.') || field === 'segments' || field.startsWith('segments.')) {
            return 'marketing_automation.errors.scoreRuleSelfReference';
        }
    }
    return null;
}
