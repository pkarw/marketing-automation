/**
 * Pre-flight guardrails for submit-for-review and publish.
 *
 * Blockers stop the transition. Warnings require an explicit acknowledgement. The checks
 * themselves are data the caller already loaded — this file does not touch the database.
 */
export type GuardrailSeverity = 'blocker' | 'warning';
export type GuardrailFinding = {
    id: string;
    category: 'compliance' | 'brand' | 'stock' | 'holdout' | 'i18n';
    severity: GuardrailSeverity;
    messageKey: string;
    fixHref?: string;
};
export type PreflightInput = {
    promotional: boolean;
    hasUnsubscribeLink: boolean;
    hasSender: boolean;
    unresolvedVariables: string[];
    emptyCtaLinks: number;
    missingAltImages: number;
    brandContrastRatio: number | null;
    missingPreheader: boolean;
    formRequiresConsent: boolean;
    formHasConsentField: boolean;
    stockZeroWithoutHide: boolean;
    stockLow: boolean;
    audienceSize: number;
    activeDealGuardOff: boolean;
    serviceGuardOff: boolean;
    activeHoldoutPercent: number | null;
    defaultLocalePresent: boolean;
    missingLocaleShare: number;
    senderBrandMismatch: boolean;
};
export function runPreflightGuardrails(input: PreflightInput): {
    blockers: GuardrailFinding[];
    warnings: GuardrailFinding[];
} {
    const findings: GuardrailFinding[] = [];
    if (input.promotional && !input.hasUnsubscribeLink) {
        findings.push({ id: 'unsub', category: 'compliance', severity: 'blocker', messageKey: 'marketing_automation.approvals.guardrails.missingUnsubscribe', fixHref: 'editor' });
    }
    if (input.promotional && !input.hasSender) {
        findings.push({ id: 'sender', category: 'compliance', severity: 'blocker', messageKey: 'marketing_automation.approvals.guardrails.missingSender', fixHref: 'settings' });
    }
    if (input.formRequiresConsent && !input.formHasConsentField) {
        findings.push({ id: 'form-consent', category: 'compliance', severity: 'blocker', messageKey: 'marketing_automation.approvals.guardrails.formConsent', fixHref: 'editor' });
    }
    if (input.unresolvedVariables.length > 0) {
        findings.push({ id: 'vars', category: 'brand', severity: 'blocker', messageKey: 'marketing_automation.approvals.guardrails.unresolvedVariables', fixHref: 'editor' });
    }
    if (input.emptyCtaLinks > 0) {
        findings.push({ id: 'cta', category: 'brand', severity: 'blocker', messageKey: 'marketing_automation.approvals.guardrails.emptyCta', fixHref: 'editor' });
    }
    if (input.missingAltImages > 0) {
        findings.push({ id: 'alt', category: 'brand', severity: 'blocker', messageKey: 'marketing_automation.approvals.guardrails.missingAlt', fixHref: 'editor' });
    }
    if (input.senderBrandMismatch) {
        findings.push({ id: 'brand-mismatch', category: 'brand', severity: 'blocker', messageKey: 'marketing_automation.approvals.guardrails.brandMismatch', fixHref: 'editor' });
    }
    if (input.stockZeroWithoutHide) {
        findings.push({ id: 'stock0', category: 'stock', severity: 'blocker', messageKey: 'marketing_automation.approvals.guardrails.stockZero', fixHref: 'editor' });
    }
    if (!input.defaultLocalePresent) {
        findings.push({ id: 'locale', category: 'i18n', severity: 'blocker', messageKey: 'marketing_automation.approvals.guardrails.defaultLocale', fixHref: 'editor' });
    }
    if (input.brandContrastRatio != null && input.brandContrastRatio < 4.5) {
        findings.push({ id: 'contrast', category: 'brand', severity: 'warning', messageKey: 'marketing_automation.approvals.guardrails.contrast', fixHref: 'brand' });
    }
    if (input.missingPreheader) {
        findings.push({ id: 'preheader', category: 'brand', severity: 'warning', messageKey: 'marketing_automation.approvals.guardrails.preheader', fixHref: 'editor' });
    }
    if (input.stockLow && input.audienceSize > 500) {
        findings.push({ id: 'low-stock', category: 'stock', severity: 'warning', messageKey: 'marketing_automation.approvals.guardrails.lowStock', fixHref: 'editor' });
    }
    if (input.promotional && input.activeDealGuardOff) {
        findings.push({ id: 'deal-guard', category: 'holdout', severity: 'warning', messageKey: 'marketing_automation.approvals.guardrails.dealGuardOff', fixHref: 'settings' });
    }
    if (input.promotional && input.serviceGuardOff) {
        findings.push({ id: 'service-guard', category: 'holdout', severity: 'warning', messageKey: 'marketing_automation.approvals.guardrails.serviceGuardOff', fixHref: 'settings' });
    }
    if (input.activeHoldoutPercent != null && input.activeHoldoutPercent > 0) {
        findings.push({ id: 'holdout', category: 'holdout', severity: 'warning', messageKey: 'marketing_automation.approvals.guardrails.activeHoldout', fixHref: 'experiments' });
    }
    if (input.missingLocaleShare > 0.05) {
        findings.push({ id: 'locales', category: 'i18n', severity: 'warning', messageKey: 'marketing_automation.approvals.guardrails.missingLocales', fixHref: 'editor' });
    }
    return {
        blockers: findings.filter((row) => row.severity === 'blocker'),
        warnings: findings.filter((row) => row.severity === 'warning'),
    };
}
export function canApprove(findings: {
    blockers: GuardrailFinding[];
    warnings: GuardrailFinding[];
}, acknowledgedWarnings: boolean): boolean {
    if (findings.blockers.length > 0)
        return false;
    if (findings.warnings.length > 0 && !acknowledgedWarnings)
        return false;
    return true;
}
