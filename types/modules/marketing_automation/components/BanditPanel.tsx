'use client';
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@open-mercato/ui/primitives/accordion";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { formatDateTime } from "@open-mercato/shared/lib/time";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "./useMarketingMutation.js";
type BanditState = {
    stepId: string;
    goal: string;
    explorationFloor: number;
    coldStart: boolean;
    lockedWinner: string | null;
    weights: Record<string, number>;
    lastRecalculatedAt: string | null;
};
type BanditLog = {
    stepId: string;
    previousWeights: Record<string, number>;
    nextWeights: Record<string, number>;
    createdAt: string;
};
type Payload = {
    states: BanditState[];
    logs: BanditLog[];
};
function formatWeights(weights: Record<string, number>): string {
    return Object.entries(weights).map(([key, value]) => `${key.toUpperCase()} ${(value * 100).toFixed(1)}%`).join(' · ');
}
export function BanditPanel({ campaignId }: {
    campaignId: string;
}) {
    const t = useT();
    const runMutation = useMarketingMutation('bandit-lock', campaignId);
    const [data, setData] = React.useState<Payload | null>(null);
    const [lockOpen, setLockOpen] = React.useState(false);
    const [lockStepId, setLockStepId] = React.useState('');
    const [winner, setWinner] = React.useState('');
    const load = React.useCallback(async () => {
        if (!campaignId)
            return;
        const result = await apiCall<Payload>(`/api/marketing_automation/bandit/${campaignId}`);
        if (result.ok && result.result)
            setData(result.result);
    }, [campaignId]);
    React.useEffect(() => { void load(); }, [load]);
    if (!campaignId)
        return null;
    if (!data)
        return <Spinner />;
    if (data.states.length === 0) {
        return <EmptyState title={t('marketing_automation.v09.bandit.empty', 'Intelligent Selection has not recorded weights for this campaign yet.')}/>;
    }
    const openLock = (state: BanditState) => {
        const keys = Object.keys(state.weights);
        setLockStepId(state.stepId);
        setWinner(state.lockedWinner ?? keys[0] ?? '');
        setLockOpen(true);
    };
    const confirmLock = async () => {
        if (!lockStepId || !winner)
            return;
        await runMutation(() => apiCallOrThrow(`/api/marketing_automation/bandit/${campaignId}/lock`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ stepId: lockStepId, winner }),
        }));
        setLockOpen(false);
        await load();
    };
    const lockState = data.states.find((state) => state.stepId === lockStepId) ?? data.states[0];
    return (<div className="space-y-3 rounded-md border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-medium">{t('marketing_automation.v09.bandit.title', 'Intelligent Selection')}</div>
          <p className="text-sm text-muted-foreground">{t('marketing_automation.v09.bandit.help', 'Thompson Sampling reallocates traffic toward the leading variant while every arm keeps the exploration floor.')}</p>
        </div>
        <StatusBadge variant="warning">
          {t('marketing_automation.v09.bandit.floor', 'Exploration floor {pct}%').replace('{pct}', String(Math.round((data.states[0]?.explorationFloor ?? 0.1) * 100)))}
        </StatusBadge>
      </div>
      {data.states.map((state) => (<div key={state.stepId} className="space-y-2 rounded-md border border-border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-muted-foreground">{state.stepId}</span>
            <div className="flex items-center gap-2">
              {state.coldStart ? <StatusBadge variant="neutral">{t('marketing_automation.v09.bandit.coldStart', 'Collecting baseline data')}</StatusBadge> : <StatusBadge variant="success">{t('marketing_automation.v09.bandit.active', 'Weights update on a schedule')}</StatusBadge>}
              {state.lockedWinner ? <StatusBadge variant="success">{t('marketing_automation.v09.bandit.locked', 'Winner locked')}: {state.lockedWinner.toUpperCase()}</StatusBadge> : null}
              <Button size="sm" disabled={Boolean(state.lockedWinner)} onClick={() => openLock(state)}>{t('marketing_automation.v09.bandit.lock', 'Lock winner')}</Button>
            </div>
          </div>
          {Object.entries(state.weights).map(([key, value]) => (<div key={key} className="space-y-1">
              <div className="flex justify-between text-sm">
                <span>{t('marketing_automation.canvas.variant.letter', 'Variant {letter}').replace('{letter}', key.toUpperCase())}</span>
                <span>{(value * 100).toFixed(1)}%</span>
              </div>
              <Progress value={value * 100}/>
            </div>))}
          {state.lastRecalculatedAt ? (<p className="text-xs text-muted-foreground">{t('marketing_automation.v09.bandit.lastRecalc', 'Last weight update')}: {formatDateTime(state.lastRecalculatedAt)}</p>) : null}
        </div>))}
      <Accordion type="single" collapsible>
        <AccordionItem value="history">
          <AccordionTrigger>{t('marketing_automation.v09.bandit.history', 'Weight history')}</AccordionTrigger>
          <AccordionContent>
            {data.logs.length === 0 ? (<p className="text-sm text-muted-foreground">{t('marketing_automation.v09.bandit.noHistory', 'No weight changes have been recorded yet.')}</p>) : (<ul className="space-y-2 text-sm">
                {data.logs.map((log) => (<li key={`${log.stepId}-${log.createdAt}`}>
                    {formatDateTime(log.createdAt)} · {log.stepId}: {formatWeights(log.previousWeights)} → {formatWeights(log.nextWeights)}
                  </li>))}
              </ul>)}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
      <Dialog open={lockOpen} onOpenChange={setLockOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('marketing_automation.v09.bandit.lock', 'Lock winner')}</DialogTitle>
            <DialogDescription>{t('marketing_automation.v09.bandit.lockConfirm', 'From now on every remaining send uses the variant you lock. This cannot be undone from this screen.')}</DialogDescription>
          </DialogHeader>
          <Select value={winner} onValueChange={setWinner}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.keys(lockState?.weights ?? {}).map((key) => (<SelectItem key={key} value={key}>{t('marketing_automation.canvas.variant.letter', 'Variant {letter}').replace('{letter}', key.toUpperCase())}</SelectItem>))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setLockOpen(false)}>{t('marketing_automation.action.cancel', 'Cancel')}</Button>
            <Button type="button" onClick={() => void confirmLock()}>{t('marketing_automation.v09.bandit.lock', 'Lock winner')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>);
}
