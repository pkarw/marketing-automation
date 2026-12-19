"use client";
import * as React from "react";
import Link from "next/link";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { ACQUISITION_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { BrandSwitcher } from "../../../components/BrandSwitcher.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
type Row = {
    id: string;
    title: string;
    slug: string;
    status: string;
    presentation: string;
};
export default function QuizzesPage() {
    const t = useT();
    const runMutation = useMarketingMutation('quizzes');
    const [rows, setRows] = React.useState<Row[]>([]);
    const [formsAvailable, setFormsAvailable] = React.useState(true);
    const [loading, setLoading] = React.useState(true);
    const [title, setTitle] = React.useState('');
    const [slug, setSlug] = React.useState('');
    const [presentation, setPresentation] = React.useState('popup');
    const load = React.useCallback(async () => {
        setLoading(true);
        const result = await apiCall<{
            items: Row[];
            formsAvailable: boolean;
        }>('/api/marketing_automation/quizzes');
        if (result.ok && result.result) {
            setRows(result.result.items);
            setFormsAvailable(result.result.formsAvailable);
        }
        setLoading(false);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const create = async () => {
        if (!title.trim() || !slug.trim())
            return;
        await runMutation(() => apiCall('/api/marketing_automation/quizzes', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ title, slug, presentation }),
        }));
        setTitle('');
        setSlug('');
        await load();
    };
    return (<Page>
      <PageBody>
        <BrandSwitcher onChange={() => { void load(); }}/>
        <MarketingSubNav items={ACQUISITION_TABS}/>
        {!formsAvailable ? (<EmptyState title={t('marketing_automation.v08.quiz.formsMissing', 'The forms module is required for interactive quizzes.')}/>) : null}
        <div className="mb-4 flex flex-wrap items-end gap-2">
          <div>
            <Label>{t('marketing_automation.v08.quiz.title', 'Quiz title')}</Label>
            <Input value={title} onChange={(event) => setTitle(event.target.value)}/>
          </div>
          <div>
            <Label>{t('marketing_automation.v08.quiz.slug', 'Public slug')}</Label>
            <Input value={slug} onChange={(event) => setSlug(event.target.value)}/>
          </div>
          <div>
            <Label>{t('marketing_automation.v08.quiz.presentation', 'Presentation')}</Label>
            <Select value={presentation} onValueChange={setPresentation}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="popup">{t('marketing_automation.v08.quiz.mode.popup', 'Popup')}</SelectItem>
                <SelectItem value="slide_in">{t('marketing_automation.v08.quiz.mode.slideIn', 'Slide-in')}</SelectItem>
                <SelectItem value="inline">{t('marketing_automation.v08.quiz.mode.inline', 'Inline')}</SelectItem>
                <SelectItem value="lp">{t('marketing_automation.v08.quiz.mode.lp', 'Hosted page')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button onClick={() => { void create(); }}>{t('marketing_automation.v08.quiz.create', 'New quiz')}</Button>
        </div>
        {loading ? <Spinner /> : rows.length === 0 ? (<EmptyState title={t('marketing_automation.v08.quiz.empty', 'No quizzes yet. Start from a product finder or a blank quiz.')}/>) : (<ul className="space-y-2">
            {rows.map((row) => (<li key={row.id} className="flex items-center justify-between rounded-md border px-3 py-2">
                <Link href={`/backend/marketing/quizzes/${row.id}`}>{row.title}</Link>
                <StatusBadge variant="neutral">{row.status}</StatusBadge>
              </li>))}
          </ul>)}
      </PageBody>
    </Page>);
}
