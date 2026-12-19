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
const LIST_LIMIT = 100;
/**
 * What customers are waiting to get cheaper.
 *
 * Demand that has declared itself: each row is a product somebody asked to be told about. Ordered by how many
 * people are waiting, which is the only ordering that answers "what should we discount next".
 */
export default function PriceWatchDemandPage() {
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
            const result = await apiCall('/api/marketing_automation/watches?limit=100');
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
            accessorKey: 'sku',
            header: t('marketing_automation.demand.columns.sku', 'Product'),
            cell: ({ row }) => _jsx("span", { className: "font-mono text-xs", children: row.original.sku }),
        },
        {
            accessorKey: 'watchKind',
            header: t('marketing_automation.watches.kind', 'Alert type'),
            cell: ({ row }) => row.original.watchKind === 'back_in_stock'
                ? t('marketing_automation.watches.backInStock', 'Back in stock')
                : t('marketing_automation.watches.priceDrop', 'Price drop'),
        },
        {
            accessorKey: 'watchers',
            header: t('marketing_automation.demand.columns.watchers', 'Waiting'),
            cell: ({ row }) => _jsx("span", { className: "tabular-nums font-medium", children: row.original.watchers }),
        },
        {
            accessorKey: 'notified',
            header: t('marketing_automation.demand.columns.notified', 'Already told'),
            cell: ({ row }) => _jsx("span", { className: "tabular-nums", children: row.original.notified }),
        },
    ], [t]);
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: ACQUISITION_TABS }), loadFailed ? (_jsx("div", { className: "mb-3", children: _jsx(ErrorMessage, { label: t('marketing_automation.demand.loadFailed', 'Could not load the price watches.'), action: (_jsx(Button, { variant: "outline", size: "sm", onClick: () => { void load(); }, children: t('marketing_automation.demand.retry', 'Try again') })) }) })) : null, _jsx("div", { className: "mb-3 text-xs text-muted-foreground", children: t('marketing_automation.demand.hint', 'A customer watching a product is the clearest signal a shop gets. A drop of 5% or more starts the campaign triggered by "Watched product price dropped".') }), loadFailed ? null : (_jsx(DataTable, { title: t('marketing_automation.demand.title', 'Price watches'), titleHeadingLevel: 1, titleHelp: {
                        title: t('marketing_automation.demand.title', 'Price watches'),
                        body: t('marketing_automation.help.page.demand'),
                    }, columns: columns, data: rows, isLoading: loading, emptyState: (_jsx(ListEmptyState, { title: t('marketing_automation.demand.emptyTitle', 'Nobody is watching a product yet'), description: t('marketing_automation.demand.emptyBody', 'Watches are created through the API — a storefront or an app calls it when a customer asks to be told about a price.') })) })), truncated ? (_jsx("div", { className: "mt-2 text-xs text-muted-foreground", children: t('marketing_automation.list.truncated', 'This screen lists at most {count} — there are probably more. Narrow what you are looking for rather than scrolling.')
                        .replace('{count}', String(LIST_LIMIT)) })) : null] }) }));
}
