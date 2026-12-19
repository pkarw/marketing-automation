import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingQuizConfig, MarketingQuizSession } from "../data/entities.js";
import { CATALOG_PRODUCTS, ORGANIZATIONS } from "./external/tables.js";
import { sqlIn } from "./sql-in.js";
import { readCapabilities } from "./capabilities.js";
import { filterAvailableSkus, mapAnswersToCustomFields, matchRecommendationRules, shouldWriteCrm, type DisplayConfig, type FieldMapping, type QuizQuestion, type RecommendationRule, } from "./engine/quiz.js";
import { resolveAvailabilityBatch } from "./availability.js";
import { marketingEmailLookupHash } from "./email-lookup.js";
import { findWithDecryption, findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export type QuizScope = {
    tenantId: string;
    organizationId: string;
};
export async function listQuizzes(em: EntityManager, scope: QuizScope, salesChannelId?: string | null) {
    const where: Record<string, unknown> = { ...scope };
    if (salesChannelId)
        where.salesChannelId = salesChannelId;
    return findWithDecryption(em, MarketingQuizConfig, where, { orderBy: { updatedAt: 'DESC' } }, scope);
}
export async function upsertQuizDraft(em: EntityManager, scope: QuizScope, input: Partial<MarketingQuizConfig> & {
    title: string;
    slug: string;
}) {
    const existing = input.id
        ? await findOneWithDecryption(em, MarketingQuizConfig, { id: input.id, ...scope }, undefined, scope)
        : await findOneWithDecryption(em, MarketingQuizConfig, { ...scope, slug: input.slug }, undefined, scope);
    const created = !existing;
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
    if (created && quizQuestions(row).length === 0) {
        row.displayConfig = { ...defaultDisplayConfig(), ...row.displayConfig, questions: questionsForTemplate(row.templateKey) };
    }
    em.persist(row);
    await em.flush();
    return row;
}
export async function completeQuizSession(em: EntityManager, scope: QuizScope, input: {
    quizId: string;
    answers: Record<string, unknown>;
    email?: string | null;
    consent?: boolean;
    subjectEntityId?: string | null;
}) {
    const quiz = await findOneWithDecryption(em, MarketingQuizConfig, { id: input.quizId, ...scope }, undefined, scope);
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
export async function previewRecommendations(em: EntityManager, scope: QuizScope, quiz: MarketingQuizConfig, answers: Record<string, unknown>) {
    const rules = (quiz.recommendationRules ?? []) as RecommendationRule[];
    const matched = matchRecommendationRules(answers, rules);
    const skus = matched?.skus ?? [];
    const capabilities = await readCapabilities(em);
    let availability: Record<string, {
        available: boolean;
        quantity?: number;
    }> = {};
    if (capabilities.catalog && skus.length > 0) {
        try {
            const resolved = await resolveAvailabilityBatch(scope, skus.map((sku) => ({ catalogProductId: sku })), { bypassCache: true });
            availability = Object.fromEntries(Object.entries(resolved).map(([key, value]) => [
                key,
                { available: (value as {
                        canFulfil?: boolean;
                    }).canFulfil !== false, quantity: (value as {
                        availableQuantity?: number | null;
                    }).availableQuantity ?? undefined },
            ]));
        }
        catch {
            availability = {};
        }
    }
    const available = capabilities.wms || capabilities.catalog
        ? filterAvailableSkus(skus, Object.fromEntries(skus.map((sku) => [sku, availability[sku] ?? { available: true }])))
        : skus;
    const products = await loadCatalogProductCards(em, scope, available, availability);
    return {
        headline: matched?.headline ?? null,
        skus: available,
        products,
        fallback: available.length === 0,
        formsAvailable: capabilities.forms,
    };
}
async function loadCatalogProductCards(em: EntityManager, scope: QuizScope, ids: string[], availability: Record<string, {
    available: boolean;
    quantity?: number;
}>) {
    if (ids.length === 0)
        return [];
    try {
        const byId = sqlIn('id::text', ids);
        const bySku = sqlIn('sku', ids);
        const rows = await em.execute<Array<{
            id: string;
            title: string | null;
            sku: string | null;
        }>>(`select id::text as id, title, sku from ${CATALOG_PRODUCTS}
        where tenant_id = ? and organization_id = ? and deleted_at is null
          and (${byId.clause} or ${bySku.clause})`, [scope.tenantId, scope.organizationId, ...byId.params, ...bySku.params]);
        const byKey = new Map<string, {
            id: string;
            title: string | null;
            sku: string | null;
        }>();
        for (const row of rows) {
            byKey.set(row.id, row);
            if (row.sku)
                byKey.set(row.sku, row);
        }
        return ids.map((id) => {
            const row = byKey.get(id);
            return {
                id,
                title: row?.title || row?.sku || id,
                sku: row?.sku ?? id,
                available: availability[id]?.available !== false,
                quantity: availability[id]?.quantity ?? null,
            };
        });
    }
    catch {
        return ids.map((id) => ({
            id,
            title: id,
            sku: id,
            available: availability[id]?.available !== false,
            quantity: availability[id]?.quantity ?? null,
        }));
    }
}
export async function loadCatalogAvailability(em: EntityManager, scope: QuizScope, productId: string) {
    const capabilities = await readCapabilities(em);
    if (!capabilities.catalog && !capabilities.wms) {
        return { available: true, quantity: null as number | null, label: 'unknown' as const };
    }
    try {
        const resolved = await resolveAvailabilityBatch(scope, [{ catalogProductId: productId }], { bypassCache: true });
        const row = resolved[productId] ?? Object.values(resolved)[0];
        const quantity = (row as {
            availableQuantity?: number | null;
        } | undefined)?.availableQuantity ?? null;
        const available = (row as {
            canFulfil?: boolean;
        } | undefined)?.canFulfil !== false;
        const label = !available ? 'out' : quantity != null && quantity <= 5 ? 'low' : 'available';
        return { available, quantity, label };
    }
    catch {
        return { available: true, quantity: null as number | null, label: 'unknown' as const };
    }
}
async function writeMappedCustomFields(em: EntityManager, scope: QuizScope, quiz: MarketingQuizConfig, recordId: string, answers: Record<string, unknown>) {
    const mappings = (quiz.fieldMappings ?? []) as FieldMapping[];
    const mapped = mapAnswersToCustomFields(answers, mappings);
    if (mapped.errors.length > 0 || Object.keys(mapped.values).length === 0)
        return;
    try {
        const { loadScopedActiveCustomFieldDefs } = await import("@open-mercato/core/modules/entities/lib/custom-entity-privacy");
        const { setRecordCustomFields } = await import("@open-mercato/core/modules/entities/lib/helpers");
        const defs = await loadScopedActiveCustomFieldDefs(em, quiz.crmEntity, scope);
        const values: Record<string, string | number | boolean | string[]> = {};
        for (const [key, value] of Object.entries(mapped.values)) {
            const def = defs.get(key);
            if (!def)
                continue;
            values[key] = value as string | number | boolean | string[];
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
export async function loadQuizSession(em: EntityManager, scope: QuizScope, id: string) {
    return findOneWithDecryption(em, MarketingQuizSession, { id, ...scope }, undefined, scope);
}
export async function listQuizSessionsForSubject(em: EntityManager, scope: QuizScope, subjectEntityId: string) {
    return findWithDecryption(em, MarketingQuizSession, { ...scope, subjectEntityId }, undefined, scope);
}
export function embedSnippet(slug: string): string {
    return `<script src="/api/marketing_automation/public/quizzes/${encodeURIComponent(slug)}/embed.js" async></script>`;
}
export function publicQuizViewPath(slug: string, orgSlug?: string | null): string {
    const query = orgSlug ? `?org=${encodeURIComponent(orgSlug)}` : '';
    return `/api/marketing_automation/public/quizzes/${encodeURIComponent(slug)}/view${query}`;
}
export function defaultDisplayConfig(): DisplayConfig {
    return {
        delaySeconds: 8,
        scrollPercent: 45,
        exitIntent: true,
        capDays: 14,
        hideCheckout: true,
        hideCart: true,
        hideLoggedInMapped: true,
        pathRules: [
            { mode: 'exclude', value: '/checkout' },
            { mode: 'exclude', value: '/cart' },
        ],
        questions: questionsForTemplate('blank'),
        doubleOptInEnabled: true,
    };
}
export function questionsForTemplate(templateKey: string | null | undefined): QuizQuestion[] {
    if (templateKey === 'product_finder') {
        return [
            {
                key: 'brew_method',
                prompt: 'How do you usually brew?',
                kind: 'single',
                options: [
                    { value: 'espresso', label: 'Espresso machine' },
                    { value: 'pour_over', label: 'Pour-over' },
                    { value: 'french_press', label: 'French press' },
                ],
            },
            {
                key: 'taste',
                prompt: 'Which taste profile do you prefer?',
                kind: 'multi',
                options: [
                    { value: 'chocolate', label: 'Chocolate and nuts' },
                    { value: 'fruit', label: 'Fruit and florals' },
                ],
            },
        ];
    }
    if (templateKey === 'b2b_preferences') {
        return [
            {
                key: 'team_size',
                prompt: 'How large is the team you buy for?',
                kind: 'single',
                options: [
                    { value: 'small', label: '1–10 people' },
                    { value: 'medium', label: '11–50 people' },
                    { value: 'large', label: 'More than 50 people' },
                ],
            },
        ];
    }
    if (templateKey === 'needs_diagnosis') {
        return [
            {
                key: 'goal',
                prompt: 'What should this purchase help you do?',
                kind: 'text',
                options: [],
            },
        ];
    }
    return [
        {
            key: 'preference',
            prompt: 'What are you looking for today?',
            kind: 'single',
            options: [
                { value: 'yes', label: 'Show me a recommendation' },
                { value: 'browse', label: 'I am just browsing' },
            ],
        },
    ];
}
export function quizQuestions(quiz: Pick<MarketingQuizConfig, 'displayConfig' | 'templateKey'>): QuizQuestion[] {
    const stored = (quiz.displayConfig as DisplayConfig | undefined)?.questions;
    if (Array.isArray(stored) && stored.length > 0) {
        return stored.filter((question) => question && typeof question.key === 'string' && question.key.length > 0);
    }
    return questionsForTemplate(quiz.templateKey);
}
export async function listQuizSummaries(em: EntityManager, scope: QuizScope, salesChannelId?: string | null) {
    const rows = await listQuizzes(em, scope, salesChannelId);
    const sessions = await findWithDecryption(em, MarketingQuizSession, scope, undefined, scope);
    return rows.map((row) => {
        const quizSessions = sessions.filter((session) => session.quizId === row.id);
        const identified = quizSessions.filter((session) => session.anonymous === false).length;
        return {
            id: row.id,
            title: row.title,
            slug: row.slug,
            status: row.status,
            presentation: row.presentation,
            salesChannelId: row.salesChannelId ?? null,
            responses: quizSessions.length,
            conversions: identified,
            conversionRate: quizSessions.length === 0 ? 0 : identified / quizSessions.length,
        };
    });
}
export async function loadPublicQuiz(em: EntityManager, slug: string, orgSlug?: string | null) {
    let scope: QuizScope | null = null;
    let resolvedOrgSlug = orgSlug ?? null;
    if (orgSlug) {
        const orgs = await em.execute<Array<{
            id: string;
            tenant_id: string;
            slug: string;
        }>>(`select id, tenant_id, slug from ${ORGANIZATIONS} where slug = ? and is_active = true limit 1`, [orgSlug]);
        const org = orgs[0];
        if (!org)
            return null;
        scope = { tenantId: org.tenant_id, organizationId: org.id };
    }
    const quiz = scope
        ? await findOneWithDecryption(em, MarketingQuizConfig, { ...scope, slug, status: 'published' }, undefined, scope)
            ?? await findOneWithDecryption(em, MarketingQuizConfig, { ...scope, slug }, undefined, scope)
        : await findOneWithDecryption(em, MarketingQuizConfig, { slug, status: 'published' }, undefined, { tenantId: null, organizationId: null })
            ?? await findOneWithDecryption(em, MarketingQuizConfig, { slug }, undefined, { tenantId: null, organizationId: null });
    if (!quiz)
        return null;
    if (!resolvedOrgSlug) {
        const orgs = await em.execute<Array<{
            slug: string;
        }>>(`select slug from ${ORGANIZATIONS} where id = ? limit 1`, [quiz.organizationId]);
        resolvedOrgSlug = orgs[0]?.slug ?? null;
    }
    return { quiz, orgSlug: resolvedOrgSlug, scope: { tenantId: quiz.tenantId, organizationId: quiz.organizationId } };
}
export function serializePublicQuiz(quiz: MarketingQuizConfig, orgSlug: string | null) {
    const display = { ...defaultDisplayConfig(), ...(quiz.displayConfig as DisplayConfig) };
    return {
        title: quiz.title,
        slug: quiz.slug,
        status: quiz.status,
        presentation: quiz.presentation,
        captureMode: quiz.captureMode,
        questions: quizQuestions(quiz),
        displayConfig: display,
        orgSlug,
        viewPath: publicQuizViewPath(quiz.slug, orgSlug),
    };
}
export function embedScript(slug: string): string {
    const viewPath = publicQuizViewPath(slug);
    return `(() => {
    const slug = ${JSON.stringify(slug)};
    const viewPath = ${JSON.stringify(viewPath)};
    const mount = () => {
      if (document.querySelector('[data-om-quiz-root="' + slug + '"]')) return;
      const path = location.pathname || '/';
      if (path.indexOf('/checkout') === 0 || path === '/cart' || path.indexOf('/cart/') === 0) return;
      const host = document.createElement('div');
      host.setAttribute('data-om-quiz-root', slug);
      host.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483000;max-width:360px;background:#fff;border:1px solid #ddd;border-radius:12px;padding:12px;box-shadow:0 8px 24px rgba(0,0,0,.12)';
      const frame = document.createElement('iframe');
      frame.src = viewPath;
      frame.title = slug;
      frame.style.cssText = 'width:100%;min-height:420px;border:0';
      host.appendChild(frame);
      document.body.appendChild(host);
    };
    const start = () => {
      fetch('/api/marketing_automation/public/quizzes/' + encodeURIComponent(slug))
        .then((response) => response.ok ? response.json() : null)
        .then((quiz) => {
          const delay = Number(quiz && quiz.displayConfig && quiz.displayConfig.delaySeconds) || 0;
          const scroll = Number(quiz && quiz.displayConfig && quiz.displayConfig.scrollPercent) || 0;
          const exitIntent = Boolean(quiz && quiz.displayConfig && quiz.displayConfig.exitIntent);
          let shown = false;
          const show = () => { if (!shown) { shown = true; mount(); } };
          if (delay > 0) window.setTimeout(show, delay * 1000);
          if (scroll > 0) {
            window.addEventListener('scroll', () => {
              const height = document.documentElement.scrollHeight - window.innerHeight;
              if (height > 0 && (window.scrollY / height) * 100 >= scroll) show();
            }, { passive: true });
          }
          if (exitIntent) {
            document.addEventListener('mouseout', (event) => {
              if (!event.relatedTarget && event.clientY <= 0) show();
            });
          }
          if (delay <= 0 && scroll <= 0 && !exitIntent) show();
        })
        .catch(() => mount());
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  })();`;
}
export function renderPublicQuizHtml(input: {
    title: string;
    slug: string;
    orgSlug: string | null;
    captureMode: string;
    questions: QuizQuestion[];
    unavailable?: boolean;
}): string {
    const questions = input.questions.map((question) => {
        const options = (question.options ?? []).map((option) => (`<label style="display:block;margin:6px 0"><input type="${question.kind === 'multi' ? 'checkbox' : 'radio'}" name="${escapeHtml(question.key)}" value="${escapeHtml(option.value)}" /> ${escapeHtml(option.label)}</label>`)).join('');
        const field = question.kind === 'text'
            ? `<input name="${escapeHtml(question.key)}" style="width:100%;padding:8px" />`
            : options;
        return `<fieldset style="border:0;padding:0;margin:0 0 16px"><legend style="font-weight:600;margin-bottom:8px">${escapeHtml(question.prompt)}</legend>${field}</fieldset>`;
    }).join('');
    const skip = input.captureMode === 'optional'
        ? '<button type="button" id="skip">Skip and see results</button>'
        : '';
    const body = input.unavailable
        ? '<p>This quiz is not available right now.</p>'
        : `<h1>${escapeHtml(input.title)}</h1>
      <form id="quiz">${questions}
        <label style="display:block;margin:8px 0">Email <input type="email" name="email" /></label>
        <label style="display:block;margin:8px 0"><input type="checkbox" name="consent" /> I agree to receive email.</label>
        <button type="submit">See recommendations</button>
        ${skip}
      </form>
      <div id="results" hidden></div>
      <script>
        const slug = ${JSON.stringify(input.slug)};
        const orgSlug = ${JSON.stringify(input.orgSlug)};
        const form = document.getElementById('quiz');
        const results = document.getElementById('results');
        const collect = () => {
          const answers = {};
          for (const field of form.querySelectorAll('input')) {
            if (field.name === 'email' || field.name === 'consent') continue;
            if (field.type === 'checkbox') {
              if (!field.checked) continue;
              answers[field.name] = [].concat(answers[field.name] || [], field.value);
            } else if (field.type === 'radio') {
              if (field.checked) answers[field.name] = field.value;
            } else if (field.name) {
              answers[field.name] = field.value;
            }
          }
          return answers;
        };
        const submit = async (skipCapture) => {
          const email = form.email && form.email.value;
          const consent = Boolean(form.consent && form.consent.checked);
          const response = await fetch('/api/marketing_automation/public/quizzes/' + encodeURIComponent(slug) + '/complete', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              answers: collect(),
              email: skipCapture ? undefined : (email || undefined),
              consent: skipCapture ? false : consent,
              orgSlug: orgSlug,
            }),
          });
          const payload = await response.json().catch(() => ({}));
          const products = (payload.recommendations && payload.recommendations.products) || [];
          form.hidden = true;
          results.hidden = false;
          while (results.firstChild) results.removeChild(results.firstChild);
          if (products.length) {
            const heading = document.createElement('p');
            heading.textContent = 'Recommended products';
            const list = document.createElement('ul');
            for (const product of products) {
              const item = document.createElement('li');
              item.textContent = String(product.title || product.sku || '');
              list.appendChild(item);
            }
            results.appendChild(heading);
            results.appendChild(list);
          } else {
            const empty = document.createElement('p');
            empty.textContent = 'No in-stock recommendation matched these answers.';
            results.appendChild(empty);
          }
        };
        form.addEventListener('submit', (event) => { event.preventDefault(); void submit(false); });
        const skipButton = document.getElementById('skip');
        if (skipButton) skipButton.addEventListener('click', () => { void submit(true); });
      </script>`;
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(input.title)}</title></head><body style="font-family:sans-serif;margin:16px">${body}</body></html>`;
}
function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}
