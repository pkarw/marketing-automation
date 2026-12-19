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
import { FileUploadArea } from "@open-mercato/ui/primitives/file-upload";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { AUDIENCE_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { planCsvImport } from "../../../lib/lists/import-plan.js";
type ListRow = {
    id: string;
    name: string;
    description: string | null;
    memberCount: number;
    source: string;
};
const TARGETS = ['email', 'firstName', 'lastName', 'company', 'phone', 'skip'] as const;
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
    const [mapping, setMapping] = React.useState<Record<string, string>>({});
    const [report, setReport] = React.useState<Record<string, unknown> | null>(null);
    const plan = csv ? planCsvImport(csv, mapping) : null;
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
            body: JSON.stringify({ csv, consentMode, consentSource, dryRun, mapping }),
        }));
        setReport(result.result ?? { error: 'Import failed' });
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
              <Button size="sm" variant="outline" className="ml-2" onClick={() => setListId(row.id)}>{t('marketing_automation.lists.importInto', 'Import into this list')}</Button>
            </li>))}
        </ul>
        <StepIndicator steps={steps}/>
        <Alert status="warning"><AlertDescription>{t('marketing_automation.lists.unsubscribedGuard', 'Import never changes Unsubscribed to Subscribed.')}</AlertDescription></Alert>
        {step === 0 ? (<div className="mt-3 space-y-3">
            <FileUploadArea accept=".csv,text/csv" multiple={false} maxSizeBytes={10 * 1024 * 1024} heading={t('marketing_automation.lists.drop', 'Drop a CSV file')} description={t('marketing_automation.lists.csvHint', 'CSV files (.csv), up to 10 MB.')} onFilesSelected={(files) => {
                const file = files[0];
                if (!file)
                    return;
                void file.text().then(setCsv);
            }}/>
            <Textarea value={csv} onChange={(event) => setCsv(event.target.value)} placeholder={t('marketing_automation.lists.paste', 'Or paste CSV')}/>
          </div>) : null}
        {step === 1 && plan ? (<div className="mt-3 space-y-2">
            {plan.headers.map((header) => (<div key={header} className="flex items-center gap-2">
                <span className="w-40 text-sm">{header}</span>
                <select className="h-9 rounded-md border px-2 text-sm" value={mapping[header] ?? ''} onChange={(event) => setMapping({ ...mapping, [header]: event.target.value })}>
                  <option value="">{t('marketing_automation.lists.autoMap', 'Auto')}</option>
                  {TARGETS.map((target) => <option key={target} value={target}>{target}</option>)}
                </select>
              </div>))}
            <p className="text-sm text-muted-foreground">{t('marketing_automation.lists.previewRows', 'First rows')}: {plan.rows.slice(0, 5).map((row) => row.email || row.error).join(', ')}</p>
            {plan.errors > 0 ? <Alert status="error"><AlertDescription>{t('marketing_automation.lists.invalidRows', 'Some rows have an invalid email.')} {plan.errors}</AlertDescription></Alert> : null}
          </div>) : null}
        {step === 2 ? (<div className="mt-3 space-y-2">
            <Button type="button" variant={consentMode === 'pending' ? 'default' : 'outline'} onClick={() => setConsentMode('pending')}>{t('marketing_automation.lists.consent.pending', 'No recorded decision')}</Button>
            <Button type="button" variant={consentMode === 'subscribed' ? 'default' : 'outline'} onClick={() => setConsentMode('subscribed')}>{t('marketing_automation.lists.consent.subscribed', 'Subscribed — I have documented consent')}</Button>
            <Input value={consentSource} onChange={(event) => setConsentSource(event.target.value)} placeholder={t('marketing_automation.lists.consent.source', 'Consent source')}/>
            <Alert status="error"><AlertDescription>{t('marketing_automation.lists.unsubscribedHardBlock', 'Unsubscribed contacts are never overwritten.')}</AlertDescription></Alert>
          </div>) : null}
        {step === 3 ? (<div className="mt-3 space-y-2">
            <p className="text-sm">{t('marketing_automation.lists.summary', 'Ready to import')} · {plan?.rows.length ?? 0}</p>
            {report ? (<ul className="text-sm">
                <li>{t('marketing_automation.lists.imported', 'Imported')}: {String(report.imported ?? 0)}</li>
                <li>{t('marketing_automation.lists.updated', 'Updated')}: {String(report.updated ?? 0)}</li>
                <li>{t('marketing_automation.lists.skipped', 'Skipped')}: {String(report.skipped ?? 0)}</li>
              </ul>) : null}
          </div>) : null}
        <div className="mt-3 flex gap-2">
          {step > 0 ? <Button variant="outline" onClick={() => setStep(step - 1)}>{t('marketing_automation.lists.back', 'Back')}</Button> : null}
          {step < 3 ? <Button onClick={() => setStep(step + 1)} disabled={step === 0 && !csv.trim()}>{t('marketing_automation.lists.next', 'Next')}</Button> : null}
          {step === 3 ? <Button variant="outline" onClick={() => { void runImport(true); }}>{t('marketing_automation.lists.preview', 'Preview')}</Button> : null}
          {step === 3 ? <Button onClick={() => { void runImport(false); }} disabled={consentMode === 'subscribed' && !consentSource.trim()}>{t('marketing_automation.lists.commit', 'Import')}</Button> : null}
        </div>
      </PageBody>
    </Page>);
}
