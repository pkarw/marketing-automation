/**
 * A From header Mailpit and SMTP will keep a display name on.
 *
 * A bare name (`Nordic Roast`) is not a mailbox, so the transport drops `From.Name`. When the
 * author set a name and no address, the name is paired with the tenant's default sender.
 */
export function formatBroadcastFrom(input: {
    fromName?: string | null;
    fromEmail?: string | null;
    defaultFromEmail?: string | null;
}): string | undefined {
    const name = input.fromName?.trim() ?? '';
    const explicit = mailboxAddress(input.fromEmail);
    const fallback = mailboxAddress(input.defaultFromEmail);
    const email = explicit || (name ? fallback : '');
    if (!name && !email)
        return undefined;
    if (name && email)
        return `"${name.replace(/"/g, '')}" <${email}>`;
    return email || undefined;
}
function mailboxAddress(value: string | null | undefined): string {
    const trimmed = value?.trim() ?? '';
    if (!trimmed)
        return '';
    const angled = trimmed.match(/<([^>]+)>/);
    return (angled?.[1] ?? trimmed).trim();
}
