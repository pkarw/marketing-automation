'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { StepIndicator } from "@open-mercato/ui/primitives/step-indicator";
import { ComboboxInput } from "@open-mercato/ui/backend/inputs/ComboboxInput";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, OVERVIEW_TABS } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { IANA_TIME_ZONES } from "../../../lib/timezone-settings.js";
export default function ReadinessPage() {
    const t = useT();
    const runMutation = useMarketingMutation('health');
    const [report, setReport] = React.useState(null);
    const [wizard, setWizard] = React.useState(false);
    const [step, setStep] = React.useState(0);
    const [zone, setZone] = React.useState('Europe/Warsaw');
    const load = React.useCallback((fresh = false) => {
        void apiCall(`/api/marketing_automation/health${fresh ? '?fresh=1' : ''}`).then((result) => {
            if (result.ok && result.result) {
                setReport(result.result);
                if (result.result.score < 30)
                    setWizard(true);
            }
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    if (!report)
        return _jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: OVERVIEW_TABS }), _jsx(Skeleton, { className: "h-40 w-full" })] }) });
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: OVERVIEW_TABS }), _jsxs("div", { className: "mb-4 flex items-center justify-between gap-2", children: [_jsx("h1", { className: "text-lg font-semibold", children: t('marketing_automation.readiness.title', 'Production readiness') }), _jsxs("div", { className: "flex gap-2", children: [_jsx(Button, { variant: "outline", onClick: () => setWizard(true), children: t('marketing_automation.readiness.wizard', 'Start 3-minute wizard') }), _jsx(Button, { variant: "outline", onClick: () => load(true), children: t('marketing_automation.readiness.recheck', 'Check again') })] })] }), _jsxs("div", { className: "mb-4 rounded-lg border p-4", children: [_jsxs("div", { className: "mb-2 flex items-center gap-2", children: [_jsxs("div", { className: "text-3xl font-semibold", children: [report.score, "%"] }), _jsx(Badge, { children: report.score === 100 ? t('marketing_automation.readiness.ready', 'Ready') : t('marketing_automation.readiness.attention', 'Needs attention before scaling') })] }), _jsx(Progress, { value: report.score })] }), report.queueMode === 'local' ? (_jsx(Alert, { className: "mb-4", children: _jsx(AlertDescription, { children: t('marketing_automation.readiness.localQueue', 'Local queue mode is a warning, not an outage. Redis/BullMQ is recommended above 10k sends.') }) })) : null, _jsx("div", { className: "space-y-3", children: report.areas.map((area) => (_jsxs("div", { className: "flex items-center justify-between rounded-lg border p-3", children: [_jsxs("div", { children: [_jsx("div", { className: "font-medium", children: t(`marketing_automation.readiness.area.${area.id}`, area.id) }), _jsxs("div", { className: "text-sm text-muted-foreground", children: [area.score, "/", area.max, " \u00B7 ", area.status] })] }), area.fixAction && ['enable_strict_pke_defaults', 'reregister_schedules', 'test_queue_ping'].includes(area.fixAction) ? (_jsx(Button, { size: "sm", onClick: () => {
                                    void runMutation(() => apiCallOrThrow('/api/marketing_automation/health/fix', {
                                        method: 'POST',
                                        headers: { 'content-type': 'application/json' },
                                        body: JSON.stringify({ action: area.fixAction }),
                                    })).then(() => load(true));
                                }, children: t('marketing_automation.readiness.fix', 'Fix now') })) : area.fixAction === 'open_channel_wizard' ? (_jsx(Button, { size: "sm", variant: "outline", asChild: true, children: _jsx("a", { href: "/backend/marketing/channels", children: t('marketing_automation.readiness.openChannels', 'Open channel wizard') }) })) : area.fixAction === 'open_dns_checker' ? (_jsx(Button, { size: "sm", variant: "outline", asChild: true, children: _jsx("a", { href: "/backend/marketing/channels", children: t('marketing_automation.readiness.openDns', 'Open DNS checker') }) })) : null] }, area.id))) }), _jsx(Dialog, { open: wizard, onOpenChange: setWizard, children: _jsxs(DialogContent, { children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: t('marketing_automation.readiness.wizard', 'Start 3-minute wizard') }) }), _jsx(StepIndicator, { steps: [
                                    { id: 'channel', label: t('marketing_automation.readiness.step.channel', 'Channel and DNS'), status: step === 0 ? 'current' : step > 0 ? 'complete' : 'pending' },
                                    { id: 'zone', label: t('marketing_automation.readiness.step.zone', 'Timezone and quiet hours'), status: step === 1 ? 'current' : step > 1 ? 'complete' : 'pending' },
                                    { id: 'consent', label: t('marketing_automation.readiness.step.consent', 'PKE and GDPR'), status: step === 2 ? 'current' : step > 2 ? 'complete' : 'pending' },
                                    { id: 'test', label: t('marketing_automation.readiness.step.test', 'Test send and schedules'), status: step === 3 ? 'current' : 'pending' },
                                ], onStepClick: (id) => setStep(id === 'channel' ? 0 : id === 'zone' ? 1 : id === 'consent' ? 2 : 3) }), step === 1 ? (_jsx(ComboboxInput, { value: zone, onChange: setZone, suggestions: [...IANA_TIME_ZONES], placeholder: t('marketing_automation.timezone.pick', 'Choose a timezone') })) : null, _jsxs(DialogFooter, { children: [_jsx(Button, { variant: "outline", disabled: step === 0, onClick: () => setStep((value) => Math.max(0, value - 1)), children: t('marketing_automation.v10.back', 'Back') }), step < 3 ? _jsx(Button, { onClick: () => setStep((value) => value + 1), children: t('marketing_automation.v10.next', 'Next') }) : (_jsx(Button, { onClick: () => {
                                            void runMutation(() => apiCallOrThrow('/api/marketing_automation/health/fix', {
                                                method: 'POST',
                                                headers: { 'content-type': 'application/json' },
                                                body: JSON.stringify({ action: 'enable_strict_pke_defaults' }),
                                            })).then(() => apiCallOrThrow('/api/marketing_automation/health/fix', {
                                                method: 'POST',
                                                headers: { 'content-type': 'application/json' },
                                                body: JSON.stringify({ action: 'reregister_schedules' }),
                                            })).then(() => { setWizard(false); load(true); });
                                        }, children: t('marketing_automation.readiness.finish', 'Run test and activate schedules') }))] })] }) })] }) }));
}
