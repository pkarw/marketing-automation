import { evaluateExpression } from "@open-mercato/core/modules/business_rules/lib/expression-evaluator";
import type { ConditionExpression } from "@open-mercato/core/modules/business_rules/lib/expression-evaluator";
import { matchesAudience } from "./audience.js";
import type { EngineLogger, SubjectDocument } from "./types.js";
/**
 * Whether a journey's stop condition is true.
 *
 * Fail open. An audience that throws sends nothing, which is the safe failure for one subject.
 * An exit condition that throws would stop every subject in the campaign, so a broken expression
 * degrades to "the guard is absent" and the caller reports it. `matchesAudience` already swallows
 * its own errors as "not a member"; this function asks the evaluator directly so a throw stays a
 * throw and the caller can tell "did not match" from "could not decide".
 */
export const EXIT_ERROR_RESULT = false;
export function shouldExit(subject: SubjectDocument, expression: ConditionExpression | null | undefined, logger: EngineLogger, now: Date = new Date(), campaignId?: string): boolean {
    if (!expression)
        return false;
    const verdict = exitMatchedOrThrew(subject, expression, now);
    if (verdict.failed) {
        logger.error('[internal] marketing exit expression failed', { campaignId });
        return EXIT_ERROR_RESULT;
    }
    // `matchesAudience` applies the missing-operand veto. A throw was already refused above.
    return matchesAudience(expression, subject, { now, logger, campaignId });
}
/**
 * The audience evaluator catches its own throws, so a test (and the dispatcher) can ask this
 * instead when it needs to know the expression blew up rather than merely not matching.
 */
export function exitMatchedOrThrew(subject: SubjectDocument, expression: ConditionExpression | null | undefined, now: Date = new Date()): {
    matched: boolean;
    failed: boolean;
} {
    if (!expression)
        return { matched: false, failed: false };
    try {
        const matched = evaluateExpression(expression, subject, { now, today: now });
        return { matched: matched === true, failed: false };
    }
    catch {
        return { matched: false, failed: true };
    }
}
