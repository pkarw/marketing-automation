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
type SegmentItem = {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    expression: Record<string, unknown> | null;
    updatedAt: string;
};
export default function MarketingSegmentsPage() {
    const [items, setItems] = React.useState<SegmentItem[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [slug, setSlug] = React.useState('');
    const [name, setName] = React.useState('');
    const [field, setField] = React.useState('orders.count');
    const [operator, setOperator] = React.useState('gte');
    const [value, setValue] = React.useState('2');
    const load = React.useCallback(async () => {
        setLoading(true);
        const res = await apiCall<{
            items: SegmentItem[];
        }>('/api/marketing_automation/segments');
        if (res.ok && res.result)
            setItems(res.result.items);
        setLoading(false);
    }, []);
    React.useEffect(() => {
        void load();
    }, [load]);
    async function handleCreate(e: React.FormEvent) {
        e.preventDefault();
        if (!slug.trim() || !name.trim())
            return;
        const num = Number(value);
        const res = await apiCall('/api/marketing_automation/segments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                slug: slug.trim().toLowerCase(),
                name: name.trim(),
                expression: { field, operator, value: Number.isFinite(num) && value.trim() !== '' ? num : value },
            }),
        });
        if (!res.ok) {
            flash('Could not create segment', 'error');
            return;
        }
        flash('Segment created', 'success');
        setSlug('');
        setName('');
        void load();
    }
    async function handleDelete(id: string) {
        await apiCall(`/api/marketing_automation/segments?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
        void load();
    }
    return (<Page>
      <PageBody>
        <div className="mb-4">
          <h1 className="text-2xl font-semibold tracking-tight">Saved Segments</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Define reusable dynamic customer segments referenced across campaign audiences.
          </p>
        </div>

        <MarketingSubNav />

        <form onSubmit={handleCreate} className="rounded-lg border border-border bg-card p-4 mb-6 grid gap-3 md:grid-cols-6">
          <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="slug (e.g. vip-buyers)"/>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Segment name"/>
          <select className="rounded-md border border-border bg-background px-2.5 py-2 text-sm" value={field} onChange={(e) => setField(e.target.value)}>
            <option value="orders.count">orders.count</option>
            <option value="orders.totalGross">orders.totalGross</option>
            <option value="orders.daysSinceLast">orders.daysSinceLast</option>
            <option value="score.points">score.points</option>
            <option value="tags">tags</option>
          </select>
          <select className="rounded-md border border-border bg-background px-2.5 py-2 text-sm" value={operator} onChange={(e) => setOperator(e.target.value)}>
            <option value="gte">&gt;=</option>
            <option value="gt">&gt;</option>
            <option value="eq">=</option>
            <option value="contains">contains</option>
          </select>
          <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Value"/>
          <Button type="submit" disabled={!slug.trim() || !name.trim()}>Add segment</Button>
        </form>

        {loading ? (<LoadingMessage label="Loading segments..."/>) : items.length === 0 ? (<EmptyState title="No saved segments yet" description="Create a dynamic segment above to reuse audience criteria across campaigns."/>) : (<div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Rule</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (<tr key={item.id}>
                    <td className="px-4 py-3 font-mono text-xs">{item.slug}</td>
                    <td className="px-4 py-3 font-medium">{item.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{JSON.stringify(item.expression)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(item.id)}>Delete</Button>
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>)}
      </PageBody>
    </Page>);
}
