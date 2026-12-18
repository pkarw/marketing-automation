'use client';
import * as React from "react";
import Link from "next/link";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { StepIndicator } from "@open-mercato/ui/primitives/step-indicator";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { AUDIENCE_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
type ListRow = {
    id: string;
    name: string;
    description: string | null;
    memberCount: number;
    source: string;
};
export default function ListsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('lists');
    const [rows, setRows] = React.useState<ListRow[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [failed, setFailed] = React.useState(false);
    const [name, setName] = React.useState('');
    const [step, setStep] = React.useState(0);
    const [csv, setCsv] = React.useState('');
    const [listId, setListId] = React.useState('');
    const [consentMode, setConsentMode] = React.useState<'pending' | 'subscribed'>('pending');
    const [consentSource, setConsentSource] = React.useState('');
    const [preview, setPreview] = React.useState<string>('');
    const load = React.useCallback(async () => {
        setLoading(true);
        setFailed(false);
        const result = await apiCall<{
            items: ListRow[];
        }>('/api/marketing_automation/lists');
        if (result.ok && result.result)
            setRows(result.result.items);
        else
            setFailed(true);
        setLoading(false);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const create = async () => {
        const result = await runMutation(() => apiCallOrThrow<{
            id: string;
        }>('/api/marketing_automation/lists', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name }),
        }));
        setName('');
        if (result.result?.id)
            setListId(result.result.id);
        await load();
    };
    const runImport = async (dryRun: boolean) => {
        if (!listId)
            return;
        const result = await runMutation(() => apiCall<Record<string, unknown>>(`/api/marketing_automation/lists/${listId}/import`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ csv, consentMode, consentSource, dryRun }),
        }));
        setPreview(JSON.stringify(result.result ?? result, null, 2));
        if (!dryRun && result.ok)
            await load();
    };
    const steps = [
        { id: 'file', label: t('marketing_automation.lists.step.file', 'File'), status: step === 0 ? 'current' as const : 'complete' as const },
        { id: 'map', label: t('marketing_automation.lists.step.map', 'Mapping'), status: step < 1 ? 'pending' as const : step === 1 ? 'current' as const : 'complete' as const },
        { id: 'consent', label: t('marketing_automation.lists.step.consent', 'Consent'), status: step < 2 ? 'pending' as const : step === 2 ? 'current' as const : 'complete' as const },
        { id: 'run', label: t('marketing_automation.lists.step.run', 'Import'), status: step === 3 ? 'current' as const : 'pending' as const },
    ];
    return (<Page>
      <PageBody>
        <MarketingSubNav items={AUDIENCE_TABS}/>
        <div className="mb-4 flex items-end gap-2">
          <div className="space-y-1">
            <Label htmlFor="list-name">{t('marketing_automation.lists.name', 'List name')}</Label>
            <Input id="list-name" value={name} onChange={(event) => setName(event.target.value)}/>
          </div>
          <Button onClick={() => { void create(); }} disabled={!name.trim()}>{t('marketing_automation.lists.create', 'New list')}</Button>
        </div>
        {loading ? <Spinner /> : null}
        {failed ? <Alert status="error"><AlertDescription>{t('marketing_automation.lists.loadFailed', 'Could not load lists.')}</AlertDescription></Alert> : null}
        {!loading && rows.length === 0 ? <EmptyState title={t('marketing_automation.lists.empty', 'No static lists yet.')}/> : null}
        <ul className="mb-8 space-y-2">
          {rows.map((row) => (<li key={row.id}>
              <Link className="text-sm underline" href={`/backend/marketing/lists/${row.id}`}>{row.name}</Link>
              <span className="ml-2 text-sm text-muted-foreground">{row.memberCount}</span>
            </li>))}
        </ul>
        <StepIndicator steps={steps}/>
        <Alert status="warning"><AlertDescription>{t('marketing_automation.lists.unsubscribedGuard', 'Import never changes Unsubscribed to Subscribed.')}</AlertDescription></Alert>
        {step === 0 ? (<Textarea value={csv} onChange={(event) => setCsv(event.target.value)} placeholder="email,first_name"/>) : null}
        {step === 2 ? (<div className="space-y-2">
            <Button type="button" variant={consentMode === 'pending' ? 'default' : 'outline'} onClick={() => setConsentMode('pending')}>{t('marketing_automation.lists.consent.pending', 'No recorded decision')}</Button>
            <Button type="button" variant={consentMode === 'subscribed' ? 'default' : 'outline'} onClick={() => setConsentMode('subscribed')}>{t('marketing_automation.lists.consent.subscribed', 'Subscribed — I have documented consent')}</Button>
            {consentMode === 'subscribed' ? (<Input value={consentSource} onChange={(event) => setConsentSource(event.target.value)} placeholder={t('marketing_automation.lists.consent.source', 'Consent source')}/>) : null}
            <Label htmlFor="import-list">{t('marketing_automation.lists.target', 'Target list')}</Label>
            <Input id="import-list" value={listId} onChange={(event) => setListId(event.target.value)}/>
          </div>) : null}
        <div className="mt-3 flex gap-2">
          {step > 0 ? <Button variant="outline" onClick={() => setStep(step - 1)}>{t('marketing_automation.lists.back', 'Back')}</Button> : null}
          {step < 3 ? <Button onClick={() => setStep(step + 1)}>{t('marketing_automation.lists.next', 'Next')}</Button> : null}
          {step === 3 ? <Button variant="outline" onClick={() => { void runImport(true); }}>{t('marketing_automation.lists.preview', 'Preview')}</Button> : null}
          {step === 3 ? <Button onClick={() => { void runImport(false); }}>{t('marketing_automation.lists.commit', 'Import')}</Button> : null}
        </div>
        {preview ? <pre className="mt-3 overflow-auto text-xs">{preview}</pre> : null}
      </PageBody>
    </Page>);
}
