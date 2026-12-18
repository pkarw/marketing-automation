'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { ACQUISITION_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
type TemplateItem = {
    id: string;
    document: unknown;
};
type CampaignItem = {
    id: string;
    name: string;
};
type HookItem = {
    id: string;
    name: string;
    campaignId: string;
    url?: string | null;
};
/**
 * A three-step wizard over the inbound hooks that already exist.
 *
 * There is no hosted form in this version. The wizard creates a welcome campaign, a signed hook,
 * and shows the operator how a form provider should call it. The token in the URL is a secret.
 */
export default function SignupFormPage() {
    const t = useT();
    const runMutation = useMarketingMutation('signup-form');
    const [campaigns, setCampaigns] = React.useState<CampaignItem[]>([]);
    const [campaignId, setCampaignId] = React.useState('');
    const [hookName, setHookName] = React.useState('Signup form — landing page');
    const [hookUrl, setHookUrl] = React.useState<string | null>(null);
    const [hooks, setHooks] = React.useState<HookItem[]>([]);
    const load = React.useCallback(async () => {
        const [campaignResponse, hookResponse] = await Promise.all([
            apiCall<{
                items: CampaignItem[];
            }>('/api/marketing_automation/campaigns?pageSize=50'),
            apiCall<{
                items: HookItem[];
            }>('/api/marketing_automation/inbound-hooks'),
        ]);
        if (campaignResponse.ok && campaignResponse.result)
            setCampaigns(campaignResponse.result.items ?? []);
        if (hookResponse.ok && hookResponse.result)
            setHooks(hookResponse.result.items ?? []);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const useWelcome = async () => {
        try {
            const templates = await apiCall<{
                items: TemplateItem[];
            }>('/api/marketing_automation/templates');
            const welcome = templates.result?.items.find((item) => item.id === 'welcome');
            if (!welcome)
                return;
            const created = await runMutation(() => apiCallOrThrow<{
                id: string;
            }>('/api/marketing_automation/campaigns/import', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(welcome.document),
            }));
            const id = created.result?.id;
            if (id)
                setCampaignId(id);
            await load();
        }
        catch {
            flash(t('marketing_automation.signup.templateFailed', 'Could not create the welcome campaign.'), 'error');
        }
    };
    const createHook = async () => {
        if (!campaignId || !hookName.trim())
            return;
        try {
            const created = await runMutation(() => apiCallOrThrow<{
                url?: string;
                id: string;
            }>('/api/marketing_automation/inbound-hooks', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ campaignId, name: hookName.trim() }),
            }));
            setHookUrl(created.result?.url ?? null);
            await load();
        }
        catch {
            flash(t('marketing_automation.signup.hookFailed', 'Could not create the hook.'), 'error');
        }
    };
    const example = hookUrl
        ? `curl -X POST '${hookUrl}' -H 'content-type: application/json' -d '{"email":"anna@example.com","name":"Anna"}'`
        : '';
    return (<Page>
      <PageBody>
        <MarketingSubNav items={ACQUISITION_TABS}/>
        <div className="max-w-3xl space-y-6">
          <section className="space-y-2 rounded-md border border-border p-4">
            <div className="text-sm font-medium">{t('marketing_automation.signup.step1', '1. Choose or create a welcome campaign')}</div>
            <Button type="button" variant="outline" onClick={() => void useWelcome()}>
              {t('marketing_automation.signup.useWelcome', 'Use the Welcome template')}
            </Button>
            <select className="block w-full rounded-md border border-border bg-background px-2 py-1 text-sm" value={campaignId} onChange={(event) => setCampaignId(event.target.value)}>
              <option value="">{t('marketing_automation.signup.pickCampaign', 'Choose an existing campaign')}</option>
              {campaigns.map((campaign) => <option key={campaign.id} value={campaign.id}>{campaign.name}</option>)}
            </select>
          </section>
          <section className="space-y-2 rounded-md border border-border p-4">
            <div className="text-sm font-medium">{t('marketing_automation.signup.step2', '2. Create a hook for the form')}</div>
            <Input value={hookName} onChange={(event) => setHookName(event.target.value)}/>
            <Button type="button" disabled={!campaignId} onClick={() => void createHook()}>
              {t('marketing_automation.signup.createHook', 'Create hook')}
            </Button>
            {hookUrl ? (<div className="space-y-1">
                <div className="break-all rounded-md bg-muted p-2 font-mono text-xs">{hookUrl}</div>
                <Button type="button" variant="outline" onClick={() => void navigator.clipboard.writeText(hookUrl)}>
                  {t('marketing_automation.signup.copy', 'Copy URL')}
                </Button>
              </div>) : null}
          </section>
          <section className="space-y-2 rounded-md border border-border p-4">
            <div className="text-sm font-medium">{t('marketing_automation.signup.step3', '3. Connect the form')}</div>
            <p className="text-sm text-muted-foreground">
              {t('marketing_automation.signup.instructions', 'Point Typeform, Tally, Zapier or your site backend at the hook. Send email and name. The token in the URL is a secret: a public page should post through your backend, not from browser JavaScript.')}
            </p>
            {example ? <pre className="overflow-auto rounded-md bg-muted p-2 text-xs">{example}</pre> : null}
            <a className="text-sm underline" href="/backend/marketing/inbound-requests">
              {t('marketing_automation.signup.logs', 'View request logs')}
            </a>
          </section>
          {hooks.length > 0 ? (<ul className="space-y-1 text-sm">
              {hooks.map((hook) => (<li key={hook.id} className="text-muted-foreground">{hook.name}</li>))}
            </ul>) : null}
        </div>
      </PageBody>
    </Page>);
}
