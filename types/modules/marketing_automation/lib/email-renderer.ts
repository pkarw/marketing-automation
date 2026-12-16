import { readFieldPath } from "./engine/audience.js";
import { isSafeRedirectUrl, signTrackingToken } from "./engine/tokens.js";
export function escapeHtml(input: string): string {
    return input
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}
/**
 * Interpolates `{{path.to.field}}` placeholders and `{{block:key}}` content blocks.
 */
export function renderTemplateString(template: string, variables: Record<string, unknown>, contentBlocks: Record<string, string> = {}, options: {
    htmlEscapeValues?: boolean;
} = {}): string {
    return template.replace(/\{\{\s*([^}\s]+)\s*\}\}/g, (_match, rawKey: string) => {
        if (rawKey.startsWith('block:')) {
            const blockKey = rawKey.slice('block:'.length);
            return contentBlocks[blockKey] ?? '';
        }
        const resolved = readFieldPath(variables, rawKey);
        if (resolved === null || resolved === undefined)
            return '';
        const str = String(resolved);
        return options.htmlEscapeValues ? escapeHtml(str) : str;
    });
}
export function renderTrackedCampaignEmail(input: {
    subject: string;
    html: string;
    variables: Record<string, unknown>;
    contentBlocks?: Record<string, string>;
    appBaseUrl?: string | null;
    trackingSecret?: string | null;
    trackingContext?: {
        tenantId: string;
        organizationId: string;
        campaignId: string;
        runId: string;
        stepId: string;
        sendId?: string;
    } | null;
    trackOpens?: boolean;
    trackClicks?: boolean;
    unsubscribeLabel?: string;
}): {
    subject: string;
    html: string;
    headers?: Record<string, string>;
} {
    const baseUrl = input.appBaseUrl ? input.appBaseUrl.replace(/\/+$/, '') : null;
    let unsubscribeUrl: string | null = null;
    let headers: Record<string, string> | undefined;
    if (baseUrl && input.trackingSecret && input.trackingContext) {
        const unsubToken = signTrackingToken({
            p: 'unsubscribe',
            t: input.trackingContext.tenantId,
            o: input.trackingContext.organizationId,
            c: input.trackingContext.campaignId,
            r: input.trackingContext.runId,
        }, input.trackingSecret);
        unsubscribeUrl = `${baseUrl}/api/marketing_automation/public/unsubscribe/${encodeURIComponent(unsubToken)}`;
        headers = {
            'List-Unsubscribe': `<${unsubscribeUrl}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        };
    }
    const vars: Record<string, unknown> = {
        ...input.variables,
        ...(unsubscribeUrl ? { unsubscribeUrl } : {}),
    };
    const renderedSubject = renderTemplateString(input.subject, vars, input.contentBlocks, { htmlEscapeValues: false });
    const authorPlacedUnsub = input.html.includes('{{unsubscribeUrl}}');
    let renderedHtml = renderTemplateString(input.html, vars, input.contentBlocks, { htmlEscapeValues: true });
    // Rewrite http(s) links for click tracking AFTER interpolation, leaving unsubscribe links untouched.
    if (input.trackClicks !== false && baseUrl && input.trackingSecret && input.trackingContext) {
        const secret = input.trackingSecret;
        const ctx = input.trackingContext;
        renderedHtml = renderedHtml.replace(/(<a\b[^>]*?\bhref=)(["'])([^"']+)\2/gi, (full, prefix: string, quote: string, href: string) => {
            if (!isSafeRedirectUrl(href) || (unsubscribeUrl && href === unsubscribeUrl))
                return full;
            try {
                const clickToken = signTrackingToken({
                    p: 'click',
                    t: ctx.tenantId,
                    o: ctx.organizationId,
                    c: ctx.campaignId,
                    r: ctx.runId,
                    s: ctx.stepId,
                    ...(ctx.sendId ? { m: ctx.sendId } : {}),
                    u: href,
                }, secret);
                const trackedUrl = `${baseUrl}/api/marketing_automation/public/click/${encodeURIComponent(clickToken)}`;
                return `${prefix}${quote}${trackedUrl}${quote}`;
            }
            catch {
                return full;
            }
        });
    }
    // Append minimal unsubscribe footer only when the author did not place {{unsubscribeUrl}}.
    if (unsubscribeUrl && !authorPlacedUnsub) {
        const label = escapeHtml(input.unsubscribeLabel || 'Unsubscribe');
        renderedHtml += `\n<p style="margin-top:24px;font-size:12px;color:#64748b;"><a href="${unsubscribeUrl}">${label}</a></p>`;
    }
    // Inject 1x1 open tracking pixel.
    if (input.trackOpens !== false && baseUrl && input.trackingSecret && input.trackingContext) {
        const openToken = signTrackingToken({
            p: 'open',
            t: input.trackingContext.tenantId,
            o: input.trackingContext.organizationId,
            c: input.trackingContext.campaignId,
            r: input.trackingContext.runId,
            s: input.trackingContext.stepId,
            ...(input.trackingContext.sendId ? { m: input.trackingContext.sendId } : {}),
        }, input.trackingSecret);
        const pixelUrl = `${baseUrl}/api/marketing_automation/public/open/${encodeURIComponent(openToken)}`;
        renderedHtml += `\n<img src="${pixelUrl}" width="1" height="1" alt="" style="display:none" />`;
    }
    return { subject: renderedSubject, html: renderedHtml, headers };
}
export function renderNpsSurveyEmail(input: {
    subject: string;
    question: string;
    appBaseUrl: string;
    trackingSecret: string;
    tenantId: string;
    organizationId: string;
    campaignId: string;
    runId: string;
    stepId: string;
    unsubscribeUrl?: string | null;
}): {
    subject: string;
    html: string;
    headers?: Record<string, string>;
} {
    const baseUrl = input.appBaseUrl.replace(/\/+$/, '');
    const buttons: string[] = [];
    for (let score = 0; score <= 10; score += 1) {
        const token = signTrackingToken({
            p: 'nps',
            t: input.tenantId,
            o: input.organizationId,
            c: input.campaignId,
            r: input.runId,
            s: input.stepId,
            v: score,
        }, input.trackingSecret);
        const url = `${baseUrl}/api/marketing_automation/public/nps/${encodeURIComponent(token)}`;
        buttons.push(`<a href="${url}" style="display:inline-block;padding:8px 11px;margin:2px;border:1px solid #cbd5e1;border-radius:6px;text-decoration:none;color:#0f172a;font-family:sans-serif;font-size:13px;">${score}</a>`);
    }
    const footer = input.unsubscribeUrl
        ? `<p style="margin-top:24px;font-size:12px;color:#64748b;"><a href="${input.unsubscribeUrl}">Unsubscribe</a></p>`
        : '';
    const html = `
<div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#0f172a;">
  <p style="font-size:16px;line-height:1.5;">${escapeHtml(input.question)}</p>
  <div style="margin:16px 0;">${buttons.join('')}</div>
  <p style="font-size:12px;color:#64748b;">0 = Not at all likely &nbsp;·&nbsp; 10 = Extremely likely</p>
  ${footer}
</div>`.trim();
    const headers = input.unsubscribeUrl
        ? {
            'List-Unsubscribe': `<${input.unsubscribeUrl}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        }
        : undefined;
    return { subject: input.subject, html, headers };
}
