import { sendEmail } from "@open-mercato/shared/lib/email/send";
import { resolveTrackingBaseUrl } from "./tracking/secret.js";
import type { MarketingForm } from "../data/entities.js";
export function doiConfirmUrl(token: string, env: NodeJS.ProcessEnv = process.env): string | null {
    const base = resolveTrackingBaseUrl(env);
    if (!base)
        return null;
    return `${base.replace(/\/+$/, '')}/api/marketing_automation/public/doi/confirm?token=${encodeURIComponent(token)}`;
}
export function doiMailBody(form: MarketingForm, confirmUrl: string, expiresAt: Date): {
    subject: string;
    html: string;
    text: string;
} {
    const subject = (form.confirmationEmailSubject ?? 'Confirm your subscription').replaceAll('{{doi.confirmUrl}}', confirmUrl);
    const document = form.confirmationEmailDocument ?? {};
    const authored = typeof document.html === 'string' ? document.html : typeof document.body === 'string' ? document.body : '';
    const expiry = expiresAt.toISOString();
    const html = (authored || `<p>Please confirm your subscription.</p><p><a href="{{doi.confirmUrl}}">Confirm</a></p><p>This link expires at {{doi.expiresAt}}.</p>`)
        .replaceAll('{{doi.confirmUrl}}', confirmUrl)
        .replaceAll('{{doi.expiresAt}}', expiry);
    const text = `Confirm your subscription: ${confirmUrl}\nThis link expires at ${expiry}.`;
    return { subject: subject.includes(confirmUrl) ? subject : `${subject}`.replace('{{doi.confirmUrl}}', confirmUrl), html, text };
}
export async function sendDoiConfirmation(input: {
    form: MarketingForm;
    email: string;
    token: string;
    expiresAt: Date;
    tenantId: string;
    organizationId: string;
}): Promise<{
    confirmUrl: string;
}> {
    const confirmUrl = doiConfirmUrl(input.token);
    if (!confirmUrl)
        throw new Error('APP_URL is required to send a confirmation email');
    const mail = doiMailBody(input.form, confirmUrl, input.expiresAt);
    await sendEmail({
        to: input.email,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        tenantId: input.tenantId,
        organizationId: input.organizationId,
    });
    return { confirmUrl };
}
