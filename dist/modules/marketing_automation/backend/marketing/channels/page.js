'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@open-mercato/ui/primitives/tabs";
import { Drawer, DrawerBody, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "@open-mercato/ui/primitives/drawer";
import { StepIndicator } from "@open-mercato/ui/primitives/step-indicator";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { CheckboxField } from "@open-mercato/ui/primitives/checkbox-field";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
import { formatDateTime } from "@open-mercato/shared/lib/time";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { TourTriggerButton } from "../../../components/TourTriggerButton.js";
import { tourAnchorProps } from "@open-mercato/shared/lib/guided-tours/anchor";
import { BrandSwitcher, brandApiSuffix } from "../../../components/BrandSwitcher.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
const EMAIL_KEYS = ['resend', 'ses', 'postmark', 'sendgrid', 'mailgun', 'smtp'];
const SMS_KEYS = ['smsapi', 'twilio', 'vonage'];
function providerLabel(t, key) {
    return t(`marketing_automation.v10.provider.${key}`, key === 'ses' ? 'Amazon SES' : key === 'smtp' ? 'Custom SMTP' : key.toUpperCase());
}
function statusLabel(t, status) {
    if (status === 'connected')
        return t('marketing_automation.v10.status.connected', 'Active');
    if (status === 'paused')
        return t('marketing_automation.v10.status.paused', 'Paused');
    if (status === 'error')
        return t('marketing_automation.v10.status.error', 'Needs attention');
    return t('marketing_automation.v10.status.disconnected', 'Not configured');
}
function dnsLabel(t, status) {
    if (status === 'verified')
        return t('marketing_automation.v10.dns.verified', 'Verified');
    if (status === 'warning')
        return t('marketing_automation.v10.dns.warning', 'Warning');
    if (status === 'syntax')
        return t('marketing_automation.v10.dns.syntax', 'Syntax error');
    if (status === 'timeout')
        return t('marketing_automation.v10.dns.timeoutBadge', 'DNS timeout');
    return t('marketing_automation.v10.dns.missingBadge', 'Missing record');
}
export default function ChannelsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('channels-v10');
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    const [providers, setProviders] = React.useState(null);
    const [connectors, setConnectors] = React.useState([]);
    const [deliveries, setDeliveries] = React.useState([]);
    const [wizard, setWizard] = React.useState(null);
    const [step, setStep] = React.useState(0);
    const [domain, setDomain] = React.useState('mail.example.com');
    const [fromName, setFromName] = React.useState('Store');
    const [fromEmail, setFromEmail] = React.useState('hello@example.com');
    const [senderId, setSenderId] = React.useState('SKLEPPL');
    const [smsMode, setSmsMode] = React.useState('pro');
    const [gsm, setGsm] = React.useState(true);
    const [region, setRegion] = React.useState('eu');
    const [apiKey, setApiKey] = React.useState('');
    const [webhookSecret, setWebhookSecret] = React.useState('');
    const [rotate, setRotate] = React.useState(false);
    const [dns, setDns] = React.useState(null);
    const [dnsLoading, setDnsLoading] = React.useState(false);
    const [testTo, setTestTo] = React.useState('');
    const [testResult, setTestResult] = React.useState(null);
    const [connectOpen, setConnectOpen] = React.useState(null);
    const [webhookUrl, setWebhookUrl] = React.useState('');
    const [channelName, setChannelName] = React.useState('#sales-vip-alerts');
    const [inboundUrl, setInboundUrl] = React.useState(null);
    const [inboundOnce, setInboundOnce] = React.useState(null);
    const [events, setEvents] = React.useState(['lead_captured', 'deal_won']);
    const [payloadPreview, setPayloadPreview] = React.useState('{\n  "event": "lead_captured"\n}');
    const [lastTest, setLastTest] = React.useState(null);
    const load = React.useCallback(() => {
        const suffix = brandApiSuffix();
        void apiCall(`/api/marketing_automation/channels/providers${suffix}`).then((result) => {
            if (result.ok)
                setProviders(result.result?.providers ?? []);
        });
        void apiCall('/api/marketing_automation/connectors/ecosystem').then((result) => {
            if (!result.ok)
                return;
            setConnectors(result.result?.connectors ?? []);
            setDeliveries(result.result?.deliveries ?? []);
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    const copy = async (value) => {
        await navigator.clipboard.writeText(value);
        flash(t('marketing_automation.v10.copied', 'Copied to clipboard'), 'success');
    };
    const openWizard = (provider) => {
        setWizard(provider);
        setStep(0);
        setApiKey('');
        setWebhookSecret('');
        setRotate(!provider.keyMask);
        setDns(null);
        setTestResult(null);
        setDomain(typeof provider.senderConfig.domain === 'string' ? provider.senderConfig.domain : 'mail.example.com');
        setSenderId(typeof provider.senderConfig.senderId === 'string' ? provider.senderConfig.senderId : 'SKLEPPL');
    };
    const saveWizard = async (activate) => {
        if (!wizard)
            return;
        await runMutation(() => apiCallOrThrow(`/api/marketing_automation/channels/providers${brandApiSuffix()}`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                providerKey: wizard.providerKey,
                action: activate ? 'connect' : 'save',
                apiKey: apiKey || undefined,
                webhookSecret: webhookSecret || undefined,
                isDefault: activate,
                senderConfig: { domain, fromName, fromEmail, senderId, smsMode, gsm, region },
            }),
        }));
        setApiKey('');
        setRotate(false);
        load();
    };
    const checkDns = async () => {
        if (!wizard)
            return;
        setDnsLoading(true);
        const result = await runMutation(() => apiCall(`/api/marketing_automation/dns-check${brandApiSuffix()}`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ domain, provider: wizard.providerKey }),
        }));
        setDns(result.result?.records ?? []);
        setDnsLoading(false);
    };
    const deliveryColumns = React.useMemo(() => [
        { header: t('marketing_automation.v10.deliveries.time', 'Time'), cell: ({ row }) => formatDateTime(row.original.createdAt) ?? '—' },
        { header: t('marketing_automation.v10.deliveries.event', 'Event'), cell: ({ row }) => row.original.eventLabel ?? t('marketing_automation.v10.event.test', 'Test event') },
        { header: t('marketing_automation.v10.deliveries.target', 'Target'), cell: ({ row }) => row.original.targetHost ?? '—' },
        { header: t('marketing_automation.v10.deliveries.http', 'HTTP status'), cell: ({ row }) => row.original.httpStatus ?? '—' },
        { header: t('marketing_automation.v10.deliveries.duration', 'Response time'), cell: ({ row }) => row.original.durationMs != null ? `${row.original.durationMs} ms` : '—' },
        { header: t('marketing_automation.v10.deliveries.attempts', 'Attempts'), cell: ({ row }) => String(row.original.attempts) },
        {
            header: t('marketing_automation.v10.deliveries.actions', 'Actions'),
            cell: ({ row }) => (_jsx(Button, { size: "sm", variant: "outline", onClick: () => { void runMutation(() => apiCall(`/api/marketing_automation/connectors/ecosystem/deliveries/${row.original.id}/retry`, { method: 'POST' })).then(load); }, children: t('marketing_automation.v10.retry', 'Retry') })),
        },
    ], [load, t]);
    if (!providers) {
        return _jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsx(Skeleton, { className: "h-40 w-full" })] }) });
    }
    const emailProviders = providers.filter((item) => EMAIL_KEYS.includes(item.providerKey));
    const smsProviders = providers.filter((item) => SMS_KEYS.includes(item.providerKey));
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsxs("div", { className: "mb-4 flex min-w-0 flex-wrap items-center justify-between gap-2", children: [_jsx("h1", { className: "text-lg font-semibold", children: t('marketing_automation.v10.channels.title', 'Channels and integrations') }), _jsx(TourTriggerButton, { tourId: "marketing_automation.channel-setup" }), _jsxs("div", { className: "flex shrink-0 items-center gap-2", children: [_jsx(BrandSwitcher, { onChange: () => load() }), _jsx(Button, { variant: "outline", onClick: load, children: t('marketing_automation.v10.refresh', 'Refresh') })] })] }), _jsxs(Tabs, { defaultValue: "email", children: [_jsxs(TabsList, { children: [_jsx(TabsTrigger, { value: "email", children: t('marketing_automation.v10.tab.email', 'Email') }), _jsx(TabsTrigger, { value: "sms", children: t('marketing_automation.v10.tab.sms', 'SMS') }), _jsx(TabsTrigger, { value: "comms", children: t('marketing_automation.v10.tab.comms', 'Slack and Teams') }), _jsx(TabsTrigger, { value: "auto", children: t('marketing_automation.v10.tab.auto', 'n8n, Make and Zapier') }), _jsx(TabsTrigger, { value: "whatsapp", children: t('marketing_automation.channels.whatsapp.nav', 'WhatsApp Business Cloud') }), _jsx(TabsTrigger, { value: "webpush", children: t('marketing_automation.channels.webPush.nav', 'Customer Web Push') })] }), _jsx(TabsContent, { value: "email", children: _jsx("div", { className: "grid gap-3 md:grid-cols-2 xl:grid-cols-3", ...tourAnchorProps('marketing_automation.channels.provider-grid'), children: emailProviders.map((provider) => (_jsx(ProviderCard, { provider: provider, t: t, onConfigure: () => openWizard(provider), onDisconnect: () => {
                                        void confirm({ text: t('marketing_automation.v10.disconnectConfirm', 'Disconnect this provider? Stored keys will be removed.') }).then((ok) => {
                                            if (!ok)
                                                return;
                                            void runMutation(() => apiCallOrThrow(`/api/marketing_automation/channels/providers${brandApiSuffix()}`, {
                                                method: 'POST', headers: { 'content-type': 'application/json' },
                                                body: JSON.stringify({ providerKey: provider.providerKey, action: 'disconnect' }),
                                            })).then(load);
                                        });
                                    } }, provider.providerKey))) }) }), _jsx(TabsContent, { value: "sms", children: _jsx("div", { className: "grid gap-3 md:grid-cols-2 xl:grid-cols-3", children: smsProviders.map((provider) => (_jsx(ProviderCard, { provider: provider, t: t, onConfigure: () => openWizard(provider), onDisconnect: () => {
                                        void runMutation(() => apiCallOrThrow(`/api/marketing_automation/channels/providers${brandApiSuffix()}`, {
                                            method: 'POST', headers: { 'content-type': 'application/json' },
                                            body: JSON.stringify({ providerKey: provider.providerKey, action: 'disconnect' }),
                                        })).then(load);
                                    } }, provider.providerKey))) }) }), _jsxs(TabsContent, { value: "comms", children: [_jsx("div", { className: "grid gap-3 md:grid-cols-2", children: connectors.filter((item) => item.connectorType === 'slack' || item.connectorType === 'teams').map((connector) => (_jsxs("div", { className: "min-w-0 rounded-lg border border-border p-4", children: [_jsxs("div", { className: "mb-2 flex items-center justify-between gap-2", children: [_jsx("div", { className: "font-medium", children: connector.connectorType === 'slack' ? t('marketing_automation.v10.provider.slack', 'Slack') : t('marketing_automation.v10.provider.teams', 'Microsoft Teams') }), _jsx(StatusBadge, { variant: connector.status === 'connected' ? 'success' : 'warning', children: statusLabel(t, connector.status) })] }), _jsx("p", { className: "text-sm text-muted-foreground", children: connector.channelName ?? t('marketing_automation.v10.noChannel', 'No channel selected yet') }), _jsx("p", { className: "text-sm", children: connector.webhookMask ?? t('marketing_automation.v10.noWebhook', 'Webhook not saved') }), _jsxs("div", { className: "mt-3 flex flex-wrap gap-2", children: [connector.status === 'connected' || connector.status === 'paused' ? (_jsx(Button, { variant: "outline", onClick: () => { void runMutation(() => apiCall('/api/marketing_automation/connectors/ecosystem', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'disconnect', connectorType: connector.connectorType }) })).then(load); }, children: t('marketing_automation.v10.disconnect', 'Disconnect') })) : (_jsx(Button, { onClick: () => { setConnectOpen(connector.connectorType); setWebhookUrl(''); }, children: t('marketing_automation.v10.connect', 'Connect') })), connector.id ? (_jsxs(_Fragment, { children: [_jsx(Button, { variant: "outline", onClick: () => {
                                                                    void runMutation(() => apiCall(`/api/marketing_automation/connectors/ecosystem/${connector.id}/test`, { method: 'POST' })).then((result) => setLastTest(`${result.result?.httpStatus ?? '—'} · ${result.result?.durationMs ?? 0} ms`));
                                                                }, children: t('marketing_automation.v10.sendTest', 'Send test message') }), connector.status === 'paused' ? (_jsx(Button, { variant: "outline", onClick: () => { void runMutation(() => apiCall('/api/marketing_automation/connectors/ecosystem', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'activate', connectorType: connector.connectorType, id: connector.id }) })).then(load); }, children: t('marketing_automation.v10.activate', 'Activate') })) : (_jsx(Button, { variant: "outline", onClick: () => { void runMutation(() => apiCall('/api/marketing_automation/connectors/ecosystem', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'pause', connectorType: connector.connectorType, id: connector.id }) })).then(load); }, children: t('marketing_automation.v10.pause', 'Pause') }))] })) : null] })] }, connector.connectorType))) }), lastTest ? _jsx("p", { className: "mt-3 text-sm", children: lastTest }) : null] }), _jsxs(TabsContent, { value: "auto", children: [_jsx("div", { className: "mb-4 grid gap-3 md:grid-cols-3", children: ['n8n', 'make', 'zapier'].map((platform) => (_jsxs("div", { className: "rounded-lg border border-border p-4", children: [_jsx("div", { className: "font-medium", children: t(`marketing_automation.v10.provider.${platform}`, platform) }), _jsx(Button, { className: "mt-3", variant: "outline", onClick: () => {
                                                    void apiCall(`/api/marketing_automation/connectors/blueprints/${platform}?inboundUrl=${encodeURIComponent(inboundUrl ?? '')}`).then((result) => {
                                                        const blob = new Blob([JSON.stringify(result.result?.blueprint ?? {}, null, 2)], { type: 'application/json' });
                                                        const url = URL.createObjectURL(blob);
                                                        const link = document.createElement('a');
                                                        link.href = url;
                                                        link.download = `${platform}-blueprint.json`;
                                                        link.click();
                                                    });
                                                }, children: platform === 'zapier' ? t('marketing_automation.v10.copyZapier', 'Copy Zapier recipe') : t('marketing_automation.v10.downloadBlueprint', 'Download JSON blueprint') })] }, platform))) }), _jsxs("div", { className: "mb-4 rounded-lg border border-border p-4", children: [_jsx("h2", { className: "mb-2 font-medium", children: t('marketing_automation.v10.outboundTitle', 'Outbound webhooks') }), _jsx("div", { className: "grid gap-2 md:grid-cols-2", children: ['lead_captured', 'form_submitted', 'deal_won', 'consent_changed', 'cart_abandoned', 'rfm_at_risk', 'coupon_redeemed', 'campaign_error', 'journey_step_reached'].map((eventKey) => (_jsx(CheckboxField, { label: t(`marketing_automation.v10.event.${eventKey}`, eventKey), checked: events.includes(eventKey), onCheckedChange: (checked) => {
                                                    setEvents((current) => checked ? [...current, eventKey] : current.filter((item) => item !== eventKey));
                                                    setPayloadPreview(JSON.stringify({ event: eventKey, sample: { contactName: 'Anna Kowalska' } }, null, 2));
                                                } }, eventKey))) }), _jsx("pre", { className: "mt-3 overflow-auto rounded-md bg-muted p-3 text-xs", children: payloadPreview }), _jsxs("div", { className: "mt-3 flex flex-wrap gap-2", children: [connectors.filter((item) => item.connectorType === 'n8n' || item.connectorType === 'make' || item.connectorType === 'zapier').map((connector) => (connector.status === 'connected' ? (_jsxs(Button, { variant: "outline", onClick: () => { void runMutation(() => apiCall('/api/marketing_automation/connectors/ecosystem', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'disconnect', connectorType: connector.connectorType }) })).then(load); }, children: [t('marketing_automation.v10.disconnect', 'Disconnect'), " ", t(`marketing_automation.v10.provider.${connector.connectorType}`, connector.connectorType)] }, connector.connectorType)) : (_jsxs(Button, { onClick: () => { setConnectOpen(connector.connectorType); setWebhookUrl(''); }, children: [t('marketing_automation.v10.connect', 'Connect'), " ", t(`marketing_automation.v10.provider.${connector.connectorType}`, connector.connectorType)] }, connector.connectorType)))), connectors.find((item) => item.connectorType === 'n8n')?.id ? (_jsx(Button, { variant: "outline", onClick: () => {
                                                        const id = connectors.find((item) => item.connectorType === 'n8n')?.id;
                                                        if (!id)
                                                            return;
                                                        void runMutation(() => apiCall(`/api/marketing_automation/connectors/ecosystem/${id}/test`, { method: 'POST' })).then((result) => {
                                                            setLastTest(`${result.result?.httpStatus ?? '—'} · ${result.result?.durationMs ?? 0} ms · ${result.result?.signaturePreview ?? ''}`);
                                                        });
                                                    }, children: t('marketing_automation.v10.sendTestWebhook', 'Send test webhook') })) : null] }), lastTest ? _jsx("p", { className: "mt-2 text-sm", children: lastTest }) : null] }), _jsxs("div", { className: "mb-4 rounded-lg border border-border p-4", children: [_jsx("h2", { className: "mb-2 font-medium", children: t('marketing_automation.v10.inboundTitle', 'Signed inbound endpoint') }), (() => {
                                            const inboundConnector = connectors.find((item) => item.inboundConfigured);
                                            const inboundActive = Boolean(inboundUrl) || inboundConnector?.inboundConfigured === true;
                                            const maskedUrl = inboundUrl
                                                ? inboundUrl
                                                : `${typeof window !== 'undefined' ? window.location.origin : ''}/api/marketing_automation/connectors/inbound`;
                                            if (!inboundActive) {
                                                return _jsx(EmptyState, { title: t('marketing_automation.v10.noInbound', 'Generate a signed inbound endpoint to trigger journeys from n8n, Make or Zapier.') });
                                            }
                                            const inboundMask = inboundConnector?.inboundMask
                                                ?? (inboundOnce ? `••••${inboundOnce.slice(-4)}` : null);
                                            return (_jsxs("div", { className: "space-y-2", children: [_jsx(StatusBadge, { variant: "success", children: t('marketing_automation.v10.status.active', 'Active') }), _jsx("p", { className: "break-all text-sm", children: maskedUrl }), inboundMask ? _jsx("p", { className: "text-sm text-muted-foreground", children: inboundMask }) : null] }));
                                        })(), _jsxs("div", { className: "mt-3 flex flex-wrap gap-2", children: [connectors.some((item) => item.inboundConfigured) || inboundUrl ? (_jsxs(_Fragment, { children: [_jsx(Button, { onClick: () => {
                                                                void runMutation(() => apiCall('/api/marketing_automation/connectors/inbound-token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ connectorType: 'n8n', action: 'generate' }) })).then((result) => {
                                                                    setInboundUrl(result.result?.url ?? null);
                                                                    setInboundOnce(result.result?.tokenOnce ?? null);
                                                                    load();
                                                                });
                                                            }, children: t('marketing_automation.v10.rotateSecret', 'Rotate secret') }), _jsx(Button, { variant: "outline", onClick: () => {
                                                                void runMutation(() => apiCall('/api/marketing_automation/connectors/inbound-token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ connectorType: 'n8n', action: 'revoke' }) })).then(() => {
                                                                    setInboundUrl(null);
                                                                    setInboundOnce(null);
                                                                    load();
                                                                });
                                                            }, children: t('marketing_automation.v10.revokeInbound', 'Revoke') })] })) : (_jsx(Button, { onClick: () => {
                                                        void runMutation(() => apiCall('/api/marketing_automation/connectors/inbound-token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ connectorType: 'n8n', action: 'generate' }) })).then((result) => {
                                                            setInboundUrl(result.result?.url ?? null);
                                                            setInboundOnce(result.result?.tokenOnce ?? null);
                                                            load();
                                                        });
                                                    }, children: t('marketing_automation.v10.generateInbound', 'Generate signed inbound endpoint') })), inboundUrl ? _jsx(Button, { variant: "outline", onClick: () => { void copy(inboundUrl); }, children: t('marketing_automation.v10.copyUrl', 'Copy URL') }) : null, inboundUrl ? _jsx(Button, { variant: "outline", onClick: () => { void copy(`curl -X POST '${inboundUrl}' -H 'content-type: application/json' -H 'X-Inbound-Token: ${inboundOnce ?? 'YOUR_TOKEN'}' -d '{"email":"lead@example.com"}'`); }, children: t('marketing_automation.v10.copyCurl', 'Copy cURL example') }) : null] })] }), deliveries.length === 0 ? (_jsx(EmptyState, { title: t('marketing_automation.v10.noDeliveries', 'No deliveries in the last day. Send a test webhook to see the history.') })) : (_jsx(DataTable, { columns: deliveryColumns, data: deliveries }))] }), _jsx(TabsContent, { value: "whatsapp", children: _jsx(WhatsappPanel, { t: t, runMutation: runMutation }) }), _jsx(TabsContent, { value: "webpush", children: _jsx(WebPushPanel, { t: t, runMutation: runMutation }) })] }), _jsx(Drawer, { open: Boolean(wizard), onOpenChange: (open) => {
                        if (!open)
                            setWizard(null);
                    }, children: _jsxs(DrawerContent, { className: "w-full max-w-[680px]", children: [_jsx(DrawerHeader, { children: _jsx(DrawerTitle, { children: wizard ? providerLabel(t, wizard.providerKey) : '' }) }), _jsxs(DrawerBody, { className: "space-y-4", children: [_jsx(StepIndicator, { steps: [
                                            { id: 'sender', label: t('marketing_automation.v10.wizard.step1', 'Provider and sender'), status: step === 0 ? 'current' : 'complete' },
                                            { id: 'creds', label: t('marketing_automation.v10.wizard.step2', 'Secure credentials'), status: step === 1 ? 'current' : step > 1 ? 'complete' : 'pending' },
                                            { id: 'dns', label: wizard?.channelType === 'sms' ? t('marketing_automation.v10.wizard.step3Sms', 'Test and activate') : t('marketing_automation.v10.wizard.step3', 'DNS check and test'), status: step === 2 ? 'current' : 'pending' },
                                        ], onStepClick: (id) => setStep(id === 'sender' ? 0 : id === 'creds' ? 1 : 2) }), step === 0 && wizard ? (_jsx("div", { className: "space-y-3", children: wizard.channelType === 'email' ? (_jsxs(_Fragment, { children: [_jsx(Label, { children: t('marketing_automation.v10.domain', 'Sending domain') }), _jsx(Input, { value: domain, onChange: (event) => setDomain(event.target.value) }), _jsx(Label, { children: t('marketing_automation.v10.fromName', 'Sender name') }), _jsx(Input, { value: fromName, onChange: (event) => setFromName(event.target.value) }), _jsx(Label, { children: t('marketing_automation.v10.fromEmail', 'From email') }), _jsx(Input, { value: fromEmail, onChange: (event) => setFromEmail(event.target.value) }), (wizard.providerKey === 'mailgun' || wizard.providerKey === 'ses') ? (_jsxs(SegmentedControl, { value: region, onValueChange: setRegion, children: [_jsx(SegmentedControlItem, { value: "eu", children: t('marketing_automation.v10.region.eu', 'Europe') }), _jsx(SegmentedControlItem, { value: "us", children: t('marketing_automation.v10.region.us', 'United States') })] })) : null] })) : (_jsxs(_Fragment, { children: [wizard.providerKey === 'smsapi' ? (_jsxs(SegmentedControl, { value: smsMode, onValueChange: setSmsMode, children: [_jsx(SegmentedControlItem, { value: "pro", children: t('marketing_automation.v10.smsapi.pro', 'PRO (own sender name)') }), _jsx(SegmentedControlItem, { value: "eco", children: t('marketing_automation.v10.smsapi.eco', 'ECO') })] })) : null, _jsx(Label, { children: t('marketing_automation.v10.smsSender', 'SMS sender') }), _jsx(Input, { value: senderId, maxLength: 11, onChange: (event) => setSenderId(event.target.value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 11)) }), _jsxs("p", { className: "text-xs text-muted-foreground", children: [senderId.length, "/11"] }), wizard.providerKey === 'smsapi' ? (_jsx(SwitchField, { label: t('marketing_automation.v10.smsapi.gsm', 'Normalize Polish characters to GSM-7'), checked: gsm, onCheckedChange: (checked) => setGsm(checked === true) })) : null] })) })) : null, step === 1 && wizard ? (_jsxs("div", { className: "space-y-3", ...tourAnchorProps('marketing_automation.channels.credentials-form'), children: [_jsx(Alert, { status: "information", children: _jsx(AlertDescription, { children: t('marketing_automation.v10.credentials.notice', 'Keys are encrypted per organization and never written to environment files or logs.') }) }), wizard.envSecretDetected ? _jsx(Alert, { status: "warning", children: _jsx(AlertDescription, { children: t('marketing_automation.v10.credentials.envDetected', 'An older environment secret was detected. Save the secret here to move it into the encrypted store.') }) }) : null, wizard.keyMask && !rotate ? (_jsxs("div", { className: "flex items-center justify-between gap-2 rounded-md border border-border p-3", children: [_jsxs("span", { children: [wizard.keyMask, " \u00B7 ", t('marketing_automation.v10.credentials.saved', 'Saved')] }), _jsx(Button, { variant: "outline", onClick: () => setRotate(true), children: t('marketing_automation.v10.credentials.rotate', 'Rotate / change key') })] })) : (_jsxs(_Fragment, { children: [_jsx(Label, { children: t('marketing_automation.v10.credentials.apiKey', 'API key') }), _jsx(Input, { type: "password", value: apiKey, onChange: (event) => setApiKey(event.target.value) })] })), wizard.channelType === 'email' ? (_jsxs(_Fragment, { children: [_jsx(Label, { children: t('marketing_automation.v10.credentials.webhookSecret', 'Bounce and complaint signing secret') }), _jsx(Input, { type: "password", value: webhookSecret, onChange: (event) => setWebhookSecret(event.target.value) })] })) : null] })) : null, step === 2 && wizard ? (_jsxs("div", { className: "space-y-3", children: [wizard.channelType === 'email' ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "flex items-center justify-between gap-2", children: [_jsxs("div", { ...tourAnchorProps('marketing_automation.channels.dns-checker'), children: [t('marketing_automation.v10.dns.title', 'DNS verification'), " \u00B7 ", domain] }), _jsx(Button, { variant: "outline", onClick: () => { void checkDns(); }, children: t('marketing_automation.v10.dns.checkNow', 'Check DNS now') })] }), wizard.dnsLastCheckedAt ? _jsx("p", { className: "text-xs text-muted-foreground", children: formatDateTime(wizard.dnsLastCheckedAt) }) : null, dnsLoading ? _jsx(Skeleton, { className: "h-24 w-full" }) : null, (dns ?? []).map((record) => (_jsxs("div", { className: "rounded-md border border-border p-3", children: [_jsxs("div", { className: "flex items-center justify-between gap-2", children: [_jsx("div", { className: "font-medium", children: record.type }), _jsx(StatusBadge, { variant: record.status === 'verified' ? 'success' : record.status === 'warning' || record.status === 'timeout' ? 'warning' : 'error', children: dnsLabel(t, record.status) })] }), _jsxs("div", { className: "mt-1 flex flex-wrap gap-2 text-sm", children: [_jsx("span", { className: "min-w-0 break-all", children: record.host }), _jsx(Button, { size: "sm", variant: "ghost", onClick: () => { void copy(record.host); }, children: t('marketing_automation.v10.dns.copyHost', 'Copy host') }), _jsx(Button, { size: "sm", variant: "ghost", onClick: () => { void copy(record.expected); }, children: t('marketing_automation.v10.dns.copyValue', 'Copy value') })] }), record.status !== 'verified' ? _jsx("p", { className: "mt-1 text-sm text-muted-foreground", children: t(record.hintKey, 'Copy the record into DNS and check again after a few minutes.') }) : null] }, record.type)))] })) : (_jsx("p", { className: "text-sm", children: t('marketing_automation.v10.smsHealth', 'SMS providers skip DNS and run an API health check instead.') })), _jsx(Label, { children: t('marketing_automation.v10.testRecipient', 'Test recipient') }), _jsx(Input, { value: testTo, onChange: (event) => setTestTo(event.target.value) }), _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx(Button, { variant: "outline", onClick: () => {
                                                            void runMutation(() => apiCall(`/api/marketing_automation/channels/providers/${wizard.providerKey}/test${brandApiSuffix()}`, {
                                                                method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'health' }),
                                                            })).then((result) => setTestResult(`${result.result?.httpStatus ?? '—'} · ${result.result?.durationMs ?? 0} ms`));
                                                        }, children: t('marketing_automation.v10.testConnection', 'Test connection') }), _jsx(Button, { variant: "outline", onClick: () => {
                                                            void runMutation(() => apiCall(`/api/marketing_automation/channels/providers/${wizard.providerKey}/test${brandApiSuffix()}`, {
                                                                method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'send', to: testTo }),
                                                            })).then((result) => setTestResult(`${result.result?.httpStatus ?? '—'} · ${result.result?.durationMs ?? 0} ms`));
                                                        }, children: _jsx("span", { ...tourAnchorProps('marketing_automation.channels.test-send-button'), children: wizard.channelType === 'sms' ? t('marketing_automation.v10.testSms', 'Send test SMS') : t('marketing_automation.v10.testEmail', 'Send test email') }) })] }), testResult ? _jsx("p", { className: "text-sm", children: testResult }) : null] })) : null] }), _jsxs(DrawerFooter, { className: "flex justify-between gap-2", children: [_jsx(Button, { variant: "outline", disabled: step === 0, onClick: () => setStep((current) => Math.max(0, current - 1)), children: t('marketing_automation.v10.back', 'Back') }), step < 2 ? (_jsx(Button, { onClick: () => {
                                            if (step === 1)
                                                void saveWizard(false);
                                            setStep((current) => current + 1);
                                        }, children: t('marketing_automation.v10.next', 'Next') })) : (_jsx(Button, { onClick: () => { void saveWizard(true).then(() => setWizard(null)); }, ...tourAnchorProps('marketing_automation.channels.default-toggle'), children: t('marketing_automation.v10.activateDefault', 'Activate as default') }))] })] }) }), _jsx(Dialog, { open: Boolean(connectOpen), onOpenChange: (open) => {
                        if (!open)
                            setConnectOpen(null);
                    }, children: _jsxs(DialogContent, { children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: t('marketing_automation.v10.connectDialog', 'Connect with an HTTPS webhook') }) }), _jsx(Label, { children: t('marketing_automation.v10.webhookUrl', 'Webhook URL') }), _jsx(Input, { value: webhookUrl, onChange: (event) => setWebhookUrl(event.target.value) }), _jsx(Label, { children: t('marketing_automation.v10.channelName', 'Channel name') }), _jsx(Input, { value: channelName, onChange: (event) => setChannelName(event.target.value) }), _jsxs(DialogFooter, { children: [_jsx(Button, { variant: "outline", onClick: () => setConnectOpen(null), children: t('marketing_automation.v10.cancel', 'Cancel') }), _jsx(Button, { disabled: !webhookUrl.startsWith('https://'), onClick: () => {
                                            if (!connectOpen)
                                                return;
                                            void runMutation(() => apiCallOrThrow('/api/marketing_automation/connectors/ecosystem', {
                                                method: 'POST', headers: { 'content-type': 'application/json' },
                                                body: JSON.stringify({ action: 'connect', connectorType: connectOpen, webhookUrl, channelName, events }),
                                            })).then(() => { setConnectOpen(null); load(); });
                                        }, children: t('marketing_automation.v10.connect', 'Connect') })] })] }) }), ConfirmDialogElement] }) }));
}
function WhatsappPanel({ t, runMutation }) {
    const [data, setData] = React.useState(null);
    const [wabaId, setWabaId] = React.useState('');
    const [phoneNumberId, setPhoneNumberId] = React.useState('');
    const [accessToken, setAccessToken] = React.useState('');
    const [appSecret, setAppSecret] = React.useState('');
    React.useEffect(() => {
        void apiCall('/api/marketing_automation/channels/whatsapp').then((result) => {
            if (result.ok)
                setData(result.result ?? null);
        });
    }, []);
    return (_jsxs("div", { className: "space-y-3 rounded-lg border p-4", children: [_jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.channels.whatsapp.help', 'Meta tokens stay in the integrations vault. After save only a masked suffix is shown.') }), _jsx(Input, { value: wabaId, onChange: (event) => setWabaId(event.target.value), placeholder: t('marketing_automation.channels.whatsapp.waba', 'WhatsApp Business Account ID') }), _jsx(Input, { value: phoneNumberId, onChange: (event) => setPhoneNumberId(event.target.value), placeholder: t('marketing_automation.channels.whatsapp.phone', 'Phone number ID') }), _jsx(Input, { value: accessToken, onChange: (event) => setAccessToken(event.target.value), placeholder: t('marketing_automation.channels.whatsapp.token', 'System user access token') }), _jsx(Input, { value: appSecret, onChange: (event) => setAppSecret(event.target.value), placeholder: t('marketing_automation.channels.whatsapp.secret', 'App secret') }), data?.tokenMask ? _jsxs("p", { className: "text-sm", children: [t('marketing_automation.channels.whatsapp.saved', 'Saved token'), ": ", data.tokenMask] }) : null, _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx(Button, { onClick: () => void runMutation(() => apiCallOrThrow('/api/marketing_automation/channels/whatsapp/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ wabaId, phoneNumberId, accessToken, appSecret }) })), children: t('marketing_automation.channels.whatsapp.save', 'Save WhatsApp connection') }), _jsx(Button, { variant: "outline", onClick: () => void runMutation(() => apiCallOrThrow('/api/marketing_automation/channels/whatsapp/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) })), children: t('marketing_automation.channels.whatsapp.verify', 'Verify Meta connection') }), _jsx(Button, { variant: "outline", onClick: () => void runMutation(() => apiCallOrThrow('/api/marketing_automation/channels/whatsapp/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) })).then(() => apiCall('/api/marketing_automation/channels/whatsapp').then((result) => {
                            if (result.ok)
                                setData(result.result ?? null);
                        })), children: t('marketing_automation.channels.whatsapp.sync', 'Sync HSM templates') })] }), (data?.templates ?? []).length === 0 ? _jsx(EmptyState, { title: t('marketing_automation.channels.whatsapp.empty', 'No HSM templates synced yet') }) : (data?.templates ?? []).map((row) => (_jsxs("div", { className: "flex flex-wrap items-center justify-between gap-2 text-sm", children: [_jsx("span", { children: row.name }), _jsx(Badge, { className: "max-w-full whitespace-normal", children: t(`marketing_automation.channels.whatsapp.status.${row.status}`, row.status === 'approved' ? 'Approved' : row.status === 'rejected' ? 'Rejected' : 'Pending') })] }, row.id)))] }));
}
function WebPushPanel({ t, runMutation }) {
    const [mailto, setMailto] = React.useState('mailto:push@example.com');
    const [data, setData] = React.useState(null);
    React.useEffect(() => {
        void apiCall('/api/marketing_automation/channels/web-push').then((result) => {
            if (result.ok)
                setData(result.result ?? null);
        });
    }, []);
    return (_jsxs("div", { className: "space-y-3 rounded-lg border p-4", children: [_jsx(Input, { value: mailto, onChange: (event) => setMailto(event.target.value) }), data?.publicKey ? _jsxs("p", { className: "break-all text-sm", children: [t('marketing_automation.channels.webPush.public', 'VAPID public key'), ": ", data.publicKey] }) : null, data?.privateKeyMask ? _jsxs("p", { className: "text-sm", children: [t('marketing_automation.channels.webPush.private', 'VAPID private key'), ": ", data.privateKeyMask] }) : null, _jsx(Button, { onClick: () => void runMutation(() => apiCallOrThrow('/api/marketing_automation/channels/web-push/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mailto, serviceWorker: true }) })), children: t('marketing_automation.channels.webPush.generate', 'Generate VAPID key pair') })] }));
}
function ProviderCard({ provider, t, onConfigure, onDisconnect, }) {
    const connected = provider.status === 'connected';
    return (_jsxs("div", { className: "min-w-0 rounded-lg border border-border p-4", children: [_jsxs("div", { className: "mb-2 flex items-center justify-between gap-2", children: [_jsx("div", { className: "font-medium", children: providerLabel(t, provider.providerKey) }), provider.isDefault ? _jsx(Badge, { children: t('marketing_automation.v10.defaultBadge', 'Default') }) : null] }), _jsxs("div", { className: "mb-2 flex flex-wrap gap-2", children: [_jsx(StatusBadge, { variant: connected ? 'success' : 'warning', children: statusLabel(t, provider.status) }), _jsx(Badge, { children: provider.adapterSource === 'om_core' ? t('marketing_automation.v10.adapter.om', 'Installed in the app') : t('marketing_automation.v10.adapter.ma', 'Marketing Automation adapter') })] }), provider.keyMask ? _jsxs("p", { className: "text-sm", children: [t('marketing_automation.v10.key', 'Key'), ": ", provider.keyMask] }) : null, provider.lastHealthAt ? _jsx("p", { className: "text-xs text-muted-foreground", children: formatDateTime(provider.lastHealthAt) }) : null, _jsxs("div", { className: "mt-3 flex flex-wrap gap-2", children: [connected ? (_jsx(Button, { variant: "outline", onClick: onDisconnect, children: t('marketing_automation.v10.disconnect', 'Disconnect') })) : (_jsx(Button, { onClick: onConfigure, children: t('marketing_automation.v10.connectOneClick', 'Connect in 1 click') })), connected ? _jsx(Button, { variant: "outline", onClick: onConfigure, children: t('marketing_automation.v10.configure', 'Configure') }) : null] })] }));
}
