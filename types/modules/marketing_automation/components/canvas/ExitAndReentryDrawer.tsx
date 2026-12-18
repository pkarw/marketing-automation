'use client';
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { AudienceBuilder } from "../AudienceBuilder.js";
import { CustomerPicker } from "../CustomerPicker.js";
import { fieldsForExit, type AudienceField } from "../../lib/audience/field-catalog.js";
import type { AudienceOptions } from "../AudienceBuilder.js";
import type { GroupCondition } from "@open-mercato/core/modules/business_rules/lib/expression-evaluator";
type Reentry = {
    mode: 'once' | 'after_cooldown';
    reentryAfterDays?: number;
};
const CHIPS: Array<{
    key: string;
    field: string;
    value: number;
}> = [
    { key: 'ordered', field: 'since.orders.count', value: 1 },
    { key: 'spent', field: 'since.orders.totalGross', value: 200 },
    { key: 'days', field: 'since.days', value: 14 },
];
function chipExpression(field: string, value: number): GroupCondition {
    return { operator: 'AND', rules: [{ field, operator: '>=', value }] };
}
function hasDayZeroTrap(value: GroupCondition | null): boolean {
    const rules = value?.rules ?? [];
    return rules.some((rule) => {
        if (!rule || typeof rule !== 'object' || !('field' in rule))
            return false;
        const field = String((rule as {
            field?: string;
        }).field ?? '');
        const operator = String((rule as {
            operator?: string;
        }).operator ?? '');
        const amount = Number((rule as {
            value?: number;
        }).value);
        return field.startsWith('since.') && operator === '>=' && amount === 0;
    });
}
export function ExitAndReentryDrawer({ open, campaignId, isEnabled, exit, reentry, fields, options, onClose, onSave, }: {
    open: boolean;
    campaignId: string;
    isEnabled: boolean;
    exit: GroupCondition | null;
    reentry: Reentry;
    fields: AudienceField[];
    options: AudienceOptions;
    onClose: () => void;
    onSave: (next: {
        exit: GroupCondition | null;
        reentry: Reentry;
    }) => void;
}) {
    const t = useT();
    const [draftExit, setDraftExit] = React.useState<GroupCondition | null>(exit);
    const [draftReentry, setDraftReentry] = React.useState<Reentry>(reentry);
    const [days, setDays] = React.useState(String(reentry.reentryAfterDays ?? 30));
    const [confirming, setConfirming] = React.useState<number | null>(null);
    const [customerId, setCustomerId] = React.useState('');
    const ordered = fieldsForExit(fields);
    React.useEffect(() => {
        if (open) {
            setDraftExit(exit);
            setDraftReentry(reentry);
            setDays(String(reentry.reentryAfterDays ?? 30));
        }
    }, [open, exit, reentry]);
    if (!open)
        return null;
    const commit = async () => {
        const next = {
            exit: draftExit,
            reentry: draftReentry.mode === 'after_cooldown'
                ? { mode: 'after_cooldown' as const, reentryAfterDays: Math.max(Number.parseInt(days, 10) || 1, 1) }
                : { mode: 'once' as const },
        };
        const changed = JSON.stringify(exit ?? null) !== JSON.stringify(next.exit);
        if (isEnabled && changed) {
            const waiting = await apiCall<{
                total?: number;
            }>(`/api/marketing_automation/campaigns/${campaignId}/runs?status=waiting&pageSize=1`);
            const count = waiting.ok ? waiting.result?.total ?? 0 : 0;
            if (count > 0) {
                setConfirming(count);
                return;
            }
        }
        onSave(next);
    };
    return (<div className="fixed inset-0 z-50 flex justify-end bg-background/40">
      <aside className="flex h-full w-[480px] max-w-full flex-col overflow-auto bg-card p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="text-sm font-medium text-foreground">{t('marketing_automation.exit.title', 'Exit and re-entry')}</div>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>{t('marketing_automation.composer.done', 'Done')}</Button>
        </div>
        <div className="mb-2 text-sm text-foreground">{t('marketing_automation.exit.criteria', 'Exit criteria')}</div>
        <div className="mb-3 flex flex-wrap gap-1">
          {CHIPS.map((chip) => (<Button key={chip.key} type="button" size="sm" variant="outline" onClick={() => setDraftExit(chipExpression(chip.field, chip.value))}>
              {t(`marketing_automation.exit.chip.${chip.key}`, `${chip.field} >= ${chip.value}`)}
            </Button>))}
        </div>
        <AudienceBuilder value={draftExit} onChange={setDraftExit} fields={ordered} options={options}/>
        {hasDayZeroTrap(draftExit) ? (<p className="mt-2 rounded-md bg-status-warning-bg px-3 py-2 text-sm text-status-warning-text">
            {t('marketing_automation.exit.dayZero', 'A since.* rule of >= 0 matches on the day the journey starts, so people leave immediately.')}
          </p>) : null}
        <div className="mt-3">
          <CustomerPicker value={customerId} onChange={(id) => setCustomerId(id)}/>
          {customerId ? (<p className="mt-1 text-xs text-muted-foreground">{t('marketing_automation.exit.previewNote', 'Since-fields are measured from when this person entered. Day 0 is the entry day.')}</p>) : null}
        </div>
        <div className="mt-4 text-sm text-foreground">{t('marketing_automation.exit.reentry', 'Re-entry')}</div>
        <label className="mt-2 flex items-center gap-2 text-sm">
          <input type="radio" checked={draftReentry.mode === 'once'} onChange={() => setDraftReentry({ mode: 'once' })}/>
          {t('marketing_automation.exit.never', 'Never again')}
        </label>
        <label className="mt-2 flex items-center gap-2 text-sm">
          <input type="radio" checked={draftReentry.mode === 'after_cooldown'} onChange={() => setDraftReentry({ mode: 'after_cooldown', reentryAfterDays: Number(days) || 30 })}/>
          {t('marketing_automation.exit.afterDays', 'After N days')}
        </label>
        {draftReentry.mode === 'after_cooldown' ? (<div className="mt-2 flex gap-1">
            {[7, 30, 90].map((preset) => (<Button key={preset} type="button" size="sm" variant={Number(days) === preset ? 'default' : 'outline'} onClick={() => setDays(String(preset))}>{preset}</Button>))}
            <Input className="w-20" value={days} onChange={(event) => setDays(event.target.value)} aria-label={t('marketing_automation.exit.days', 'Days')}/>
          </div>) : null}
        <p className="mt-2 text-xs text-muted-foreground">{t('marketing_automation.exit.dedup', 'An event trigger still ignores a duplicate of the same event, even when re-entry is allowed later.')}</p>
        <Button type="button" className="mt-4" onClick={() => void commit()}>{t('marketing_automation.action.save', 'Save')}</Button>
      </aside>
      {confirming !== null ? (<div className="fixed inset-0 z-50 flex items-center justify-center bg-background/50 p-4">
          <div className="max-w-md rounded-xl border border-border bg-card p-4">
            <p className="text-sm text-foreground">
              {t('marketing_automation.exit.waitingConfirm', '{count} people are waiting in this live campaign. Saving changes who leaves next.')
                .replace('{count}', String(confirming))}
            </p>
            <div className="mt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setConfirming(null)}>{t('marketing_automation.action.cancel', 'Cancel')}</Button>
              <Button type="button" onClick={() => { onSave({ exit: draftExit, reentry: draftReentry.mode === 'after_cooldown' ? { mode: 'after_cooldown', reentryAfterDays: Math.max(Number.parseInt(days, 10) || 1, 1) } : { mode: 'once' } }); setConfirming(null); }}>
                {t('marketing_automation.action.save', 'Save')}
              </Button>
            </div>
          </div>
        </div>) : null}
    </div>);
}
