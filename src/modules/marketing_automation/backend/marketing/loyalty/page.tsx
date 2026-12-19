"use client"

import * as React from 'react'
import { Page, PageBody } from '@open-mercato/ui/backend/Page'
import { Button } from '@open-mercato/ui/primitives/button'
import { Input } from '@open-mercato/ui/primitives/input'
import { Label } from '@open-mercato/ui/primitives/label'
import { SwitchField } from '@open-mercato/ui/primitives/switch-field'
import { StatusBadge } from '@open-mercato/ui/primitives/status-badge'
import { Spinner } from '@open-mercato/ui/primitives/spinner'
import { EmptyState } from '@open-mercato/ui/primitives/empty-state'
import { apiCall } from '@open-mercato/ui/backend/utils/apiCall'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { ACQUISITION_TABS, MarketingSubNav } from '../../../components/MarketingSubNav'
import { BrandSwitcher } from '../../../components/BrandSwitcher'
import { useMarketingMutation } from '../../../components/useMarketingMutation'

type Bundle = {
  config: {
    status: string
    currencyNames: Record<string, string>
    gracePeriodDays: number
    protectManualTiers: boolean
    referralConfig: Record<string, unknown>
  }
  tiers: Array<{ id: string; key: string; name: string; threshold: string; pointsMultiplier: string; customerGroupId: string | null }>
  rewards: Array<{ id: string; name: string; pointsCost: number; status: string }>
}

export default function LoyaltyPage() {
  const t = useT()
  const runMutation = useMarketingMutation('loyalty')
  const [data, setData] = React.useState<Bundle | null>(null)
  const [tab, setTab] = React.useState<'points' | 'tiers' | 'referrals'>('points')

  const load = React.useCallback(async () => {
    const result = await apiCall<Bundle>('/api/marketing_automation/loyalty/config')
    if (result.ok && result.result) setData(result.result)
  }, [])
  React.useEffect(() => { void load() }, [load])

  if (!data) return <Page><PageBody><Spinner /></PageBody></Page>

  const save = async (patch: Record<string, unknown>) => {
    await runMutation(() => apiCall('/api/marketing_automation/loyalty/config', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(patch),
    }))
    await load()
  }

  return (
    <Page>
      <PageBody>
        <BrandSwitcher onChange={() => { void load() }} />
        <MarketingSubNav items={ACQUISITION_TABS} />
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <StatusBadge variant={data.config.status === 'active' ? 'success' : 'neutral'}>{data.config.status}</StatusBadge>
          <Button variant="outline" onClick={() => { void save({ status: data.config.status === 'active' ? 'paused' : 'active' }) }}>
            {data.config.status === 'active' ? t('marketing_automation.v08.loyalty.pause', 'Pause program') : t('marketing_automation.v08.loyalty.activate', 'Activate program')}
          </Button>
        </div>
        <div className="mb-4 flex gap-2">
          <Button variant={tab === 'points' ? 'default' : 'outline'} onClick={() => setTab('points')}>{t('marketing_automation.v08.loyalty.tabs.points', 'Points and rewards')}</Button>
          <Button variant={tab === 'tiers' ? 'default' : 'outline'} onClick={() => setTab('tiers')}>{t('marketing_automation.v08.loyalty.tabs.tiers', 'VIP tiers')}</Button>
          <Button variant={tab === 'referrals' ? 'default' : 'outline'} onClick={() => setTab('referrals')}>{t('marketing_automation.v08.loyalty.tabs.referrals', 'Referrals 2.0')}</Button>
        </div>
        {tab === 'points' ? (
          <div className="space-y-3">
            <Label>{t('marketing_automation.v08.loyalty.currency', 'Points currency name')}</Label>
            <Input
              value={data.config.currencyNames.en ?? ''}
              onChange={(event) => setData({ ...data, config: { ...data.config, currencyNames: { ...data.config.currencyNames, en: event.target.value } } })}
            />
            <Button onClick={() => { void save({ currencyNames: data.config.currencyNames }) }}>{t('marketing_automation.action.save', 'Save')}</Button>
            {data.rewards.length === 0 ? <EmptyState title={t('marketing_automation.v08.loyalty.noRewards', 'No coupon rewards yet.')} /> : (
              <ul>{data.rewards.map((reward) => <li key={reward.id}>{reward.name} — {reward.pointsCost}</li>)}</ul>
            )}
          </div>
        ) : null}
        {tab === 'tiers' ? (
          <div className="space-y-3">
            <Label>{t('marketing_automation.v08.loyalty.gracePeriod', 'Grace period before downgrade (days)')}</Label>
            <Input
              type="number"
              value={data.config.gracePeriodDays}
              onChange={(event) => setData({ ...data, config: { ...data.config, gracePeriodDays: Number(event.target.value) } })}
            />
            <SwitchField
              label={t('marketing_automation.v08.loyalty.protectManual', 'Protect manually assigned VIP tiers')}
              checked={data.config.protectManualTiers}
              onCheckedChange={(checked) => setData({ ...data, config: { ...data.config, protectManualTiers: checked === true } })}
            />
            <Button onClick={() => { void save({ gracePeriodDays: data.config.gracePeriodDays, protectManualTiers: data.config.protectManualTiers }) }}>{t('marketing_automation.action.save', 'Save')}</Button>
            <div className="grid gap-3 md:grid-cols-3">
              {data.tiers.map((tier) => (
                <div key={tier.id} className="rounded-md border p-3">
                  <div className="font-medium">{tier.name}</div>
                  <div className="text-sm text-muted-foreground">{tier.threshold} · x{tier.pointsMultiplier}</div>
                  <div className="text-xs">{tier.customerGroupId ? t('marketing_automation.v08.loyalty.groupBound', 'Bound to a customer group') : t('marketing_automation.v08.loyalty.groupNone', 'Default group')}</div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
        {tab === 'referrals' ? (
          <div className="space-y-3">
            <SwitchField
              label={t('marketing_automation.v08.referral.antifraud.selfBlock', 'Block self-referrals')}
              checked={data.config.referralConfig.selfBlock !== false}
              onCheckedChange={() => undefined}
            />
            <p className="text-sm text-muted-foreground">{t('marketing_automation.v08.referral.hold', 'Ambassador rewards wait through the return window and reverse on cancellation.')}</p>
          </div>
        ) : null}
      </PageBody>
    </Page>
  )
}
