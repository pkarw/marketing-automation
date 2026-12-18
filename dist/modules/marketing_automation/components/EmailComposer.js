'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { COPY_PLACEHOLDERS, interpolate } from "../lib/interpolate.js";
import { containsUnsubscribeLink } from "./validation.js";
import { PreviewFrame } from "./email/PreviewFrame.js";
function applyBlocks(html, blocks) {
    return html.replace(/\{\{\s*block:([a-z0-9][a-z0-9_-]{0,63})\s*\}\}/gi, (_match, key) => blocks[key.toLowerCase()] ?? '');
}
const VARIABLE_LABELS = {
    '{{customer.displayName}}': 'marketing_automation.composer.var.displayName',
    '{{customer.email}}': 'marketing_automation.composer.var.email',
    '{{score.points}}': 'marketing_automation.composer.var.points',
    '{{score.tier}}': 'marketing_automation.composer.var.tier',
    '{{orders.count}}': 'marketing_automation.composer.var.orders',
    '{{orders.totalGross}}': 'marketing_automation.composer.var.spend',
    '{{orders.daysSinceLast}}': 'marketing_automation.composer.var.days',
    '{{unsubscribeUrl}}': 'marketing_automation.composer.var.unsubscribe',
    '{{preferencesUrl}}': 'marketing_automation.composer.var.preferences',
};
/**
 * Split-view HTML editor.
 *
 * The preview is a sandboxed iframe with no permissions, so the HTML the author is typing cannot
 * run a script in the admin app. The same `interpolate` the sender uses fills the preview, so a
 * fallback the author writes is the fallback the recipient will see.
 */
