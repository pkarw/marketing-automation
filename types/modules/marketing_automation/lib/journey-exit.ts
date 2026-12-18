import type { EntityManager } from "@mikro-orm/postgresql";
import { reportError } from "@open-mercato/telemetry";
import type { ConditionExpression } from "@open-mercato/core/modules/business_rules/lib/expression-evaluator";
import { shouldExit } from "./engine/exit.js";
import type { EngineLogger, SubjectDocument } from "./engine/types.js";
import { buildSubjectDocument, loadSinceAggregate } from "./subject-document.js";
import type { SubjectScope } from "./subject-document.js";
const reported = new Set<string>();
/**
 * Whether this run should stop before the next step.
 *
 * Built only when the campaign has an exit condition. A throw — a missing table, a bad expression —
 * is reported once per campaign per process and treated as "do not exit". Stopping every journey
 * because the guard broke is the failure this exists to avoid.
 */
export async function campaignExitMatches(em: EntityManager, scope: SubjectScope, input: {
    campaignId: string;
    subjectEntityId: string;
    expression: ConditionExpression | null | undefined;
    startedAt: Date;
    now: Date;
    logger: EngineLogger;
}): Promise<boolean> {
    if (!input.expression)
        return false;
    try {
        const subject = await buildSubjectDocument(em, input.subjectEntityId, scope, {}, input.now);
        const since = await loadSinceAggregate(em, input.subjectEntityId, scope, input.startedAt, input.now);
        const withSince: SubjectDocument = { ...subject, since };
        return shouldExit(withSince, input.expression, input.logger, input.now, input.campaignId);
    }
    catch (error) {
        if (!reported.has(input.campaignId)) {
            reported.add(input.campaignId);
            reportError(error, {
                module: 'marketing_automation',
                code: 'marketing_automation.exit_evaluation_failed',
                attributes: { campaignId: input.campaignId },
            });
        }
        input.logger.error('[internal] marketing exit evaluation failed open', {
            campaignId: input.campaignId,
            error: error instanceof Error ? error.message : String(error),
        });
        return false;
    }
}
