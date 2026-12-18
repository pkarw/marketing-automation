'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Input } from "@open-mercato/ui/primitives/input";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { catalogProductFromRow } from "../../lib/catalog/product-hit.js";
/**
 * Searchable catalog picker.
 *
 * `GET /api/catalog/products?search=&pageSize=8` returns `{ items: [{ id, title, sku, default_media_url, pricing }] }`.
 */
export function ProductCombobox({ onPick }) {
    const t = useT();
    const [query, setQuery] = React.useState('');
    const [hits, setHits] = React.useState([]);
    const [empty, setEmpty] = React.useState(false);
    const [failed, setFailed] = React.useState(false);
    React.useEffect(() => {
        const handle = window.setTimeout(() => {
            const search = query.trim();
            if (search.length < 2) {
                setHits([]);
                setEmpty(false);
                return;
            }
            void fetch(`/api/catalog/products?search=${encodeURIComponent(search)}&pageSize=8`)
                .then(async (response) => {
                if (!response.ok) {
                    setFailed(true);
                    setHits([]);
                    return;
                }
                setFailed(false);
                const payload = await response.json();
                const next = (payload.items ?? []).flatMap((row) => {
                    const hit = catalogProductFromRow(row);
                    return hit ? [hit] : [];
                });
                setHits(next);
                setEmpty(next.length === 0);
            })
                .catch(() => {
                setFailed(true);
                setHits([]);
            });
        }, 300);
        return () => window.clearTimeout(handle);
    }, [query]);
    return (_jsxs("div", { children: [_jsx(Input, { value: query, role: "combobox", "aria-expanded": hits.length > 0, "aria-label": t('marketing_automation.studio.productSearch', 'Search the catalog'), placeholder: t('marketing_automation.studio.productSearch', 'Search the catalog'), onChange: (event) => setQuery(event.target.value) }), hits.length > 0 ? (_jsx("ul", { className: "mt-1 max-h-48 overflow-auto rounded-md border border-border bg-card", children: hits.map((hit) => (_jsx("li", { children: _jsxs("button", { type: "button", className: "flex w-full items-center gap-2 px-2 py-1.5 text-left text-sm hover:bg-muted", onClick: () => onPick(hit), children: [hit.imageUrl ? _jsx("img", { src: hit.imageUrl, alt: "", className: "h-8 w-8 rounded-sm object-cover" }) : _jsx("span", { className: "h-8 w-8 rounded-sm bg-muted" }), _jsxs("span", { className: "min-w-0 flex-1", children: [_jsx("span", { className: "block truncate text-foreground", children: hit.title }), _jsx("span", { className: "block truncate text-xs text-muted-foreground", children: hit.priceText || hit.sku })] })] }) }, hit.id))) })) : null, empty ? _jsx("p", { className: "mt-1 text-xs text-muted-foreground", children: t('marketing_automation.studio.productNone', 'No products match that search.') }) : null, failed ? _jsx("p", { className: "mt-1 text-xs text-muted-foreground", children: t('marketing_automation.studio.productManual', 'No product catalog is connected. Fill the card in by hand.') }) : null] }));
}
