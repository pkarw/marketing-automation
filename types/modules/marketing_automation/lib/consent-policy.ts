import type { AwilixContainer } from "awilix";
import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingCampaign, MarketingCampaignRun, MarketingConsent, MarketingContentBlock, MarketingScoreRule, MarketingSegment, } from "../data/entities.js";
import type { SubjectScope } from "./subject-document.js";
import { TIER_CONFIG_NAME } from "./tiers.js";
import { PRODUCT_URL_TEMPLATE_CONFIG } from "./recommendations.js";
import { BRAND_VOICE_CONFIG } from "./ai-copy.js";
import { REFERRAL_URL_TEMPLATE_CONFIG } from "./referrals.js";
import { LEAD_ROUTING_CONFIG } from "./lead-routing.js";
import { AUTO_APPLY_CONFIG_NAME } from "./auto-winner.js";
import { VALUE_HORIZON_CONFIG_NAME } from "./value-horizon.js";
import { WINNER_METRIC_CONFIG_NAME } from "./winner-metric.js";
/**
 * Per-tenant answer to "may we email somebody who never recorded a decision?"
 *
 * v0.1.0 had one answer for every tenant: yes. v0.2.0 makes it a setting.
 * A new installation starts at no (strict opt-in). A tenant that already used the module keeps
 * yes, and the settings screen says so, because flipping them silently would stop every campaign
 * that had been sending.
 *
 * The decision is stored the first time it is asked, so a later campaign does not get reclassified
 * as an upgrade just because rows now exist.
 */
export const MODULE_ID = 'marketing_automation';
export const UNRECORDED_CONSENT_CONFIG = 'unrecordedConsentAllowsSending';
export const CONSENT_POLICY_VERSION_CONFIG = 'consentPolicyVersion';
export const CONSENT_POLICY_LEGACY_CONFIG = 'consentPolicyLegacyDefault';
export const CONSENT_POLICY_VERSION = '0.2.0';
/** What a tenant created on v0.2.0 gets before anybody touches the setting. */
export const NEW_INSTALL_UNRECORDED_ALLOWS_SENDING = false;
export type ConsentPolicy = {
    unrecordedConsentAllowsSending: boolean;
    /**
     * True when this tenant was migrated from the v0.1 permissive default and has not saved the
     * setting since. The banner keys off this, not off the boolean alone — an operator who chooses
     * permissive on a new install did not inherit it.
     */
    legacyUpgrade: boolean;
};
type ConfigScope = {
    tenantId?: string | null;
    organizationId?: string | null;
};
export type ConsentConfigService = {
    getValue<T = unknown>(moduleId: string, name: string, options?: {
        defaultValue?: T | null;
        scope?: ConfigScope;
    }): Promise<T | null>;
    setValue(moduleId: string, name: string, value: unknown, scope?: ConfigScope): Promise<unknown>;
};
/** Config keys v0.1.0 could already have written. Any one of them is proof the tenant was here. */
const LEGACY_CONFIG_KEYS = [
    TIER_CONFIG_NAME,
    PRODUCT_URL_TEMPLATE_CONFIG,
    BRAND_VOICE_CONFIG,
    REFERRAL_URL_TEMPLATE_CONFIG,
    LEAD_ROUTING_CONFIG,
    AUTO_APPLY_CONFIG_NAME,
    VALUE_HORIZON_CONFIG_NAME,
    WINNER_METRIC_CONFIG_NAME,
];
function scopeOf(scope: SubjectScope): ConfigScope {
    return { tenantId: scope.tenantId, organizationId: scope.organizationId };
}
async function hasStoredFootprint(em: EntityManager, scope: SubjectScope): Promise<boolean> {
    const where = { tenantId: scope.tenantId, organizationId: scope.organizationId };
    // Counted one entity at a time: a union of entity classes is not one `em.count` argument.
    const counts = await Promise.all([
        em.count(MarketingCampaign, where),
        em.count(MarketingCampaignRun, where),
        em.count(MarketingConsent, where),
        em.count(MarketingContentBlock, where),
        em.count(MarketingSegment, where),
        em.count(MarketingScoreRule, where),
    ]);
    return counts.some((count) => count > 0);
}
async function hasLegacyConfig(service: ConsentConfigService, scope: SubjectScope): Promise<boolean> {
    const configScope = scopeOf(scope);
    const values = await Promise.all(LEGACY_CONFIG_KEYS.map((name) => service.getValue(MODULE_ID, name, { scope: configScope })));
    return values.some((value) => value !== null && value !== undefined);
}
async function persist(service: ConsentConfigService, scope: SubjectScope, policy: ConsentPolicy): Promise<void> {
    const configScope = scopeOf(scope);
    await service.setValue(MODULE_ID, UNRECORDED_CONSENT_CONFIG, policy.unrecordedConsentAllowsSending, configScope);
    await service.setValue(MODULE_ID, CONSENT_POLICY_VERSION_CONFIG, CONSENT_POLICY_VERSION, configScope);
    await service.setValue(MODULE_ID, CONSENT_POLICY_LEGACY_CONFIG, policy.legacyUpgrade, configScope);
}
/**
 * The tenant's consent policy, migrated on first read.
 *
 * Idempotent after the version key exists. The first call is the one that decides upgrade versus
 * new install, and it writes that decision down so the next call does not look at rows that v0.2
 * itself just created.
 */
export async function resolveConsentPolicy(service: ConsentConfigService, em: EntityManager, scope: SubjectScope): Promise<ConsentPolicy> {
    const configScope = scopeOf(scope);
    const [stored, version, legacyFlag] = await Promise.all([
        service.getValue<unknown>(MODULE_ID, UNRECORDED_CONSENT_CONFIG, { scope: configScope }),
        service.getValue<unknown>(MODULE_ID, CONSENT_POLICY_VERSION_CONFIG, { scope: configScope }),
        service.getValue<unknown>(MODULE_ID, CONSENT_POLICY_LEGACY_CONFIG, { scope: configScope }),
    ]);
    if (version === CONSENT_POLICY_VERSION && typeof stored === 'boolean') {
        return {
            unrecordedConsentAllowsSending: stored,
            legacyUpgrade: legacyFlag === true && stored === true,
        };
    }
    const legacy = await hasStoredFootprint(em, scope) || await hasLegacyConfig(service, scope);
    const policy: ConsentPolicy = {
        unrecordedConsentAllowsSending: legacy ? true : NEW_INSTALL_UNRECORDED_ALLOWS_SENDING,
        legacyUpgrade: legacy,
    };
    try {
        await persist(service, scope, policy);
    }
    catch {
        // The answer is still the one we computed. The next read tries the write again.
    }
    return policy;
}
/**
 * The send path's loader.
 *
 * A missing config service, or a throw while reading it, keeps the historical permissive answer.
 * The alternative — failing closed because a settings row could not be read — would stop every
 * campaign on every tenant for the length of the outage, which is a worse incident than one
 * extra send to somebody who never opted in.
 */
export async function loadConsentPolicy(container: AwilixContainer, em: EntityManager, scope: SubjectScope): Promise<ConsentPolicy> {
    try {
        const service = container.resolve<ConsentConfigService>('moduleConfigService');
        return await resolveConsentPolicy(service, em, scope);
    }
    catch {
        return { unrecordedConsentAllowsSending: true, legacyUpgrade: false };
    }
}
