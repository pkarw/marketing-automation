export const EMAIL_PROVIDER_KEYS = ['resend', 'ses', 'smtp', 'postmark', 'sendgrid', 'mailgun'] as const;
export const SMS_PROVIDER_KEYS = ['twilio', 'vonage', 'smsapi'] as const;
export const ECOSYSTEM_CONNECTOR_KEYS = ['slack', 'teams', 'n8n', 'make', 'zapier'] as const;
export type EmailProviderKey = (typeof EMAIL_PROVIDER_KEYS)[number];
export type SmsProviderKey = (typeof SMS_PROVIDER_KEYS)[number];
export type ChannelProviderKey = EmailProviderKey | SmsProviderKey;
export type EcosystemConnectorKey = (typeof ECOSYSTEM_CONNECTOR_KEYS)[number];
export type ProviderCatalogEntry = {
    key: ChannelProviderKey;
    channelType: 'email' | 'sms';
    nativeOmPackage: boolean;
    dnsRequired: boolean;
};
export const CHANNEL_PROVIDER_CATALOG: ProviderCatalogEntry[] = [
    { key: 'resend', channelType: 'email', nativeOmPackage: true, dnsRequired: true },
    { key: 'ses', channelType: 'email', nativeOmPackage: true, dnsRequired: true },
    { key: 'smtp', channelType: 'email', nativeOmPackage: true, dnsRequired: true },
    { key: 'postmark', channelType: 'email', nativeOmPackage: false, dnsRequired: true },
    { key: 'sendgrid', channelType: 'email', nativeOmPackage: false, dnsRequired: true },
    { key: 'mailgun', channelType: 'email', nativeOmPackage: false, dnsRequired: true },
    { key: 'twilio', channelType: 'sms', nativeOmPackage: false, dnsRequired: false },
    { key: 'vonage', channelType: 'sms', nativeOmPackage: false, dnsRequired: false },
    { key: 'smsapi', channelType: 'sms', nativeOmPackage: false, dnsRequired: false },
];
export const DNS_RECORDS: Record<EmailProviderKey, {
    spfInclude: string;
    dkimHost: (domain: string) => string;
    dkimKind: 'txt' | 'cname';
}> = {
    resend: { spfInclude: 'include:_spf.resend.com', dkimHost: (domain) => `resend._domainkey.${domain}`, dkimKind: 'txt' },
    ses: { spfInclude: 'include:amazonses.com', dkimHost: (domain) => `selector1._domainkey.${domain}`, dkimKind: 'cname' },
    smtp: { spfInclude: 'include:_spf.google.com', dkimHost: (domain) => `default._domainkey.${domain}`, dkimKind: 'txt' },
    postmark: { spfInclude: 'include:spf.mtasv.net', dkimHost: (domain) => `pm._domainkey.${domain}`, dkimKind: 'txt' },
    sendgrid: { spfInclude: 'include:sendgrid.net', dkimHost: (domain) => `s1._domainkey.${domain}`, dkimKind: 'cname' },
    mailgun: { spfInclude: 'include:mailgun.org', dkimHost: (domain) => `k1._domainkey.${domain}`, dkimKind: 'txt' },
};
export const SLACK_HOSTS = ['hooks.slack.com', 'api.slack.com'];
export const TEAMS_HOST_SUFFIXES = ['.webhook.office.com', '.logic.azure.com'];
export function isEmailProvider(key: string): key is EmailProviderKey {
    return (EMAIL_PROVIDER_KEYS as readonly string[]).includes(key);
}
export function isSmsProvider(key: string): key is SmsProviderKey {
    return (SMS_PROVIDER_KEYS as readonly string[]).includes(key);
}
export function isChannelProvider(key: string): key is ChannelProviderKey {
    return isEmailProvider(key) || isSmsProvider(key);
}
export function isEcosystemConnector(key: string): key is EcosystemConnectorKey {
    return (ECOSYSTEM_CONNECTOR_KEYS as readonly string[]).includes(key);
}
