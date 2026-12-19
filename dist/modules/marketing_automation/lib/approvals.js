import { MarketingApprovalComment, MarketingCampaignApproval, MarketingCampaignRevision, MarketingForm, MarketingBrandKit, } from "../data/entities.js";
import { authorMayApprove, editInvalidatesApproval, nextApprovalStatus, publishBlockedByReview, } from "./engine/approval.js";
import { runPreflightGuardrails } from "./engine/preflight.js";
import { loadActiveHoldouts } from "./holdout.js";
import { USER_TASKS } from "./external/tables.js";
import { inspectCampaignContent, contrastRatio } from "./preflight-inspect.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { markPrimarySticky, withMarketingXactLock } from "./concurrency.js";
export const ENTERPRISE_REVIEW_CONFIG = 'enterpriseReview';
export const REQUIRE_DIFFERENT_REVIEWER_CONFIG = 'requireDifferentReviewer';
export const WORKFLOWS_BRIDGE_CONFIG = 'approvalsWorkflowBridge';
export async function readReviewSettings(container, scope) {
    try {
        const service = container.resolve('moduleConfigService');
        const [enterpriseReview, requireDifferentReviewer, workflowsBridge] = await Promise.all([
            service.getValue('marketing_automation', ENTERPRISE_REVIEW_CONFIG, { defaultValue: false, scope }),
            service.getValue('marketing_automation', REQUIRE_DIFFERENT_REVIEWER_CONFIG, { defaultValue: false, scope }),
            service.getValue('marketing_automation', WORKFLOWS_BRIDGE_CONFIG, { defaultValue: false, scope }),
        ]);
        return {
            enterpriseReview: enterpriseReview === true || enterpriseReview === 'true',
            requireDifferentReviewer: requireDifferentReviewer === true || requireDifferentReviewer === 'true',
            workflowsBridge: workflowsBridge === true || workflowsBridge === 'true',
        };
    }
    catch {
        return { enterpriseReview: false, requireDifferentReviewer: false, workflowsBridge: false };
    }
}
async function currentRevisionId(em, scope, campaignId) {
    const latest = await findOneWithDecryption(em, MarketingCampaignRevision, { ...scope, campaignId }, { orderBy: { version: 'DESC' } }, scope);
    return latest ? String(latest.version) : '0';
}
export async function loadApproval(em, scope, resourceType, resourceId) {
    return findOneWithDecryption(em, MarketingCampaignApproval, { ...scope, resourceType, resourceId }, { orderBy: { submittedAt: 'DESC' } }, scope);
}
export async function invalidateApprovalOnEdit(em, scope, resourceType, resourceId) {
    const approval = await loadApproval(em, scope, resourceType, resourceId);
    if (!approval)
        return false;
    if (!editInvalidatesApproval(approval.status))
        return false;
    approval.status = 'draft';
    approval.reviewedBy = null;
    approval.reviewedAt = null;
    await em.flush();
    return true;
}
export async function assertPublishAllowed(em, container, scope, resourceType, resourceId) {
    const settings = await readReviewSettings(container, scope);
    if (!settings.enterpriseReview)
        return;
    const approval = await loadApproval(em, scope, resourceType, resourceId);
    const current = resourceType === 'campaign' ? await currentRevisionId(em, scope, resourceId) : (approval?.revisionId ?? '0');
    const blocked = publishBlockedByReview({
        enterpriseReview: true,
        status: approval?.status ?? 'draft',
        approvedRevisionId: approval?.revisionId ?? null,
        currentRevisionId: current,
    });
    if (blocked) {
        const error = new Error('Publishing requires a valid approval of the current revision');
        error.status = 409;
        error.code = 'marketing_automation.approvals.publishBlocked';
        throw error;
    }
}
export async function buildCampaignPreflight(em, scope, campaign, now) {
    const definition = (campaign.definition ?? {});
    const inspected = inspectCampaignContent(definition);
    const holdouts = await loadActiveHoldouts(em, scope, now, campaign.id);
    const kitRow = await findOneWithDecryption(em, MarketingBrandKit, {
        ...scope,
        salesChannelId: campaign.salesChannelId ?? null,
    }, undefined, scope) ?? await findOneWithDecryption(em, MarketingBrandKit, { ...scope, salesChannelId: null }, undefined, scope);
    const kit = (kitRow?.kit ?? {});
    const broadcast = (campaign.broadcastConfig ?? {});
    const hasSender = Boolean((typeof broadcast.fromName === 'string' && broadcast.fromName.trim())
        || (typeof broadcast.fromEmail === 'string' && broadcast.fromEmail.trim())
        || (typeof kit.footer?.companyLine === 'string' && kit.footer.companyLine.trim()));
    const sendPolicy = (definition.sendPolicy ?? {});
    const input = {
        promotional: true,
        hasUnsubscribeLink: inspected.hasUnsubscribeLink,
        hasSender,
        unresolvedVariables: inspected.unresolvedVariables,
        emptyCtaLinks: inspected.emptyCtaLinks,
        missingAltImages: inspected.missingAltImages,
        brandContrastRatio: contrastRatio(kit.colors?.text ?? kit.colors?.primary, kit.colors?.background),
        missingPreheader: inspected.missingPreheader,
        formRequiresConsent: false,
        formHasConsentField: true,
        stockZeroWithoutHide: false,
        stockLow: false,
        audienceSize: 0,
        activeDealGuardOff: sendPolicy.pauseOnOpenDeal === false,
        serviceGuardOff: sendPolicy.serviceGuard === false,
        activeHoldoutPercent: holdouts[0]?.holdoutPercent ?? null,
        defaultLocalePresent: inspected.defaultLocalePresent,
        missingLocaleShare: 0,
        senderBrandMismatch: Boolean(campaign.salesChannelId && kitRow && kitRow.salesChannelId && kitRow.salesChannelId !== campaign.salesChannelId),
    };
    return runPreflightGuardrails(input);
}
export async function submitForReview(em, scope, input) {
    return withMarketingXactLock(em, `approvals:${scope.tenantId}:${scope.organizationId}:${input.resourceType}:${input.resourceId}`, (tx) => submitForReviewLocked(tx, scope, input));
}
async function submitForReviewLocked(em, scope, input) {
    const revisionId = input.resourceType === 'campaign'
        ? await currentRevisionId(em, scope, input.resourceId)
        : '0';
    let approval = await loadApproval(em, scope, input.resourceType, input.resourceId);
    if (approval?.status === 'in_review') {
        const error = new Error('This resource is already in review');
        error.status = 409;
        error.code = 'marketing_automation.approvals.alreadyInReview';
        throw error;
    }
    const next = nextApprovalStatus(approval?.status ?? 'draft', 'submit');
    if (!next) {
        const error = new Error('Cannot submit this resource for review');
        error.status = 409;
        error.code = 'marketing_automation.approvals.cannotSubmit';
        throw error;
    }
    if (!approval) {
        approval = em.create(MarketingCampaignApproval, {
            id: crypto.randomUUID(),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            resourceType: input.resourceType,
            resourceId: input.resourceId,
            revisionId: revisionId ?? '0',
            status: next,
            submittedBy: input.submittedBy,
            submittedAt: input.now,
            guardrailsSnapshotJson: {},
        });
        em.persist(approval);
        await em.flush();
    }
    else {
        approval.status = next;
        approval.revisionId = revisionId ?? approval.revisionId;
        approval.submittedBy = input.submittedBy;
        approval.submittedAt = input.now;
        approval.reviewedBy = null;
        approval.reviewedAt = null;
    }
    if (input.comment) {
        em.persist(em.create(MarketingApprovalComment, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            approvalId: approval.id,
            authorId: input.submittedBy,
            body: input.comment,
            createdAt: input.now,
        }));
    }
    await em.flush();
    markPrimarySticky();
    return approval;
}
export async function reviewApproval(em, container, scope, input) {
    return withMarketingXactLock(em, `approvals:${scope.tenantId}:${scope.organizationId}:${input.approvalId}`, (tx) => reviewApprovalLocked(tx, container, scope, input));
}
async function reviewApprovalLocked(em, container, scope, input) {
    const approval = await findOneWithDecryption(em, MarketingCampaignApproval, { id: input.approvalId, ...scope }, undefined, scope);
    if (!approval)
        throw new Error('Approval not found');
    const settings = await readReviewSettings(container, scope);
    if (!authorMayApprove({
        requireDifferentReviewer: settings.requireDifferentReviewer,
        submittedBy: approval.submittedBy ?? null,
        reviewerId: input.reviewerId,
    })) {
        throw new Error('The author cannot approve their own revision');
    }
    if (input.decision === 'request_changes' && !input.comment?.trim()) {
        throw new Error('A comment is required to request changes');
    }
    const next = nextApprovalStatus(approval.status, input.decision === 'approve' ? 'approve' : 'request_changes');
    if (!next)
        throw new Error('This approval is not in review');
    approval.status = next;
    approval.reviewedBy = input.reviewerId;
    approval.reviewedAt = input.now;
    if (input.comment) {
        em.persist(em.create(MarketingApprovalComment, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            approvalId: approval.id,
            authorId: input.reviewerId,
            body: input.comment,
            createdAt: input.now,
        }));
    }
    await em.flush();
    markPrimarySticky();
    return approval;
}
export async function writeApprovalAudit(container, scope, input) {
    try {
        const service = container.resolve('actionLogService');
        await service.log({
            commandId: input.commandId,
            actionLabel: input.commandId,
            resourceKind: 'marketing_automation.approval',
            resourceId: input.resourceId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            actorUserId: input.actorId,
            commandPayload: { revisionId: input.revisionId, comment: input.comment ?? null },
            context: { correlation: { revisionId: input.revisionId } },
        });
    }
    catch {
        // audit_logs may be absent; the approval row itself remains the source of truth.
    }
}
export async function notifyReviewer(container, em, input) {
    if (!input.recipientUserId)
        return;
    try {
        const factory = container.resolve('notificationService');
        const service = typeof factory === 'function' ? factory({ em }) : factory;
        await service.create({
            recipientUserId: input.recipientUserId,
            title: input.title,
            body: input.body,
            href: input.href,
        });
    }
    catch {
        try {
            const { createNotificationService } = await import("@open-mercato/core/modules/notifications/lib/notificationService");
            const service = createNotificationService({ em, eventBus: { emit: async () => undefined } });
            await service.create({
                recipientUserId: input.recipientUserId,
                type: 'marketing_automation.approval',
                title: input.title,
                body: input.body,
            }, { tenantId: null, organizationId: null });
        }
        catch {
            // notifications optional
        }
    }
}
export async function maybeCreateWorkflowTask(em, enabled) {
    if (!enabled)
        return null;
    try {
        const rows = await em.execute(`select to_regclass('${USER_TASKS}') is not null as present`);
        if (!rows?.[0]?.present)
            return null;
        return null;
    }
    catch {
        return null;
    }
}
export { MarketingForm };
