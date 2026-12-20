"use client"

import * as React from 'react'
import { Button } from '@open-mercato/ui/primitives/button'
import { Input } from '@open-mercato/ui/primitives/input'
import { Label } from '@open-mercato/ui/primitives/label'
import { SwitchField } from '@open-mercato/ui/primitives/switch-field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@open-mercato/ui/primitives/select'
import { HintText } from '@open-mercato/ui/primitives/hint-text'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@open-mercato/ui/primitives/table'
import { apiCall } from '@open-mercato/ui/backend/utils/apiCall'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { useMarketingMutation } from './useMarketingMutation'

type Policy = {
  enabled: boolean
  scope: 'tenant' | 'sales_channel'
  max24h: number
  max7d: number
  max30d: number | null
  channelCaps: { email?: number; sms?: number; portal?: number }
  onLimit: 'defer_until_slot' | 'skip'
  maxDeferHours: number
  allowHighPriorityOverflow: boolean
  respectQuietHours: boolean
}

type Decision = {
  id: string
  channel: string
  action: string
  reason: string
  deferredUntil: string | null
  createdAt: string
}

type Report = { sent: number; deferred: number; skipped: number; decisions?: Decision[] }

const FATIGUE_REASON_KEYS = [
  'within_budget',
  'transactional_or_doi',
  'transactional_exempt',
  'customer_snooze',
  'preference_cap',
  'policy_off',
  'channel_email',
  'channel_sms',
  'channel_portal',
  'channel_push',
  'limit_24h',
  'limit_7d',
  'limit_30d',
  '7d_cap_reached',
  'concurrent_cap',
] as const

function fatigueReasonLabel(t: (key: string, fallback?: string) => string, reason: string): string {
  if ((FATIGUE_REASON_KEYS as readonly string[]).includes(reason)) {
    return t(`marketing_automation.v08.fatigue.reason.${reason}`, 'Other frequency decision')
  }
  return t('marketing_automation.v08.fatigue.reason.unknown', 'Other frequency decision')
}

