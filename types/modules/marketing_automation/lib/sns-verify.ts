import { createVerify, X509Certificate } from "node:crypto";
import { assertPublicHttpUrl, SsrfError, type DnsLookup } from "./ssrf-guard.js";
import { fetchPublicHttp } from "./safe-fetch.js";
/**
 * AWS SNS HTTPS signature verification for SES event webhooks.
 *
 * The previous handler skipped cryptography for `provider === 'ses'` and then
 * confirmed subscriptions by fetching any URL that merely contained the substring
 * `.amazonaws.com/`. Both holes are closed here: the certificate URL is parsed
 * with `new URL`, pinned to `sns.<region>.amazonaws.com`, fetched without
 * redirects, and the RSA signature is checked over the canonical string-to-sign.
 */
const SNS_HOST = /^sns\.[a-z0-9-]+\.amazonaws\.com$/;
const SNS_CERT_TIMEOUT_MS = 5000;
export type SnsMessage = Record<string, unknown>;
export type SnsVerifyDeps = {
    fetchCert?: (url: string) => Promise<string>;
    resolve?: DnsLookup;
    now?: Date;
};
export class SnsVerifyError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'SnsVerifyError';
    }
}
export function assertSnsServiceUrl(raw: string, kind: 'SigningCertURL' | 'SubscribeURL'): URL {
    let url: URL;
    try {
        url = new URL(raw);
    }
    catch {
        throw new SnsVerifyError(`${kind} is not a url`);
    }
    if (url.protocol !== 'https:')
        throw new SnsVerifyError(`${kind} must use https`);
    if (url.username || url.password)
        throw new SnsVerifyError(`${kind} must not carry credentials`);
    if (url.port && url.port !== '443')
        throw new SnsVerifyError(`${kind} must not override the port`);
    const host = url.hostname.replace(/\.$/, '').toLowerCase();
    if (!SNS_HOST.test(host))
        throw new SnsVerifyError(`${kind} host is not an SNS endpoint`);
    if (kind === 'SigningCertURL' && !url.pathname.endsWith('.pem')) {
        throw new SnsVerifyError('SigningCertURL must point at a .pem certificate');
    }
    return url;
}
function stringField(body: SnsMessage, key: string): string | null {
    const value = body[key];
    return typeof value === 'string' && value.length > 0 ? value : null;
}
export function snsStringToSign(body: SnsMessage): string {
    const type = stringField(body, 'Type');
    if (!type)
        throw new SnsVerifyError('SNS Type is missing');
    const keys = type === 'Notification'
        ? ['Message', 'MessageId', ...(stringField(body, 'Subject') ? ['Subject'] : []), 'Timestamp', 'TopicArn', 'Type']
        : ['Message', 'MessageId', 'SubscribeURL', 'Timestamp', 'Token', 'TopicArn', 'Type'];
    let canonical = '';
    for (const key of keys) {
        const value = stringField(body, key);
        if (!value)
            throw new SnsVerifyError(`SNS ${key} is missing`);
        canonical += `${key}\n${value}\n`;
    }
    return canonical;
}
async function defaultFetchCert(url: string, resolve?: DnsLookup): Promise<string> {
    await assertPublicHttpUrl(url, resolve, { httpsOnly: true });
    const response = await fetchPublicHttp(url, {
        method: 'GET',
        timeoutMs: SNS_CERT_TIMEOUT_MS,
        httpsOnly: true,
        resolve,
    });
    if (!response.ok)
        throw new SnsVerifyError('SNS certificate fetch failed');
    return response.text();
}
export async function verifySnsMessage(body: SnsMessage, deps: SnsVerifyDeps = {}): Promise<void> {
    const signatureVersion = stringField(body, 'SignatureVersion');
    if (signatureVersion !== '1' && signatureVersion !== '2') {
        throw new SnsVerifyError('SNS SignatureVersion must be 1 or 2');
    }
    const signature = stringField(body, 'Signature');
    const certUrl = stringField(body, 'SigningCertURL');
    if (!signature || !certUrl)
        throw new SnsVerifyError('SNS signature is missing');
    assertSnsServiceUrl(certUrl, 'SigningCertURL');
    await assertPublicHttpUrl(certUrl, deps.resolve, { httpsOnly: true });
    const pem = deps.fetchCert
        ? await deps.fetchCert(certUrl)
        : await defaultFetchCert(certUrl, deps.resolve);
    let publicKey: string;
    try {
        publicKey = new X509Certificate(pem).publicKey.export({ type: 'spki', format: 'pem' }).toString();
    }
    catch {
        throw new SnsVerifyError('SNS signing certificate is invalid');
    }
    const algorithm = signatureVersion === '2' ? 'RSA-SHA256' : 'RSA-SHA1';
    const verifier = createVerify(algorithm);
    verifier.update(snsStringToSign(body), 'utf8');
    verifier.end();
    const ok = verifier.verify(publicKey, signature, 'base64');
    if (!ok)
        throw new SnsVerifyError('SNS signature is invalid');
}
export async function confirmSnsSubscription(subscribeUrl: string, deps: SnsVerifyDeps = {}): Promise<void> {
    assertSnsServiceUrl(subscribeUrl, 'SubscribeURL');
    await assertPublicHttpUrl(subscribeUrl, deps.resolve, { httpsOnly: true });
    const response = await fetchPublicHttp(subscribeUrl, {
        method: 'GET',
        timeoutMs: SNS_CERT_TIMEOUT_MS,
        httpsOnly: true,
        resolve: deps.resolve,
    });
    if (!response.ok)
        throw new SnsVerifyError('SNS subscription confirmation failed');
}
export { SsrfError };
