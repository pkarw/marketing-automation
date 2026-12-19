/**
 * Resolves an outbound webhook credential without ever indexing `process.env` by a
 * caller-supplied name.
 *
 * A journey author or a test-dispatch caller used to pass `secretName: "DATABASE_URL"`
 * and the step read `process.env[secretName]`, which put the database URL on the wire.
 * Only the allowlisted prefixes below are consulted, and the name itself must be a
 * short uppercase identifier so it cannot escape into another variable.
 */
const SECRET_NAME = /^[A-Z0-9_]{1,64}$/;
const ALLOWED_PREFIXES = ['OM_MARKETING_WEBHOOK_SECRET_', 'MA_WEBHOOK_SECRET_'] as const;
export function isWebhookSecretName(value: string | null | undefined): value is string {
    return typeof value === 'string' && SECRET_NAME.test(value);
}
export function resolveWebhookSecret(secretName: string | null | undefined): string {
    if (!isWebhookSecretName(secretName))
        return '';
    for (const prefix of ALLOWED_PREFIXES) {
        const value = process.env[`${prefix}${secretName}`];
        if (typeof value === 'string' && value.length > 0)
            return value;
    }
    return '';
}
