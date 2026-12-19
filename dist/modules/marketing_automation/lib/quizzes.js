import { MarketingQuizConfig, MarketingQuizSession } from "../data/entities.js";
import { readCapabilities } from "./capabilities.js";
import { filterAvailableSkus, mapAnswersToCustomFields, matchRecommendationRules, shouldWriteCrm, } from "./engine/quiz.js";
import { resolveAvailabilityBatch } from "./availability.js";
import { marketingEmailLookupHash } from "./email-lookup.js";
import { findWithDecryption, findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export async function listQuizzes(em, scope, salesChannelId) {
    const where = { ...scope };
    if (salesChannelId)
        where.salesChannelId = salesChannelId;
    return em.find(MarketingQuizConfig, where, { orderBy: { updatedAt: 'DESC' } });
}
export async function upsertQuizDraft(em, scope, input) {
    const existing = input.id
        ? await em.findOne(MarketingQuizConfig, { id: input.id, ...scope })
        : await em.findOne(MarketingQuizConfig, { ...scope, slug: input.slug });
    const row = existing ?? em.create(MarketingQuizConfig, {
        ...scope,
        title: input.title,
        slug: input.slug,
        status: 'draft',
    });
    row.title = input.title;
    row.slug = input.slug;
    if (input.presentation)
        row.presentation = input.presentation;
    if (input.captureMode)
        row.captureMode = input.captureMode;
    if (input.crmEntity)
        row.crmEntity = input.crmEntity;
    if (input.overwritePolicy)
        row.overwritePolicy = input.overwritePolicy;
    if (input.fieldMappings)
        row.fieldMappings = input.fieldMappings;
    if (input.recommendationRules)
        row.recommendationRules = input.recommendationRules;
    if (input.displayConfig)
        row.displayConfig = input.displayConfig;
    if (input.couponConfig)
        row.couponConfig = input.couponConfig;
    if (input.salesChannelId !== undefined)
        row.salesChannelId = input.salesChannelId;
    if (input.formId !== undefined)
        row.formId = input.formId;
    if (input.templateKey)
        row.templateKey = input.templateKey;
    if (input.status)
        row.status = input.status;
    em.persist(row);
    await em.flush();
    return row;
}
export async function completeQuizSession(em, scope, input) {
    const quiz = await em.findOne(MarketingQuizConfig, { id: input.quizId, ...scope });
    if (!quiz)
        return null;
    const writeCrm = shouldWriteCrm({ email: input.email, consent: input.consent === true });
    const recommendations = await previewRecommendations(em, scope, quiz, input.answers);
    const session = em.create(MarketingQuizSession, {
        ...scope,
        quizId: quiz.id,
        answers: input.answers,
        result: { recommendations },
        email: writeCrm ? input.email ?? null : null,
        normalizedEmailHash: writeCrm && input.email ? marketingEmailLookupHash(input.email) : null,
        subjectEntityId: writeCrm ? input.subjectEntityId ?? null : null,
        anonymous: !writeCrm,
        consentRecorded: writeCrm,
        completedAt: new Date(),
    });
    em.persist(session);
    await em.flush();
    if (writeCrm && input.subjectEntityId) {
        await writeMappedCustomFields(em, scope, quiz, input.subjectEntityId, input.answers);
    }
    return { session, recommendations, crmWritten: writeCrm && Boolean(input.subjectEntityId) };
}
export async function previewRecommendations(em, scope, quiz, answers) {
    const rules = (quiz.recommendationRules ?? []);
    const matched = matchRecommendationRules(answers, rules);
    const skus = matched?.skus ?? [];
    const capabilities = await readCapabilities(em);
    let availability = {};
    if (capabilities.catalog && skus.length > 0) {
        try {
            const resolved = await resolveAvailabilityBatch(scope, skus.map((sku) => ({ catalogProductId: sku })), { bypassCache: true });
            availability = Object.fromEntries(Object.entries(resolved).map(([key, value]) => [
                key,
                { available: value.canFulfil !== false, quantity: value.availableQuantity ?? undefined },
            ]));
        }
        catch {
            availability = {};
        }
    }
    const available = capabilities.wms || capabilities.catalog
        ? filterAvailableSkus(skus, Object.fromEntries(skus.map((sku) => [sku, availability[sku] ?? { available: true }])))
        : skus;
    return {
        headline: matched?.headline ?? null,
        skus: available,
        fallback: available.length === 0,
        formsAvailable: capabilities.forms,
    };
}
async function writeMappedCustomFields(em, scope, quiz, recordId, answers) {
    const mappings = (quiz.fieldMappings ?? []);
    const mapped = mapAnswersToCustomFields(answers, mappings);
    if (mapped.errors.length > 0 || Object.keys(mapped.values).length === 0)
        return;
    try {
        const { loadScopedActiveCustomFieldDefs } = await import("@open-mercato/core/modules/entities/lib/custom-entity-privacy");
        const { setRecordCustomFields } = await import("@open-mercato/core/modules/entities/lib/helpers");
        const defs = await loadScopedActiveCustomFieldDefs(em, quiz.crmEntity, scope);
        const values = {};
        for (const [key, value] of Object.entries(mapped.values)) {
            const def = defs.get(key);
            if (!def)
                continue;
            values[key] = value;
        }
        if (Object.keys(values).length === 0)
            return;
        await setRecordCustomFields(em, {
            entityId: quiz.crmEntity,
            recordId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            values,
        });
    }
    catch {
        // Optional entities module: quiz still completes.
    }
}
export async function loadQuizSession(em, scope, id) {
    return findOneWithDecryption(em, MarketingQuizSession, { id, ...scope }, undefined, scope);
}
export async function listQuizSessionsForSubject(em, scope, subjectEntityId) {
    return findWithDecryption(em, MarketingQuizSession, { ...scope, subjectEntityId }, undefined, scope);
}
export function embedSnippet(slug) {
    return `<script src="/api/marketing_automation/public/quizzes/${encodeURIComponent(slug)}/embed.js" async></script>`;
}
