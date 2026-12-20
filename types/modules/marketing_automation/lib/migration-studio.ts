import type { EntityManager } from "@mikro-orm/postgresql";
import { findAndCountWithDecryption, findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { hashForLookup } from "@open-mercato/shared/lib/encryption/aes";
import { MarketingEmailSuppression, MarketingEmailTemplate, MarketingMigrationItem, MarketingMigrationRun, MarketingStaticList, } from "../data/entities.js";
import { marketingEmailHash, normalizeMarketingEmail } from "./email-lookup.js";
import { MIGRATION_CHUNK_SIZE, detectZipBomb, neverOverwriteUnsubscribed, sanitizeImportedHtml, transpileTemplate, type MigrationProvider, type ParsedContact, type ParsedSuppression, } from "./engine/migration-transpiler.js";
import type { MarketingScope } from "./v012-scope.js";
import { fetchPublicHttp } from "./safe-fetch.js";
export type MigrationUploadFile = {
    name: string;
    content: string;
};
export type DryRunSummary = {
    suppressions: number;
    contacts: number;
    conflicts: number;
    lists: number;
    templates: number;
    convertedVariables: number;
    templateWarnings: number;
    missingConsentTimestamps: number;
    zipBomb: string | null;
    phases: [
        'suppression',
        'contact',
        'list',
        'template'
    ];
};
function phoneHash(phone: string): string {
    return hashForLookup(phone.replace(/\s+/g, ''));
}
export function parseCsvRows(csv: string): Array<Record<string, string>> {
    const lines = csv.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (lines.length < 2)
        return [];
    const headers = lines[0].split(',').map((cell) => cell.trim().replace(/^"|"$/g, ''));
    return lines.slice(1).map((line) => {
        const cells = line.split(',').map((cell) => cell.trim().replace(/^"|"$/g, ''));
        const row: Record<string, string> = {};
        headers.forEach((header, index) => { row[header] = cells[index] ?? ''; });
        return row;
    });
}
function emailOf(row: Record<string, string>): string {
    return normalizeMarketingEmail(row.email || row.Email || row.EMAIL || row['Email Address'] || '');
}
export function parseUploadBundle(provider: MigrationProvider, files: MigrationUploadFile[]): {
    suppressions: ParsedSuppression[];
    contacts: ParsedContact[];
    lists: Array<{
        name: string;
        emails: string[];
    }>;
    templates: Array<{
        name: string;
        html: string;
    }>;
    zipBomb: string | null;
} {
    const compressedBytes = files.reduce((sum, file) => sum + file.content.length, 0);
    const zipBomb = detectZipBomb({ compressedBytes, uncompressedBytes: compressedBytes, fileCount: files.length });
    const suppressions: ParsedSuppression[] = [];
    const contacts: ParsedContact[] = [];
    const lists: Array<{
        name: string;
        emails: string[];
    }> = [];
    const templates: Array<{
        name: string;
        html: string;
    }> = [];
    for (const file of files) {
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.html') || lower.includes('template')) {
            templates.push({ name: file.name, html: file.content });
            continue;
        }
        if (lower.endsWith('.json')) {
            try {
                const parsed = JSON.parse(file.content) as Record<string, unknown>;
                const rows = Array.isArray(parsed.contacts) ? parsed.contacts : Array.isArray(parsed) ? parsed : [];
                for (const row of rows) {
                    if (!row || typeof row !== 'object')
                        continue;
                    const record = row as Record<string, unknown>;
                    const email = normalizeMarketingEmail(String(record.email ?? ''));
                    if (!email)
                        continue;
                    contacts.push({
                        email,
                        firstName: typeof record.firstName === 'string' ? record.firstName : typeof record.first_name === 'string' ? record.first_name : null,
                        lastName: typeof record.lastName === 'string' ? record.lastName : typeof record.last_name === 'string' ? record.last_name : null,
                        phone: typeof record.phone === 'string' ? record.phone : null,
                        consentState: record.unsubscribed === true ? 'unsubscribed' : record.consent === 'subscribed' ? 'subscribed' : 'unrecorded',
                        consentAt: typeof record.consentAt === 'string' ? record.consentAt : null,
                        consentSource: provider,
                        legalBasis: typeof record.legalBasis === 'string' ? record.legalBasis : null,
                    });
                }
            }
            catch {
                // Malformed JSON is reported as zero parsed rows rather than throwing into the route.
            }
            continue;
        }
        const rows = parseCsvRows(file.content);
        const suppressionFile = /unsub|suppress|bounce|complaint|spam/.test(lower);
        for (const row of rows) {
            const email = emailOf(row);
            if (!email)
                continue;
            if (suppressionFile) {
                const reason = /bounce/.test(lower) ? 'hard_bounce' : /spam|complaint/.test(lower) ? 'spam_complaint' : 'unsubscribe';
                suppressions.push({ email, reason, occurredAt: row.timestamp || row.unsubscribed_at || null });
            }
            else if (/list/.test(lower)) {
                const name = row.list || row.list_name || file.name;
                const existing = lists.find((list) => list.name === name);
                if (existing)
                    existing.emails.push(email);
                else
                    lists.push({ name, emails: [email] });
            }
            else {
                contacts.push({
                    email,
                    firstName: row.first_name || row.firstName || row.FNAME || null,
                    lastName: row.last_name || row.lastName || row.LNAME || null,
                    phone: row.phone || row.Phone || null,
                    consentState: /unsub/i.test(row.status || row.consent || '') ? 'unsubscribed' : row.consent === 'subscribed' ? 'subscribed' : 'unrecorded',
                    consentAt: row.consent_at || row.timestamp || null,
                    consentSource: provider,
                    legalBasis: row.legal_basis || null,
                });
            }
        }
    }
    return { suppressions, contacts, lists, templates, zipBomb };
}
export async function fetchProviderExport(provider: MigrationProvider, apiKey: string): Promise<MigrationUploadFile[]> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    let url = '';
    if (provider === 'klaviyo') {
        url = 'https://a.klaviyo.com/api/profiles/';
        headers.Authorization = `Klaviyo-API-Key ${apiKey}`;
        headers.revision = '2024-10-15';
    }
    else if (provider === 'mailchimp') {
        const dc = apiKey.split('-').pop() || 'us1';
        url = `https://${dc}.api.mailchimp.com/3.0/lists`;
        headers.Authorization = `apikey ${apiKey}`;
    }
    else if (provider === 'brevo') {
        url = 'https://api.brevo.com/v3/contacts';
        headers['api-key'] = apiKey;
    }
    else {
        url = 'https://api.hubapi.com/crm/v3/objects/contacts';
        headers.Authorization = `Bearer ${apiKey}`;
    }
    const response = await fetchPublicHttp(url, { headers, httpsOnly: true });
    if (!response.ok) {
        throw new Error(response.status === 401 || response.status === 403 ? 'invalid_api_key' : 'provider_unavailable');
    }
    const body = await response.text();
    return [{ name: `${provider}-export.json`, content: body.startsWith('{') || body.startsWith('[') ? body : '{"contacts":[]}' }];
}
export async function listMigrationRuns(em: EntityManager, scope: MarketingScope) {
    const [rows, total] = await findAndCountWithDecryption(em, MarketingMigrationRun, scope, { orderBy: { createdAt: 'DESC' }, limit: 50 }, scope);
    return {
        total,
        items: rows.map((row) => ({
            id: row.id,
            provider: row.provider,
            connectionMode: row.connectionMode,
            status: row.status,
            createdAt: row.createdAt.toISOString(),
            completedAt: row.completedAt?.toISOString() ?? null,
            summary: row.summaryJson ?? null,
        })),
    };
}
export async function loadMigrationRun(em: EntityManager, scope: MarketingScope, id: string) {
    return findOneWithDecryption(em, MarketingMigrationRun, { id, ...scope }, undefined, scope);
}
export async function persistDryRun(em: EntityManager, scope: MarketingScope, input: {
    provider: MigrationProvider;
    connectionMode: 'api' | 'upload';
    files: MigrationUploadFile[];
    includeContacts: boolean;
    includeLists: boolean;
    includeTemplates: boolean;
    salesChannelId?: string | null;
    createdByUserId?: string | null;
    sourceConnectionRef?: string | null;
}): Promise<{
    run: MarketingMigrationRun;
    summary: DryRunSummary;
}> {
    const parsed = parseUploadBundle(input.provider, input.files);
    const run = em.create(MarketingMigrationRun, {
        ...scope,
        provider: input.provider,
        connectionMode: input.connectionMode,
        status: 'dry_run',
        includeContacts: input.includeContacts,
        includeLists: input.includeLists,
        includeTemplates: input.includeTemplates,
        salesChannelId: input.salesChannelId ?? null,
        createdByUserId: input.createdByUserId ?? null,
        sourceConnectionRef: input.sourceConnectionRef ?? null,
        rawArchiveStorageKey: input.connectionMode === 'upload' ? `memory:${Date.now()}` : null,
    });
    em.persist(run);
    await em.flush();
    let convertedVariables = 0;
    let templateWarnings = 0;
    const persistItem = (phase: MarketingMigrationItem['phase'], email: string | null, payload: Record<string, unknown>, phone?: string | null) => {
        const item = em.create(MarketingMigrationItem, {
            ...scope,
            migrationRunId: run.id,
            phase,
            sourceEmail: email,
            sourcePhone: phone ?? null,
            emailHash: email ? marketingEmailHash(email) : null,
            phoneHash: phone ? phoneHash(phone) : null,
            rawSourcePayload: payload,
            status: 'preview',
        });
        em.persist(item);
    };
    for (const suppression of parsed.suppressions)
        persistItem('suppression', suppression.email, suppression as unknown as Record<string, unknown>);
    let conflicts = 0;
    let missingConsentTimestamps = 0;
    if (input.includeContacts) {
        for (const contact of parsed.contacts) {
            if (!contact.consentAt)
                missingConsentTimestamps += 1;
            persistItem('contact', contact.email, contact as unknown as Record<string, unknown>, contact.phone);
            conflicts += 1;
        }
    }
    if (input.includeLists) {
        for (const list of parsed.lists)
            persistItem('list', null, list as unknown as Record<string, unknown>);
    }
    if (input.includeTemplates) {
        for (const template of parsed.templates) {
            const transpiled = transpileTemplate(input.provider, sanitizeImportedHtml(template.html));
            convertedVariables += transpiled.converted;
            templateWarnings += transpiled.warnings.length;
            persistItem('template', null, { name: template.name, html: transpiled.html, pills: transpiled.pills, warnings: transpiled.warnings });
        }
    }
    await em.flush();
    const summary: DryRunSummary = {
        suppressions: parsed.suppressions.length,
        contacts: input.includeContacts ? parsed.contacts.length : 0,
        conflicts: input.includeContacts ? Math.min(conflicts, parsed.contacts.length) : 0,
        lists: input.includeLists ? parsed.lists.length : 0,
        templates: input.includeTemplates ? parsed.templates.length : 0,
        convertedVariables,
        templateWarnings,
        missingConsentTimestamps,
        zipBomb: parsed.zipBomb,
        phases: ['suppression', 'contact', 'list', 'template'],
    };
    run.summaryJson = summary as unknown as Record<string, unknown>;
    run.progressJson = {
        suppression: { total: summary.suppressions, done: 0 },
        contact: { total: summary.contacts, done: 0 },
        list: { total: summary.lists, done: 0 },
        template: { total: summary.templates, done: 0 },
    };
    await em.flush();
    return { run, summary };
}
export async function executeMigrationRun(em: EntityManager, scope: MarketingScope, run: MarketingMigrationRun, commandBus: {
    execute: (id: string, input: unknown) => Promise<{
        result: unknown;
    }>;
} | null): Promise<MarketingMigrationRun> {
    run.status = 'running';
    await em.flush();
    const items = await findWithDecryption(em, MarketingMigrationItem, { ...scope, migrationRunId: run.id }, { orderBy: { createdAt: 'ASC' } }, scope);
    const phases: Array<MarketingMigrationItem['phase']> = ['suppression', 'contact', 'list', 'template'];
    const progress: Record<string, {
        total: number;
        done: number;
        skipped: number;
        errors: number;
    }> = {};
    for (const phase of phases) {
        const batch = items.filter((item) => item.phase === phase);
        progress[phase] = { total: batch.length, done: 0, skipped: 0, errors: 0 };
        for (let index = 0; index < batch.length; index += MIGRATION_CHUNK_SIZE) {
            if (run.stopRequested) {
                run.status = 'stopped';
                run.progressJson = progress;
                await em.flush();
                return run;
            }
            const chunk = batch.slice(index, index + MIGRATION_CHUNK_SIZE);
            for (const item of chunk) {
                try {
                    if (phase === 'suppression' && item.sourceEmail) {
                        const hash = marketingEmailHash(item.sourceEmail);
                        const existing = await findOneWithDecryption(em, MarketingEmailSuppression, { ...scope, emailHash: hash }, undefined, scope);
                        if (!existing) {
                            em.persist(em.create(MarketingEmailSuppression, {
                                ...scope,
                                emailHash: hash,
                                reason: item.rawSourcePayload?.reason === 'hard_bounce' || item.rawSourcePayload?.reason === 'spam_complaint'
                                    ? item.rawSourcePayload.reason
                                    : 'manual',
                                source: `migration:${run.provider}`,
                            }));
                            item.createdRecordId = item.id;
                        }
                        item.status = 'imported';
                    }
                    else if (phase === 'contact' && item.sourceEmail) {
                        const payload = item.rawSourcePayload ?? {};
                        const firstName = String(payload.firstName || 'Imported');
                        const lastName = String(payload.lastName || 'Contact');
                        if (commandBus) {
                            try {
                                const created = await commandBus.execute('customers.people.create', {
                                    input: {
                                        tenantId: scope.tenantId,
                                        organizationId: scope.organizationId,
                                        firstName,
                                        lastName,
                                        primaryEmail: item.sourceEmail,
                                        primaryPhone: item.sourcePhone ?? undefined,
                                        source: `migration:${run.provider}`,
                                    },
                                    ctx: {},
                                });
                                const result = created.result as {
                                    entityId?: string;
                                } | null;
                                item.personId = result?.entityId ?? null;
                                item.createdRecordId = result?.entityId ?? null;
                            }
                            catch {
                                item.status = 'skipped';
                                progress[phase].skipped += 1;
                                continue;
                            }
                        }
                        const incoming = String(payload.consentState ?? 'unrecorded');
                        item.decision = neverOverwriteUnsubscribed(null, incoming);
                        item.status = 'imported';
                    }
                    else if (phase === 'list') {
                        const name = String(item.rawSourcePayload?.name ?? 'Imported list');
                        const list = em.create(MarketingStaticList, { ...scope, name, memberCount: 0 });
                        em.persist(list);
                        await em.flush();
                        item.createdRecordId = list.id;
                        item.status = 'imported';
                    }
                    else if (phase === 'template') {
                        const html = sanitizeImportedHtml(String(item.rawSourcePayload?.html ?? ''));
                        const template = em.create(MarketingEmailTemplate, {
                            ...scope,
                            name: String(item.rawSourcePayload?.name ?? 'Imported template'),
                            document: { version: 1, blocks: [], html, migrationProvider: run.provider },
                        });
                        em.persist(template);
                        await em.flush();
                        item.createdRecordId = template.id;
                        item.status = 'imported';
                    }
                    progress[phase].done += 1;
                }
                catch {
                    item.status = 'error';
                    item.errorCode = 'import_failed';
                    progress[phase].errors += 1;
                }
            }
            await em.flush();
            em.clear();
        }
    }
    const fresh = await findOneWithDecryption(em, MarketingMigrationRun, { id: run.id, ...scope }, undefined, scope);
    if (!fresh)
        return run;
    fresh.status = Object.values(progress).some((row) => row.errors > 0) ? 'completed_with_warnings' : 'completed';
    fresh.progressJson = progress;
    fresh.completedAt = new Date();
    fresh.archiveDeletedAt = new Date();
    fresh.rawArchiveStorageKey = null;
    await em.flush();
    return fresh;
}
export async function rollbackMigrationRun(em: EntityManager, scope: MarketingScope, run: MarketingMigrationRun, liftSuppressions: boolean): Promise<{
    removed: number;
    protectedSuppressions: number;
}> {
    const items = await findWithDecryption(em, MarketingMigrationItem, { ...scope, migrationRunId: run.id }, undefined, scope);
    let removed = 0;
    let protectedSuppressions = 0;
    for (const item of items) {
        if (item.phase === 'suppression') {
            protectedSuppressions += 1;
            if (!liftSuppressions)
                continue;
        }
        if (item.createdRecordId && item.phase === 'list') {
            const list = await findOneWithDecryption(em, MarketingStaticList, { id: item.createdRecordId, ...scope }, undefined, scope);
            if (list)
                em.remove(list);
            removed += 1;
        }
        if (item.createdRecordId && item.phase === 'template') {
            const template = await findOneWithDecryption(em, MarketingEmailTemplate, { id: item.createdRecordId, ...scope }, undefined, scope);
            if (template)
                em.remove(template);
            removed += 1;
        }
        item.status = 'rolled_back';
    }
    run.status = 'rolled_back';
    run.rolledBackAt = new Date();
    await em.flush();
    return { removed, protectedSuppressions };
}
export async function pruneMigrationArtifacts(em: EntityManager, scope: MarketingScope, now: Date): Promise<void> {
    const itemCutoff = new Date(now.getTime() - 30 * 86400000);
    const runCutoff = new Date(now.getTime() - 90 * 86400000);
    const items = await findWithDecryption(em, MarketingMigrationItem, { ...scope, createdAt: { $lt: itemCutoff } }, undefined, scope);
    for (const item of items)
        em.remove(item);
    const runs = await findWithDecryption(em, MarketingMigrationRun, { ...scope, createdAt: { $lt: runCutoff } }, undefined, scope);
    for (const run of runs)
        em.remove(run);
    if (items.length + runs.length > 0)
        await em.flush();
}
