'use client';
import * as React from "react";
import Link from "next/link";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { ACQUISITION_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { BrandSwitcher, brandApiSuffix } from "../../../components/BrandSwitcher.js";
type Row = {
    id: string;
    title: string;
    slug: string;
    status: string;
    doubleOptInEnabled: boolean;
};
export default function FormsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('forms');
    const [rows, setRows] = React.useState<Row[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [title, setTitle] = React.useState('');
    const [slug, setSlug] = React.useState('');
    const load = React.useCallback(async () => {
        setLoading(true);
        const result = await apiCall<{
            items: Row[];
        }>(`/api/marketing_automation/forms${brandApiSuffix()}`);
        if (result.ok && result.result)
            setRows(result.result.items);
        setLoading(false);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    return (<Page>
      <PageBody>
        <BrandSwitcher onChange={() => { void load(); }}/>
        <MarketingSubNav items={ACQUISITION_TABS}/>
        <div className="mb-4 flex flex-wrap items-end gap-2">
          <div>
            <Label htmlFor="form-title">{t('marketing_automation.forms.field.title', 'Title')}</Label>
            <Input id="form-title" value={title} onChange={(event) => setTitle(event.target.value)}/>
          </div>
          <div>
            <Label htmlFor="form-slug">{t('marketing_automation.forms.field.slug', 'Slug')}</Label>
            <Input id="form-slug" value={slug} onChange={(event) => setSlug(event.target.value)}/>
          </div>
          <Button disabled={!title || !slug} onClick={() => {
            void runMutation(() => apiCallOrThrow('/api/marketing_automation/forms', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ title, slug }),
            }).then(() => { setTitle(''); setSlug(''); return load(); }));
        }}>{t('marketing_automation.forms.create', 'New form')}</Button>
        </div>
        {loading ? <Spinner /> : null}
        {!loading && rows.length === 0 ? <EmptyState title={t('marketing_automation.forms.empty', 'No forms yet.')}/> : null}
        <ul className="space-y-2 text-sm">
          {rows.map((row) => (<li key={row.id}>
              <Link className="underline" href={`/backend/marketing/forms/${row.id}`}>{row.title}</Link>
              <span className="ml-2 text-muted-foreground">{row.status} · /lp/{row.slug}</span>
            </li>))}
        </ul>
      </PageBody>
    </Page>);
}
