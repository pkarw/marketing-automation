'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { LoadingMessage } from "@open-mercato/ui/backend/detail/LoadingMessage";
import { EmptyState } from "@open-mercato/ui/backend/EmptyState";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { MarketingSubNav } from "../../../components/MarketingNav.js";
type HookItem = {
    id: string;
    name: string;
    campaignId: string;
    campaignName: string;
    receivedCount: number;
    lastReceivedAt: string | null;
    lastOutcome: string | null;
    signedPath: string | null;
};
type CampaignOption = {
    id: string;
    name: string;
};
export default function MarketingInboundHooksPage() {
    const [hooks, setHooks] = React.useState<HookItem[]>([]);
    const [campaigns, setCampaigns] = React.useState<CampaignOption[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [name, setName] = React.useState('');
    const [campaignId, setCampaignId] = React.useState('');
    const load = React.useCallback(async () => {
        setLoading(true);
        const [hooksRes, campaignsRes] = await Promise.all([
            apiCall<{
                items: HookItem[];
            }>('/api/marketing_automation/inbound-hooks'),
            apiCall<{
                items: CampaignOption[];
            }>('/api/marketing_automation/campaigns'),
        ]);
        if (hooksRes.ok && hooksRes.result)
            setHooks(hooksRes.result.items);
        if (campaignsRes.ok && campaignsRes.result) {
            setCampaigns(campaignsRes.result.items);
            if (!campaignId && campaignsRes.result.items[0])
                setCampaignId(campaignsRes.result.items[0].id);
        }
        setLoading(false);
    }, [campaignId]);
    React.useEffect(() => {
        void load();
    }, [load]);
    async function handleCreate(e: React.FormEvent) {
        e.preventDefault();
        if (!name.trim() || !campaignId)
            return;
        const res = await apiCall('/api/marketing_automation/inbound-hooks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: name.trim(), campaignId }),
        });
        if (!res.ok) {
            flash('Could not create inbound hook', 'error');
            return;
        }
        flash('Signed inbound hook created', 'success');
        setName('');
        void load();
    }
    async function handleDelete(id: string) {
        await apiCall(`/api/marketing_automation/inbound-hooks?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
        void load();
    }
    return (<Page>
      <PageBody>
        <div className="mb-4">
          <h1 className="text-2xl font-semibold tracking-tight">Signed Inbound Webhooks</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Trigger marketing journeys from external apps using HMAC-signed webhook endpoints.
          </p>
        </div>

        <MarketingSubNav />

        <form onSubmit={handleCreate} className="rounded-lg border border-border bg-card p-4 mb-6 grid gap-3 md:grid-cols-3">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Hook name (e.g. Webinar signup)"/>
          <select className="rounded-md border border-border bg-background px-2.5 py-2 text-sm" value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
            <option value="">Select campaign...</option>
            {campaigns.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
          </select>
          <Button type="submit" disabled={!name.trim() || !campaignId}>Create inbound hook</Button>
        </form>

        {loading ? (<LoadingMessage label="Loading inbound hooks..."/>) : hooks.length === 0 ? (<EmptyState title="No inbound hooks yet" description="Create a signed inbound webhook above to start journeys from external events."/>) : (<div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Hook</th>
                  <th className="px-4 py-3">Campaign</th>
                  <th className="px-4 py-3">Received</th>
                  <th className="px-4 py-3">Signed Endpoint</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {hooks.map((h) => (<tr key={h.id}>
                    <td className="px-4 py-3 font-medium">{h.name}</td>
                    <td className="px-4 py-3">{h.campaignName}</td>
                    <td className="px-4 py-3 tabular-nums">{h.receivedCount}</td>
                    <td className="px-4 py-3 font-mono text-xs truncate max-w-xs">{h.signedPath ?? 'Configure tracking secret'}</td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(h.id)}>Revoke</Button>
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>)}
      </PageBody>
    </Page>);
}
