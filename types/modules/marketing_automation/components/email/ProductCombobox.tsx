'use client';
import * as React from "react";
import { Input } from "@open-mercato/ui/primitives/input";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { catalogProductFromRow, type CatalogProductHit } from "../../lib/catalog/product-hit.js";
/**
 * Searchable catalog picker.
 *
 * `GET /api/catalog/products?search=&pageSize=8` returns `{ items: [{ id, title, sku, default_media_url, pricing }] }`.
 */
export function ProductCombobox({ onPick }: {
    onPick: (product: CatalogProductHit) => void;
}) {
    const t = useT();
    const [query, setQuery] = React.useState('');
    const [hits, setHits] = React.useState<CatalogProductHit[]>([]);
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
                const payload = await response.json() as {
                    items?: Array<Record<string, unknown>>;
                };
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
    return (<div>
      <Input value={query} role="combobox" aria-expanded={hits.length > 0} aria-label={t('marketing_automation.studio.productSearch', 'Search the catalog')} placeholder={t('marketing_automation.studio.productSearch', 'Search the catalog')} onChange={(event) => setQuery(event.target.value)}/>
      {hits.length > 0 ? (<ul className="mt-1 max-h-48 overflow-auto rounded-md border border-border bg-card">
          {hits.map((hit) => (<li key={hit.id}>
              <button type="button" className="flex w-full items-center gap-2 px-2 py-1.5 text-left text-sm hover:bg-muted" onClick={() => onPick(hit)}>
                {hit.imageUrl ? <img src={hit.imageUrl} alt="" className="h-8 w-8 rounded-sm object-cover"/> : <span className="h-8 w-8 rounded-sm bg-muted"/>}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-foreground">{hit.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{hit.priceText || hit.sku}</span>
                </span>
              </button>
            </li>))}
        </ul>) : null}
      {empty ? <p className="mt-1 text-xs text-muted-foreground">{t('marketing_automation.studio.productNone', 'No products match that search.')}</p> : null}
      {failed ? <p className="mt-1 text-xs text-muted-foreground">{t('marketing_automation.studio.productManual', 'No product catalog is connected. Fill the card in by hand.')}</p> : null}
    </div>);
}
