import type { EntityManager } from "@mikro-orm/postgresql";
import { createActorRetentionPrivacyHandler } from "@open-mercato/shared/modules/privacy-actor-retention";
import type { PrivacyEraseOptions, PrivacyEraseResult, PrivacyHandler, PrivacyRequest } from "@open-mercato/shared/modules/privacy";
import { MarketingApprovalComment, MarketingCampaignApproval, MarketingCampaignRevision, MarketingStaffPushThrottle, } from "../data/entities.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
function scopeWhere(scope: {
    tenantId: string;
    organizationId?: string;
}): Record<string, unknown> {
    if (!scope.organizationId)
        return { tenantId: scope.tenantId };
    return { tenantId: scope.tenantId, organizationId: scope.organizationId };
}
export function createMarketingAutomationStaffPrivacyHandler(em: EntityManager): PrivacyHandler {
    const actors = createActorRetentionPrivacyHandler([
        {
            table: 'marketing_campaign_revisions',
            count: (scope, actorId) => em.count(MarketingCampaignRevision, { ...scopeWhere(scope), actorId }),
        },
        {
            table: 'marketing_campaign_approvals',
            count: (scope, actorId) => em.count(MarketingCampaignApproval, {
                ...scopeWhere(scope),
                $or: [{ submittedBy: actorId }, { reviewedBy: actorId }],
            }),
        },
        {
            table: 'marketing_approval_comments',
            count: (scope, actorId) => em.count(MarketingApprovalComment, { ...scopeWhere(scope), authorId: actorId }),
        },
    ]);
    return {
        findSubjects: actors.findSubjects,
        countSubject: async (request) => {
            const base = await actors.countSubject(request);
            if (request.subject?.kind !== 'auth:user')
                return base;
            const throttles = await em.count(MarketingStaffPushThrottle, {
                ...scopeWhere(request.scope),
                userId: request.subject.id,
            });
            return {
                sections: [
                    ...base.sections,
                    ...(throttles > 0 ? [{ key: 'marketing_staff_push_throttles', records: throttles }] : []),
                ],
                files: 0,
            };
        },
        exportSubject: actors.exportSubject,
        eraseSubject: async (request: PrivacyRequest, opts: PrivacyEraseOptions): Promise<PrivacyEraseResult> => {
            const retained = await actors.eraseSubject(request, opts);
            if (request.subject?.kind !== 'auth:user')
                return retained;
            const where = { ...scopeWhere(request.scope), userId: request.subject.id };
            const throttles = await findWithDecryption(em, MarketingStaffPushThrottle, where, undefined, {
                tenantId: request.scope.tenantId,
                organizationId: request.scope.organizationId ?? null,
            });
            if (!opts.dryRun && throttles.length > 0) {
                // om-decryption-exempt: non-PII atomic write on a non-encrypted table
                await em.nativeDelete(MarketingStaffPushThrottle, { id: { $in: throttles.map((row) => row.id) } });
            }
            return {
                ...retained,
                deleted: retained.deleted + throttles.length,
                tableBreakdown: [
                    ...(retained.tableBreakdown ?? []),
                    ...(throttles.length > 0
                        ? [{ table: 'marketing_staff_push_throttles', action: 'delete' as const, count: throttles.length }]
                        : []),
                ],
            };
        },
    };
}
