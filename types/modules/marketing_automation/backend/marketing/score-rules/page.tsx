'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { LoadingMessage } from "@open-mercato/ui/backend/detail/LoadingMessage";
import { EmptyState } from "@open-mercato/ui/backend/EmptyState";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { MarketingSubNav } from "../../../components/MarketingNav.js";
type ScoreRuleItem = {
    id: string;
    name: string;
    points: number;
    isEnabled: boolean;
    expression: Record<string, unknown> | null;
};
export default function MarketingScoreRulesPage() {
    const [items, setItems] = React.useState<ScoreRuleItem[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [name, setName] = React.useState('');
    const [points, setPoints] = React.useState('25');
    const [field, setField] = React.useState('orders.count');
    const [value, setValue] = React.useState('1');
    const load = React.useCallback(async () => {
        setLoading(true);
        const res = await apiCall<{
            items: ScoreRuleItem[];
        }>('/api/marketing_automation/score-rules');
        if (res.ok && res.result)
            setItems(res.result.items);
        setLoading(false);
    }, []);
    React.useEffect(() => {
        void load();
    }, [load]);
    async function handleCreate(e: React.FormEvent) {
        e.preventDefault();
        if (!name.trim())
            return;
        const num = Number(value);
        const res = await apiCall('/api/marketing_automation/score-rules', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: name.trim(),
                points: Number(points) || 10,
                isEnabled: true,
                expression: { field, operator: field === 'tags' ? 'contains' : 'gte', value: Number.isFinite(num) && field !== 'tags' ? num : value },
            }),
        });
        if (!res.ok) {
            flash('Could not create score rule', 'error');
            return;
        }
        flash('Score rule created', 'success');
        setName('');
        void load();
    }
    async function handleDelete(id: string) {
        await apiCall(`/api/marketing_automation/score-rules?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
        void load();
    }
    return (<Page>
      <PageBody>
        <div className="mb-4">
          <h1 className="text-2xl font-semibold tracking-tight">Lead Score Rules</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Award or deduct points automatically based on customer attributes and purchase behavior.
          </p>
        </div>

        <MarketingSubNav />

        <form onSubmit={handleCreate} className="rounded-lg border border-border bg-card p-4 mb-6 grid gap-3 md:grid-cols-5">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Rule name"/>
          <Input type="number" value={points} onChange={(e) => setPoints(e.target.value)} placeholder="Points"/>
          <select className="rounded-md border border-border bg-background px-2.5 py-2 text-sm" value={field} onChange={(e) => setField(e.target.value)}>
            <option value="orders.count">orders.count &gt;=</option>
            <option value="orders.totalGross">orders.totalGross &gt;=</option>
            <option value="tags">tags contains</option>
            <option value="survey.nps">survey.nps &gt;=</option>
          </select>
          <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Threshold / tag"/>
          <Button type="submit" disabled={!name.trim()}>Add rule</Button>
        </form>

        {loading ? (<LoadingMessage label="Loading score rules..."/>) : items.length === 0 ? (<EmptyState title="No score rules yet" description="Create a scoring rule above to derive customer loyalty tiers (Bronze / Silver / Gold)."/>) : (<div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Rule</th>
                  <th className="px-4 py-3">Points</th>
                  <th className="px-4 py-3">Condition</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (<tr key={item.id}>
                    <td className="px-4 py-3 font-medium">{item.name}</td>
                    <td className="px-4 py-3 tabular-nums font-semibold">
                      {item.points > 0 ? `+${item.points}` : item.points}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{JSON.stringify(item.expression)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={item.isEnabled ? 'default' : 'secondary'}>{item.isEnabled ? 'Enabled' : 'Disabled'}</Badge>
                    </td>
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
