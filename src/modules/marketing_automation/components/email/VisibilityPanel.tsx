'use client'

import * as React from 'react'
import { Button } from '@open-mercato/ui/primitives/button'
import { SwitchField } from '@open-mercato/ui/primitives/switch-field'
import { SegmentedControl, SegmentedControlItem } from '@open-mercato/ui/primitives/segmented-control'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@open-mercato/ui/primitives/select'
import { Input } from '@open-mercato/ui/primitives/input'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import type { VisibilityPolicy } from '../../lib/engine/visibility'

const EMPTY: VisibilityPolicy = { enabled: false, combinator: 'and', rules: [] }

export function VisibilityPanel({
  value,
  onChange,
}: {
  value?: VisibilityPolicy
  onChange: (next: VisibilityPolicy) => void
}) {
  const t = useT()
  const policy = value ?? EMPTY
  return (
    <div className="space-y-2 rounded-md border border-border p-2">
      <SwitchField
        checked={policy.enabled}
        onCheckedChange={(checked) => onChange({ ...policy, enabled: checked === true })}
        label={t('marketing_automation.emailStudio.visibility.title', 'Show block only if')}
      />
      {policy.enabled ? (
        <>
          <SegmentedControl value={policy.combinator} onValueChange={(combinator) => onChange({ ...policy, combinator: combinator as 'and' | 'or' })}>
            <SegmentedControlItem value="and">{t('marketing_automation.emailStudio.visibility.all', 'All conditions')}</SegmentedControlItem>
            <SegmentedControlItem value="or">{t('marketing_automation.emailStudio.visibility.any', 'Any condition')}</SegmentedControlItem>
          </SegmentedControl>
          {policy.rules.map((rule, index) => (
            <div key={`${rule.dimension}-${index}`} className="space-y-1 rounded-md border border-border p-2">
              <Select value={rule.dimension} onValueChange={(dimension) => {
                const rules = policy.rules.slice()
                rules[index] = { ...rule, dimension: dimension as typeof rule.dimension }
                onChange({ ...policy, rules })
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
                const rules = policy.rules.slice()
                rules[index] = { ...rule, operator: operator as typeof rule.operator }
                onChange({ ...policy, rules })
              }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="in">{t('marketing_automation.emailStudio.visibility.in', 'is in')}</SelectItem>
                  <SelectItem value="not_in">{t('marketing_automation.emailStudio.visibility.notIn', 'is not in')}</SelectItem>
                </SelectContent>
              </Select>
              <Input
                value={rule.values.join(', ')}
                onChange={(event) => {
                  const rules = policy.rules.slice()
                  rules[index] = { ...rule, values: event.target.value.split(',').map((item) => item.trim()).filter(Boolean) }
                  onChange({ ...policy, rules })
                }}
                aria-label={t('marketing_automation.emailStudio.visibility.values', 'Values')}
              />
              <Button type="button" variant="outline" size="sm" onClick={() => onChange({ ...policy, rules: policy.rules.filter((_, item) => item !== index) })}>
                {t('marketing_automation.action.delete', 'Delete')}
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => onChange({
            ...policy,
            rules: [...policy.rules, { dimension: 'locale', operator: 'in', values: ['pl'] }],
          })}>
            {t('marketing_automation.emailStudio.visibility.add', 'Add condition')}
          </Button>
        </>
      ) : null}
    </div>
  )
}