export function EmailComposer({ value, onChange, blocks = [], showSubject = true, onTestSend, onDraft, serverPreview, }) {
    const t = useT();
    const bodyRef = React.useRef(null);
    const subjectRef = React.useRef(null);
    const lastFocus = React.useRef('body');
    const [viewport, setViewport] = React.useState('desktop');
    const [withData, setWithData] = React.useState(true);
    const [picker, setPicker] = React.useState(false);
    const demo = withData
        ? {
            customer: { displayName: 'Anna Kowalska', email: 'anna.kowalska@nordicroast.example' },
            score: { points: 640, tier: 'gold' },
            orders: { count: 6, totalGross: '1240.00', daysSinceLast: 14 },
            unsubscribeUrl: 'https://example.com/unsubscribe',
            preferencesUrl: 'https://example.com/nordic/portal/marketing-preferences',
            referral: { code: 'ANNA-15', url: 'https://example.com/r/ANNA-15' },
        }
        : {};
    const blockHtml = Object.fromEntries(blocks.filter((block) => block.html).map((block) => [block.key, block.html]));
    const localHtml = interpolate(applyBlocks(value.bodyHtml, blockHtml), demo, 'html');
    const localSubject = interpolate(value.subject ?? '', demo, 'text');
    const previewHtml = serverPreview?.html ?? localHtml;
    const previewSubject = serverPreview?.subject ?? localSubject;
    const srcDoc = `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:Georgia,serif;margin:0;padding:24px;color:#1c1917}a{color:#1d4ed8}</style></head><body>${previewHtml}</body></html>`;
    const insert = (token) => {
        const field = lastFocus.current === 'subject' && subjectRef.current ? subjectRef.current : bodyRef.current;
        if (!field) {
            onChange({ ...value, bodyHtml: value.bodyHtml + token });
            return;
        }
        const start = field.selectionStart ?? field.value.length;
        const end = field.selectionEnd ?? start;
        const next = field.value.slice(0, start) + token + field.value.slice(end);
        if (field === subjectRef.current)
            onChange({ ...value, subject: next });
        else
            onChange({ ...value, bodyHtml: next });
        setPicker(false);
    };
    const missingUnsubscribe = !containsUnsubscribeLink(value.bodyHtml, blockHtml);
    const unknownBlock = [...value.bodyHtml.matchAll(/\{\{\s*block:([a-z0-9][a-z0-9_-]{0,63})\s*\}\}/gi)]
        .some((match) => !blocks.some((block) => block.key.toLowerCase() === match[1].toLowerCase()));
    return (_jsxs("div", { className: "grid h-full min-h-0 gap-4 lg:grid-cols-2", children: [_jsxs("div", { className: "flex min-h-0 flex-col gap-2", children: [showSubject ? (_jsxs("div", { className: "space-y-1", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.composer.subject', 'Subject') }), _jsx(Input, { ref: subjectRef, value: value.subject ?? '', onFocus: () => { lastFocus.current = 'subject'; }, onChange: (event) => onChange({ ...value, subject: event.target.value }) })] })) : null, _jsxs("div", { className: "flex flex-wrap gap-1", children: [_jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => setPicker((open) => !open), children: t('marketing_automation.composer.addVariable', '+ Variable') }), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => insert('{{unsubscribeUrl}}'), children: t('marketing_automation.composer.unsubscribe', 'Unsubscribe link') }), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => insert('{{preferencesUrl}}'), children: t('marketing_automation.composer.preferences', 'Preferences link') }), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => insert('{{recommendations}}'), children: t('marketing_automation.composer.recommendations', '+ Recommendations') }), blocks[0] ? (_jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => insert(`{{block:${blocks[0].key}}}`), children: t('marketing_automation.composer.block', '+ Content block') })) : null, onDraft ? (_jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: onDraft, children: t('marketing_automation.composer.ai', 'Write with AI') })) : null, onTestSend ? (_jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: onTestSend, children: t('marketing_automation.composer.testSend', 'Send a test to me') })) : null] }), picker ? (_jsxs("div", { className: "max-h-48 space-y-1 overflow-auto rounded-md border border-border p-2", children: [COPY_PLACEHOLDERS.map((token) => (_jsxs("div", { className: "flex items-center justify-between gap-2 text-xs", children: [_jsx("button", { type: "button", className: "truncate text-left text-foreground", onClick: () => insert(token), children: t(VARIABLE_LABELS[token] ?? token, token) }), _jsx("button", { type: "button", className: "shrink-0 text-muted-foreground underline", onClick: () => insert(token.replace('}}', ' | default: "…"}}')), children: t('marketing_automation.composer.withFallback', 'With fallback') })] }, token))), blocks.map((block) => (_jsx("button", { type: "button", className: "block text-left text-xs text-foreground", onClick: () => insert(`{{block:${block.key}}}`), children: `{{block:${block.key}}}` }, block.key)))] })) : null, _jsx(Textarea, { ref: bodyRef, value: value.bodyHtml, onFocus: () => { lastFocus.current = 'body'; }, onChange: (event) => onChange({ ...value, bodyHtml: event.target.value }), className: "min-h-64 flex-1 font-mono text-xs" }), _jsxs("div", { className: "text-xs text-muted-foreground", children: [missingUnsubscribe ? t('marketing_automation.validation.missingUnsubscribe', 'Add an unsubscribe link.') : t('marketing_automation.composer.unsubscribeOk', 'Unsubscribe link is present.'), unknownBlock ? ` ${t('marketing_automation.validation.unknownBlock', 'A content block in this message does not exist.')}` : ''] })] }), _jsxs("div", { className: "flex min-h-0 flex-col gap-2", children: [_jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsx(Button, { type: "button", size: "sm", variant: viewport === 'desktop' ? 'default' : 'outline', onClick: () => setViewport('desktop'), children: t('marketing_automation.composer.desktop', 'Desktop 600px') }), _jsx(Button, { type: "button", size: "sm", variant: viewport === 'mobile' ? 'default' : 'outline', onClick: () => setViewport('mobile'), children: t('marketing_automation.composer.mobile', 'Mobile 375px') }), _jsx(Button, { type: "button", size: "sm", variant: "outline", onClick: () => setWithData((current) => !current), children: withData
                                    ? t('marketing_automation.composer.withData', 'With sample data')
                                    : t('marketing_automation.composer.withoutData', 'Without data') })] }), _jsxs("div", { className: "rounded-md border border-border bg-muted p-3 text-xs text-muted-foreground", children: [_jsxs("div", { children: [t('marketing_automation.composer.from', 'From'), ": ", t('marketing_automation.composer.fromName', 'Your organization')] }), _jsx("div", { className: "text-foreground", children: previewSubject || t('marketing_automation.composer.noSubject', 'No subject yet') })] }), _jsx("div", { className: "flex flex-1 justify-center overflow-auto rounded-md border border-border bg-muted p-4", children: _jsx(PreviewFrame, { title: t('marketing_automation.composer.preview', 'Message preview'), html: srcDoc, className: "h-[480px] border border-border bg-white", style: { width: viewport === 'desktop' ? 600 : 375 } }) })] })] }));
}
