'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { LoadingMessage } from "@open-mercato/ui/backend/detail/LoadingMessage";
import { EmptyState } from "@open-mercato/ui/backend/EmptyState";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { MarketingSubNav } from "../../../components/MarketingNav.js";
type ContentBlockItem = {
    id: string;
    key: string;
    name: string;
    html: string;
    updatedAt: string;
};
export default function MarketingContentBlocksPage() {
    const [items, setItems] = React.useState<ContentBlockItem[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [key, setKey] = React.useState('');
    const [name, setName] = React.useState('');
    const [html, setHtml] = React.useState('');
    const load = React.useCallback(async () => {
        setLoading(true);
        const res = await apiCall<{
            items: ContentBlockItem[];
        }>('/api/marketing_automation/content-blocks');
        if (res.ok && res.result)
            setItems(res.result.items);
        setLoading(false);
    }, []);
    React.useEffect(() => {
        void load();
    }, [load]);
    async function handleCreate(e: React.FormEvent) {
        e.preventDefault();
        if (!key.trim() || !name.trim() || !html.trim())
            return;
        const res = await apiCall('/api/marketing_automation/content-blocks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ key: key.trim().toLowerCase(), name: name.trim(), html }),
        });
        if (!res.ok) {
            flash('Could not save content block', 'error');
            return;
        }
        flash('Content block saved — embed with {{block:' + key.trim().toLowerCase() + '}}', 'success');
        setKey('');
        setName('');
        setHtml('');
        void load();
    }
    async function handleDelete(id: string) {
        await apiCall(`/api/marketing_automation/content-blocks?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
        void load();
    }
    return (<Page>
      <PageBody>
        <div className="mb-4">
          <h1 className="text-2xl font-semibold tracking-tight">Reusable Content Blocks</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Author shared headers, footers, or promo banners and embed them in emails with{' '}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">{'{{block:key}}'}</code>.
          </p>
        </div>

        <MarketingSubNav />

        <form onSubmit={handleCreate} className="rounded-lg border border-border bg-card p-4 mb-6 space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <Input value={key} onChange={(e) => setKey(e.target.value)} placeholder="Block key (e.g. brand-footer)"/>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Display name"/>
          </div>
          <Textarea rows={3} value={html} onChange={(e) => setHtml(e.target.value)} placeholder="<p>Shared HTML snippet...</p>"/>
          <Button type="submit" disabled={!key.trim() || !name.trim() || !html.trim()}>Save block</Button>
        </form>

        {loading ? (<LoadingMessage label="Loading content blocks..."/>) : items.length === 0 ? (<EmptyState title="No content blocks yet" description="Save a reusable HTML block above to share across email steps."/>) : (<div className="grid gap-3 md:grid-cols-2">
            {items.map((item) => (<div key={item.id} className="rounded-lg border border-border bg-card p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium">{item.name}</div>
                    <div className="text-xs font-mono text-muted-foreground">{`{{block:${item.key}}}`}</div>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(item.id)}>Delete</Button>
                </div>
                <pre className="rounded bg-muted/40 p-2 text-xs overflow-x-auto">{item.html}</pre>
              </div>))}
          </div>)}
      </PageBody>
    </Page>);
}
