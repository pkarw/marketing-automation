'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { AUDIENCE_TABS, MarketingSubNav } from "../../../../components/MarketingSubNav.js";
export default function ListDetailPage({ params }) {
    const t = useT();
    const id = params.id;
    const [data, setData] = React.useState(null);
    const [failed, setFailed] = React.useState(false);
    React.useEffect(() => {
        void apiCall(`/api/marketing_automation/lists/${id}`).then((result) => {
            if (result.ok && result.result)
                setData(result.result);
            else
                setFailed(true);
        });
    }, [id]);
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: AUDIENCE_TABS }), failed ? _jsx(Alert, { status: "error", children: _jsx(AlertDescription, { children: t('marketing_automation.lists.loadFailed', 'Could not load lists.') }) }) : null, !data && !failed ? _jsx(Spinner, {}) : null, data ? (_jsxs("div", { className: "space-y-3", children: [_jsx("h1", { className: "text-lg font-semibold", children: data.name }), _jsx("p", { className: "text-sm text-muted-foreground", children: data.memberCount }), _jsx("ul", { className: "space-y-1 text-sm", children: data.members.map((member) => (_jsxs("li", { className: "flex items-center gap-2", children: [_jsx("span", { children: member.email }), _jsx(StatusBadge, { variant: member.consentStatus === 'unsubscribed' ? 'error' : member.consentStatus === 'subscribed' ? 'success' : 'neutral', children: member.consentStatus })] }, member.id))) })] })) : null] }) }));
}
