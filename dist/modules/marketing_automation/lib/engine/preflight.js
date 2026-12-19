export function runPreflightGuardrails(input) {
    const findings = [];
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
export function canApprove(findings, acknowledgedWarnings) {
    if (findings.blockers.length > 0)
        return false;
    if (findings.warnings.length > 0 && !acknowledgedWarnings)
        return false;
    return true;
}
