'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { PortalCard } from "@open-mercato/ui/portal/components/PortalCard";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
export default function PortalBannerWidget({ context }) {
    const t = useT();
    const placement = typeof context?.view === 'string' && context.view.includes('home') ? 'home' : 'dashboard';
    const [message, setMessage] = React.useState(null);
    const [copied, setCopied] = React.useState(false);
    React.useEffect(() => {
        void apiCall(`/api/marketing_automation/portal/messages?placement=${placement}`).then((result) => {
            if (result.ok && result.result?.message) {
                setMessage(result.result.message);
                void apiCall(`/api/marketing_automation/portal/messages/${result.result.message.id}/event`, {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ type: 'impression' }),
                });
            }
        });
    }, [placement]);
    if (!message)
        return null;
    const dismiss = () => {
        void apiCall(`/api/marketing_automation/portal/messages/${message.id}/event`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ type: 'dismiss' }),
        });
        setMessage(null);
    };
    return (_jsx("div", { className: "mb-4 w-full", style: { maxWidth: '100%' }, children: _jsx(PortalCard, { children: _jsxs("div", { className: "flex items-start justify-between gap-3", children: [_jsxs("div", { className: "min-w-0", children: [_jsx("div", { className: "font-medium", children: message.title }), _jsx("p", { className: "mt-1 text-sm text-muted-foreground", children: message.body }), message.couponCode ? (_jsxs("div", { className: "mt-2 flex flex-wrap items-center gap-2", children: [_jsx("code", { children: message.couponCode }), _jsx(Button, { type: "button", size: "sm", variant: "outline", onClick: () => {
                                            void navigator.clipboard.writeText(message.couponCode ?? '');
                                            setCopied(true);
                                        }, children: copied ? t('marketing_automation.portal.banner.codeCopied', 'Code copied') : t('marketing_automation.portal.banner.copyCode', 'Copy code') })] })) : null, message.ctaUrl ? (_jsx(Button, { type: "button", size: "sm", className: "mt-2", onClick: () => {
                                    void apiCall(`/api/marketing_automation/portal/messages/${message.id}/event`, {
                                        method: 'POST',
                                        headers: { 'content-type': 'application/json' },
                                        body: JSON.stringify({ type: 'click' }),
                                    });
                                    window.location.assign(message.ctaUrl ?? '/');
                                }, children: message.ctaLabel ?? t('marketing_automation.portal.banner.open', 'Open') })) : null] }), _jsx(Button, { type: "button", variant: "ghost", size: "sm", onClick: dismiss, "aria-label": t('marketing_automation.portal.banner.dismiss', 'Dismiss'), children: "\u00D7" })] }) }) }));
}
