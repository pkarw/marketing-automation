/**
 * Pure scoring for the Enterprise Compliance & Encryption Readiness Center.
 *
 * Optional enterprise modules never fail the OSS baseline: a missing package
 * becomes `enterprise_optional` rather than an audit error.
 */
export type GateStatus = 'pass' | 'warning' | 'fail' | 'enterprise_optional';
export type ComplianceGate = {
    id: 'privacy' | 'encryption' | 'data_exit' | 'rbac' | 'pii_retention';
    status: GateStatus;
    summary: string;
    summaryKey: string;
    details: Record<string, unknown>;
};
export function scoreCompliance(gates: ComplianceGate[]): {
    ready: boolean;
    passed: number;
    total: number;
    badge: 'audit_ready' | 'attention' | 'blocked';
} {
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
export function encryptionGate(input: {
    tenantEncryptionEnabled: boolean;
    mappedPiiEntities: number;
    requiredPiiEntities: number;
    keyedHashReady: boolean;
}): ComplianceGate {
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
export function privacyGate(uncoveredTables: number, tableCount: number): ComplianceGate {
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
