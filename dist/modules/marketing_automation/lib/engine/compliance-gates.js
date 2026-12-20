export function scoreCompliance(gates) {
    const scored = gates.filter((gate) => gate.status !== 'enterprise_optional');
    const passed = scored.filter((gate) => gate.status === 'pass').length;
    const failed = scored.some((gate) => gate.status === 'fail');
    const warned = scored.some((gate) => gate.status === 'warning');
    return {
        ready: !failed && !warned && passed === scored.length,
        passed,
        total: scored.length,
        badge: failed ? 'blocked' : warned ? 'attention' : 'audit_ready',
    };
}
export function encryptionGate(input) {
    if (!input.tenantEncryptionEnabled) {
        return {
            id: 'encryption',
            status: 'fail',
            summary: 'TENANT_DATA_ENCRYPTION is off',
            summaryKey: 'marketing_automation.compliance.summary.encryptionOff',
            details: input,
        };
    }
    const covered = input.mappedPiiEntities >= input.requiredPiiEntities && input.keyedHashReady;
    return {
        id: 'encryption',
        status: covered ? 'pass' : 'fail',
        summary: covered ? 'Tenant encryption maps cover every PII entity' : 'Encryption map coverage is incomplete',
        summaryKey: covered
            ? 'marketing_automation.compliance.summary.encryptionPass'
            : 'marketing_automation.compliance.summary.encryptionIncomplete',
        details: input,
    };
}
export function privacyGate(uncoveredTables, tableCount) {
    return {
        id: 'privacy',
        status: uncoveredTables === 0 ? 'pass' : 'fail',
        summary: uncoveredTables === 0 ? 'Privacy coverage is complete' : `${uncoveredTables} tables are uncovered`,
        summaryKey: uncoveredTables === 0
            ? 'marketing_automation.compliance.summary.privacyPass'
            : 'marketing_automation.compliance.summary.privacyFail',
        details: { uncoveredTables, tableCount },
    };
}
