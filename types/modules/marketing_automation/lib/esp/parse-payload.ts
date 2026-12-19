export type ParsedEspEvent = {
    email: string;
    kind: 'hard_bounce' | 'spam_complaint' | 'other';
    eventKey: string | null;
    tenantId: string | null;
    organizationId: string | null;
    subscriptionUrl: string | null;
};
function asRecord(value: unknown): Record<string, unknown> | null {
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function firstEmail(value: unknown): string {
    if (typeof value === 'string' && value.includes('@'))
        return value.trim().toLowerCase();
    if (Array.isArray(value)) {
        for (const item of value) {
            const found = firstEmail(item);
            if (found)
                return found;
        }
    }
    const record = asRecord(value);
    if (!record)
        return '';
    return firstEmail(record.emailAddress ?? record.email ?? record.Email);
}
function scopeFrom(body: Record<string, unknown>, headers: Headers): {
    tenantId: string | null;
    organizationId: string | null;
} {
    const tenantId = typeof body.tenantId === 'string' ? body.tenantId : headers.get('x-tenant-id');
    const organizationId = typeof body.organizationId === 'string' ? body.organizationId : headers.get('x-organization-id');
    const mail = asRecord(body.mail);
    const tags = asRecord(mail?.tags) ?? asRecord(body.metadata) ?? asRecord(body.Metadata);
    return {
        tenantId: tenantId || (typeof tags?.tenantId === 'string' ? tags.tenantId : null) || (typeof tags?.tenant_id === 'string' ? tags.tenant_id : null),
        organizationId: organizationId || (typeof tags?.organizationId === 'string' ? tags.organizationId : null) || (typeof tags?.organization_id === 'string' ? tags.organization_id : null),
    };
}
export function unwrapSns(body: Record<string, unknown>): Record<string, unknown> {
    if (typeof body.Message === 'string') {
        try {
            const inner = JSON.parse(body.Message) as unknown;
            const record = asRecord(inner);
            if (record)
                return { ...record, Type: body.Type, SubscribeURL: body.SubscribeURL };
        }
        catch {
            return body;
        }
    }
    return body;
}
export function parseEspPayload(provider: string, rawBody: Record<string, unknown>, headers: Headers): ParsedEspEvent {
    const body = provider === 'ses' ? unwrapSns(rawBody) : rawBody;
    const scope = scopeFrom(body, headers);
    if (provider === 'ses' && (body.Type === 'SubscriptionConfirmation' || rawBody.Type === 'SubscriptionConfirmation')) {
        const subscribeUrl = typeof (body.SubscribeURL ?? rawBody.SubscribeURL) === 'string'
            ? String(body.SubscribeURL ?? rawBody.SubscribeURL)
            : '';
        return { email: '', kind: 'other', eventKey: null, ...scope, subscriptionUrl: subscribeUrl };
    }
    if (provider === 'resend') {
        const data = asRecord(body.data) ?? body;
        const type = String(body.type ?? '');
        const email = firstEmail(data.to ?? data.email);
        const kind = type === 'email.complained' || /complain/i.test(type) ? 'spam_complaint' : type === 'email.bounced' || /bounce/i.test(type) ? 'hard_bounce' : 'other';
        return { email, kind, eventKey: typeof body.id === 'string' ? body.id : typeof data.email_id === 'string' ? data.email_id : null, ...scope, subscriptionUrl: null };
    }
    if (provider === 'postmark') {
        const recordType = String(body.RecordType ?? body.type ?? '');
        const email = firstEmail(body.Email ?? body.email);
        const kind = recordType === 'SpamComplaint' || /spam/i.test(recordType) ? 'spam_complaint' : recordType === 'Bounce' || /bounce/i.test(recordType) ? 'hard_bounce' : 'other';
        return { email, kind, eventKey: typeof body.MessageID === 'string' ? body.MessageID : null, ...scope, subscriptionUrl: null };
    }
    const bounce = asRecord(body.bounce);
    const complaint = asRecord(body.complaint);
    const email = firstEmail(bounce?.bouncedRecipients) || firstEmail(complaint?.complainedRecipients) || firstEmail(body.email);
    const kind = complaint ? 'spam_complaint' : bounce ? 'hard_bounce' : /complaint/i.test(String(body.type ?? '')) ? 'spam_complaint' : /bounce/i.test(String(body.type ?? '')) ? 'hard_bounce' : 'other';
    const mail = asRecord(body.mail);
    return {
        email,
        kind,
        eventKey: typeof mail?.messageId === 'string' ? mail.messageId : typeof body.id === 'string' ? body.id : null,
        ...scope,
        subscriptionUrl: null,
    };
}
