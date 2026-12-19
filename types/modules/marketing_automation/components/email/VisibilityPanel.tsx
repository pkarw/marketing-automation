'use client';
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { ComboboxInput } from "@open-mercato/ui/backend/inputs/ComboboxInput";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import type { VisibilityPolicy } from "../../lib/engine/visibility.js";
import { RFM_GROUPS } from "../../lib/engine/rfm-groups.js";
const EMPTY: VisibilityPolicy = { enabled: false, combinator: 'and', rules: [] };
type Option = {
    value: string;
    label: string;
};
export function VisibilityPanel({ value, onChange, }: {
    value?: VisibilityPolicy;
    onChange: (next: VisibilityPolicy) => void;
}) {
    const t = useT();
    const policy = value ?? EMPTY;
    const [segments, setSegments] = React.useState<Option[]>([]);
    const [locales, setLocales] = React.useState<Option[]>([]);
    const [groups, setGroups] = React.useState<Option[]>([]);
    React.useEffect(() => {
        void apiCall<{
            audienceOptions?: {
                segments?: Option[];
                locales?: Option[];
            };
        }>('/api/marketing_automation/palette').then((result) => {
            if (!result.ok)
                return;
            setSegments(result.result?.audienceOptions?.segments ?? []);
            setLocales(result.result?.audienceOptions?.locales ?? []);
        });
        void apiCall<{
            items?: Array<{
                id?: string;
                name?: string;
            }>;
        }>('/api/customer-groups?pageSize=100').then((result) => {
            if (!result.ok)
                return;
            setGroups((result.result?.items ?? []).filter((item) => item.id).map((item) => ({ value: item.name ?? item.id as string, label: item.name ?? item.id as string })));
        });
    }, []);
    const optionsFor = (dimension: string): Option[] => {
        if (dimension === 'segment')
            return segments;
        if (dimension === 'customer_groups')
            return groups;
        if (dimension === 'rfm')
            return RFM_GROUPS.map((group) => ({ value: group, label: group }));
        return locales;
    };
    return (<div className="space-y-2 rounded-md border border-border p-2">
      <SwitchField checked={policy.enabled} onCheckedChange={(checked) => onChange({ ...policy, enabled: checked === true })} label={t('marketing_automation.emailStudio.visibility.title', 'Show block only if')}/>
      {policy.enabled ? (<>
          <SegmentedControl value={policy.combinator} onValueChange={(combinator) => onChange({ ...policy, combinator: combinator as 'and' | 'or' })}>
            <SegmentedControlItem value="and">{t('marketing_automation.emailStudio.visibility.all', 'All conditions')}</SegmentedControlItem>
            <SegmentedControlItem value="or">{t('marketing_automation.emailStudio.visibility.any', 'Any condition')}</SegmentedControlItem>
          </SegmentedControl>
          {policy.rules.map((rule, index) => (<div key={`${rule.dimension}-${index}`} className="space-y-1 rounded-md border border-border p-2">
              <Select value={rule.dimension} onValueChange={(dimension) => {
                    const rules = policy.rules.slice();
                    rules[index] = { ...rule, dimension: dimension as typeof rule.dimension, values: [] };
                    onChange({ ...policy, rules });
                }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="segment">{t('marketing_automation.emailStudio.visibility.segment', 'Segment')}</SelectItem>
                  <SelectItem value="customer_groups">{t('marketing_automation.emailStudio.visibility.groups', 'Customer group')}</SelectItem>
                  <SelectItem value="rfm">{t('marketing_automation.emailStudio.visibility.rfm', 'RFM segment')}</SelectItem>
                  <SelectItem value="locale">{t('marketing_automation.emailStudio.visibility.locale', 'Contact language')}</SelectItem>
                </SelectContent>
              </Select>
              <Select value={rule.operator} onValueChange={(operator) => {
                    const rules = policy.rules.slice();
                    rules[index] = { ...rule, operator: operator as typeof rule.operator };
                    onChange({ ...policy, rules });
                }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="in">{t('marketing_automation.emailStudio.visibility.in', 'is in')}</SelectItem>
                  <SelectItem value="not_in">{t('marketing_automation.emailStudio.visibility.notIn', 'is not in')}</SelectItem>
                </SelectContent>
              </Select>
              <ComboboxInput value={rule.values[0] ?? ''} onChange={(next) => {
                    const rules = policy.rules.slice();
                    const current = new Set(rule.values);
                    if (next)
                        current.add(next);
                    rules[index] = { ...rule, values: [...current] };
                    onChange({ ...policy, rules });
                }} placeholder={t('marketing_automation.emailStudio.visibility.pickValue', 'Choose a value')} suggestions={optionsFor(rule.dimension)}/>
              <div className="flex flex-wrap gap-1 text-xs">
                {rule.values.map((item) => (<button key={item} type="button" className="rounded-md border border-border px-2 py-0.5" onClick={() => {
                        const rules = policy.rules.slice();
                        rules[index] = { ...rule, values: rule.values.filter((value) => value !== item) };
                        onChange({ ...policy, rules });
                    }}>
                    {optionsFor(rule.dimension).find((option) => option.value === item)?.label ?? item} ×
                  </button>))}
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => onChange({ ...policy, rules: policy.rules.filter((_, item) => item !== index) })}>
                {t('marketing_automation.action.delete', 'Delete')}
              </Button>
            </div>))}
          <Button type="button" variant="outline" size="sm" onClick={() => onChange({
                ...policy,
                rules: [...policy.rules, { dimension: 'locale', operator: 'in', values: locales[0] ? [locales[0].value] : [] }],
            })}>
            {t('marketing_automation.emailStudio.visibility.add', 'Add condition')}
          </Button>
        </>) : null}
    </div>);
}
