"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { ACQUISITION_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { ListEmptyState } from "@open-mercato/ui/backend/filters/ListEmptyState";
import { Button } from "@open-mercato/ui/primitives/button";
import { ErrorMessage } from "@open-mercato/ui/backend/detail";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useOrganizationScopeVersion } from "@open-mercato/shared/lib/frontend/useOrganizationScope";
import { formatDateTime } from "@open-mercato/shared/lib/time";
const LIST_LIMIT = 100;
/**
 * Who is bringing customers in.
 *
 * Ordered by conversions, which is the endpoint's own ordering and the only one that answers the question
 * people open this screen with — a list by issue date would be a list of who happened to get a code first.
 */
export default function ReferralsPage() {
    const t = useT();
    const scopeVersion = useOrganizationScopeVersion();
    const [rows, setRows] = React.useState([]);
    const [truncated, setTruncated] = React.useState(false);
    const [loading, setLoading] = React.useState(true);
    const [loadFailed, setLoadFailed] = React.useState(false);
    const load = React.useCallback(async () => {
        setLoading(true);
        setLoadFailed(false);
        try {
            const result = await apiCall('/api/marketing_automation/referrals?limit=100');
            /**
             * A non-ok response is not an empty list.
             *
             * `apiCall` resolves rather than throwing on 401/403/500, so the `catch` below only ever saw a
             * transport error — an expired session or a server fault fell through to an empty array and the page
             * rendered its "nothing here yet" state, which is the most reassuring possible lie.
             */
            if (!result.ok || !Array.isArray(result.result?.items)) {
                setRows([]);
                setTruncated(false);
                setLoadFailed(true);
                return;
            }
            setRows(result.result.items);
            setTruncated(result.result.items.length >= LIST_LIMIT);
        }
        catch {
            setTruncated(false);
            setLoadFailed(true);
        }
        finally {
            setLoading(false);
        }
    }, []);
    React.useEffect(() => { void load(); }, [load, scopeVersion]);
    const columns = React.useMemo(() => [
        {
            accessorKey: 'code',
            header: t('marketing_automation.referrals.columns.code', 'Code'),
            cell: ({ row }) => _jsx("span", { className: "font-mono text-xs", children: row.original.code }),
        },
        {
            id: 'customer',
            header: t('marketing_automation.referrals.columns.customer', 'Referrer'),
            /**
             * The person's name, not the words "Open profile" on every row.
             *
             * A column whose every cell reads the same cannot answer the question the screen is for — who brings
             * customers in — and the only way to find out used to be opening each row in turn. The generic label
             * stays as the fallback for a caller who may not read customer names, where it is the honest thing to
             * show.
             */
            cell: ({ row }) => (_jsx("a", { className: "underline", href: `/backend/marketing/customers/${row.original.customerId}`, children: row.original.customerName ?? t('marketing_automation.referrals.openProfile', 'Open profile') })),
        },
        {
            accessorKey: 'claimed',
            header: t('marketing_automation.referrals.columns.claimed', 'Used the code'),
            cell: ({ row }) => _jsx("span", { className: "tabular-nums", children: row.original.claimed }),
        },
        {
            accessorKey: 'converted',
            header: t('marketing_automation.referrals.columns.converted', 'Bought'),
            cell: ({ row }) => _jsx("span", { className: "tabular-nums font-medium", children: row.original.converted }),
        },
        {
            accessorKey: 'createdAt',
            header: t('marketing_automation.referrals.columns.createdAt', 'Issued'),
            cell: ({ row }) => formatDateTime(row.original.createdAt),
        },
    ], [t]);
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: ACQUISITION_TABS }), loadFailed ? (_jsx("div", { className: "mb-3", children: _jsx(ErrorMessage, { label: t('marketing_automation.referrals.loadFailed', 'Could not load the referral codes.'), action: (_jsx(Button, { variant: "outline", size: "sm", onClick: () => { void load(); }, children: t('marketing_automation.referrals.retry', 'Try again') })) }) })) : null, loadFailed ? null : (_jsx(DataTable, { title: t('marketing_automation.referrals.title', 'Referrals'), titleHeadingLevel: 1, titleHelp: {
                        title: t('marketing_automation.referrals.title', 'Referrals'),
                        body: t('marketing_automation.help.page.referrals'),
                    }, columns: columns, data: rows, isLoading: loading, emptyState: (_jsx(ListEmptyState, { title: t('marketing_automation.referrals.emptyTitle', 'No referral codes issued yet'), description: t('marketing_automation.referrals.emptyBody', 'Add the "Issue a referral code" step to a campaign. It writes {{referral.code}} into the message, and a code converts when somebody who used it places their first order.') })) })), truncated ? (_jsx("div", { className: "mt-2 text-xs text-muted-foreground", children: t('marketing_automation.list.truncated', 'This screen lists at most {count} — there are probably more. Narrow what you are looking for rather than scrolling.')
                        .replace('{count}', String(LIST_LIMIT)) })) : null] }) }));
}