export function FatigueGovernancePanel() {
  const t = useT()
  const runMutation = useMarketingMutation('fatigue')
  const [policy, setPolicy] = React.useState<Policy | null>(null)
  const [report, setReport] = React.useState<Report | null>(null)

  React.useEffect(() => {
    void apiCall<{ policy: Policy; report: Report }>('/api/marketing_automation/settings/fatigue-policy').then((result) => {
      if (result.ok && result.result) {
        setPolicy({
          enabled: result.result.policy.enabled,
          scope: result.result.policy.scope ?? 'tenant',
          max24h: result.result.policy.max24h,
          max7d: result.result.policy.max7d,
          max30d: result.result.policy.max30d ?? null,
          channelCaps: result.result.policy.channelCaps ?? {},
          onLimit: result.result.policy.onLimit,
          maxDeferHours: result.result.policy.maxDeferHours,
          allowHighPriorityOverflow: result.result.policy.allowHighPriorityOverflow,
          respectQuietHours: result.result.policy.respectQuietHours !== false,
        })
        setReport(result.result.report)
      }
    })
  }, [])

  if (!policy) return null

  const save = async () => {
    await runMutation(() => apiCall('/api/marketing_automation/settings/fatigue-policy', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(policy),
    }))
  }

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="font-medium">{t('marketing_automation.v08.fatigue.title', 'Frequency Governance 2.0')}</div>
      <SwitchField
        label={t('marketing_automation.v08.fatigue.enabled', 'Shared email, SMS and portal budget')}
        checked={policy.enabled}
        onCheckedChange={(checked) => setPolicy({ ...policy, enabled: checked === true })}
      />
      {!policy.enabled ? (
        <HintText>{t('marketing_automation.v08.fatigue.off', 'No global frequency limit. Customer portal preferences and Smart Guards still apply.')}</HintText>
      ) : (
        <>
          <Label>{t('marketing_automation.v08.fatigue.scope', 'Budget scope')}</Label>
          <Select value={policy.scope} onValueChange={(value) => setPolicy({ ...policy, scope: value as Policy['scope'] })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="tenant">{t('marketing_automation.v08.fatigue.scope.global', 'Global for the tenant')}</SelectItem>
              <SelectItem value="sales_channel">{t('marketing_automation.v08.fatigue.scope.perChannel', 'Separate budget per brand')}</SelectItem>
            </SelectContent>
          </Select>
          <div className="grid gap-2 md:grid-cols-3">
            <div>
              <Label>{t('marketing_automation.v08.fatigue.max24h', 'Messages per 24 hours')}</Label>
              <Input type="number" value={policy.max24h} onChange={(event) => setPolicy({ ...policy, max24h: Number(event.target.value) })} />
            </div>
            <div>
              <Label>{t('marketing_automation.v08.fatigue.max7d', 'Messages per 7 days')}</Label>
              <Input type="number" value={policy.max7d} onChange={(event) => setPolicy({ ...policy, max7d: Number(event.target.value) })} />
            </div>
            <div>
              <Label>{t('marketing_automation.v08.fatigue.max30d', 'Messages per 30 days')}</Label>
              <Input
                type="number"
                value={policy.max30d ?? ''}
                onChange={(event) => setPolicy({ ...policy, max30d: event.target.value === '' ? null : Number(event.target.value) })}
              />
            </div>
          </div>
          <div className="grid gap-2 md:grid-cols-3">
            <div>
              <Label>{t('marketing_automation.v08.fatigue.channelEmail', 'Email cap per 7 days')}</Label>
              <Input
                type="number"
                value={policy.channelCaps.email ?? ''}
                onChange={(event) => setPolicy({ ...policy, channelCaps: { ...policy.channelCaps, email: event.target.value === '' ? undefined : Number(event.target.value) } })}
              />
            </div>
            <div>
              <Label>{t('marketing_automation.v08.fatigue.channelSms', 'SMS cap per 7 days')}</Label>
              <Input
                type="number"
                value={policy.channelCaps.sms ?? ''}
                onChange={(event) => setPolicy({ ...policy, channelCaps: { ...policy.channelCaps, sms: event.target.value === '' ? undefined : Number(event.target.value) } })}
              />
            </div>
            <div>
              <Label>{t('marketing_automation.v08.fatigue.channelPortal', 'Portal cap per 7 days')}</Label>
              <Input
                type="number"
                value={policy.channelCaps.portal ?? ''}
                onChange={(event) => setPolicy({ ...policy, channelCaps: { ...policy.channelCaps, portal: event.target.value === '' ? undefined : Number(event.target.value) } })}
              />
            </div>
          </div>
          <div>
            <Label>{t('marketing_automation.v08.fatigue.maxDefer', 'Maximum deferral (hours)')}</Label>
            <Input type="number" value={policy.maxDeferHours} onChange={(event) => setPolicy({ ...policy, maxDeferHours: Number(event.target.value) })} />
          </div>
          <SwitchField
            label={t('marketing_automation.v08.fatigue.quietHours', 'Respect quiet hours')}
            checked={policy.respectQuietHours}
            onCheckedChange={(checked) => setPolicy({ ...policy, respectQuietHours: checked === true })}
          />
          <Select value={policy.onLimit} onValueChange={(value) => setPolicy({ ...policy, onLimit: value as Policy['onLimit'] })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="defer_until_slot">{t('marketing_automation.v08.fatigue.action.defer', 'Move to the next free slot')}</SelectItem>
              <SelectItem value="skip">{t('marketing_automation.v08.fatigue.action.skip', 'Skip immediately')}</SelectItem>
            </SelectContent>
          </Select>
          <HintText>{t('marketing_automation.v08.fatigue.transactional', 'Transactional and double opt-in messages never use this budget.')}</HintText>
        </>
      )}
      {report ? (
        <div className="grid gap-2 md:grid-cols-3">
          <div className="rounded-lg border p-3">
            <div className="text-xs text-muted-foreground">{t('marketing_automation.v08.fatigue.kpi.sent', 'Sent in the last 7 days')}</div>
            <div className="text-lg font-medium">{report.sent}</div>
          </div>
          <div className="rounded-lg border p-3">
            <div className="text-xs text-muted-foreground">{t('marketing_automation.v08.fatigue.kpi.deferred', 'Deferred')}</div>
            <div className="text-lg font-medium">{report.deferred}</div>
          </div>
          <div className="rounded-lg border p-3">
            <div className="text-xs text-muted-foreground">{t('marketing_automation.v08.fatigue.kpi.skipped', 'Skipped')}</div>
            <div className="text-lg font-medium">{report.skipped}</div>
          </div>
        </div>
      ) : null}
      {report?.decisions && report.decisions.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('marketing_automation.v08.fatigue.decision.channel', 'Channel')}</TableHead>
              <TableHead>{t('marketing_automation.v08.fatigue.decision.action', 'Decision')}</TableHead>
              <TableHead>{t('marketing_automation.v08.fatigue.decision.reason', 'Reason')}</TableHead>
              <TableHead>{t('marketing_automation.v08.fatigue.decision.when', 'When')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.decisions.map((decision) => (
              <TableRow key={decision.id}>
                <TableCell>{t(`marketing_automation.v08.fatigue.channel.${decision.channel}`, decision.channel)}</TableCell>
                <TableCell>{t(`marketing_automation.v08.fatigue.decision.${decision.action}`, decision.action)}</TableCell>
                <TableCell>{fatigueReasonLabel(t, decision.reason)}</TableCell>
                <TableCell>{new Date(decision.createdAt).toLocaleString()}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <HintText>{t('marketing_automation.v08.fatigue.noDecisions', 'No frequency decisions in the last 7 days.')}</HintText>
      )}
      <Button onClick={() => { void save() }}>{t('marketing_automation.action.save', 'Save')}</Button>
    </div>
  )
}
