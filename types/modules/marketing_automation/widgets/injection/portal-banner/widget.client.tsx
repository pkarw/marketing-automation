'use client';
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { PortalCard } from "@open-mercato/ui/portal/components/PortalCard";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import type { InjectionWidgetComponentProps } from "@open-mercato/shared/modules/widgets/injection";
type Message = {
    id: string;
    variant: 'banner' | 'card' | 'info';
    title: string;
    body: string;
    ctaLabel: string | null;
    ctaUrl: string | null;
    couponCode: string | null;
};
export default function PortalBannerWidget({ context }: InjectionWidgetComponentProps<Record<string, unknown>, Record<string, unknown>>) {
    const t = useT();
    const placement = typeof context?.view === 'string' && context.view.includes('home') ? 'home' : 'dashboard';
    const [message, setMessage] = React.useState<Message | null>(null);
    const [copied, setCopied] = React.useState(false);
    React.useEffect(() => {
        void apiCall<{
            message?: Message | null;
        }>(`/api/marketing_automation/portal/messages?placement=${placement}`).then((result) => {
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
    return (<div className="mb-4 w-full" style={{ maxWidth: '100%' }}>
      <PortalCard>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-medium">{message.title}</div>
            <p className="mt-1 text-sm text-muted-foreground">{message.body}</p>
            {message.couponCode ? (<div className="mt-2 flex flex-wrap items-center gap-2">
                <code>{message.couponCode}</code>
                <Button type="button" size="sm" variant="outline" onClick={() => {
                void navigator.clipboard.writeText(message.couponCode ?? '');
                setCopied(true);
            }}>{copied ? t('marketing_automation.portal.banner.codeCopied', 'Code copied') : t('marketing_automation.portal.banner.copyCode', 'Copy code')}</Button>
              </div>) : null}
            {message.ctaUrl ? (<Button type="button" size="sm" className="mt-2" onClick={() => {
                void apiCall(`/api/marketing_automation/portal/messages/${message.id}/event`, {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ type: 'click' }),
                });
                window.location.assign(message.ctaUrl ?? '/');
            }}>{message.ctaLabel ?? t('marketing_automation.portal.banner.open', 'Open')}</Button>) : null}
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={dismiss} aria-label={t('marketing_automation.portal.banner.dismiss', 'Dismiss')}>×</Button>
        </div>
      </PortalCard>
    </div>);
}
