'use client'

import * as React from 'react'
import { Page, PageBody } from '@open-mercato/ui/backend/Page'
import { Button } from '@open-mercato/ui/primitives/button'
import { Input } from '@open-mercato/ui/primitives/input'
import { Label } from '@open-mercato/ui/primitives/label'
import { StatusBadge } from '@open-mercato/ui/primitives/status-badge'
import { Badge } from '@open-mercato/ui/primitives/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@open-mercato/ui/primitives/tabs'
import { Drawer, DrawerBody, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from '@open-mercato/ui/primitives/drawer'
import { StepIndicator } from '@open-mercato/ui/primitives/step-indicator'
import { SegmentedControl, SegmentedControlItem } from '@open-mercato/ui/primitives/segmented-control'
import { SwitchField } from '@open-mercato/ui/primitives/switch-field'
import { Alert, AlertDescription } from '@open-mercato/ui/primitives/alert'
import { EmptyState } from '@open-mercato/ui/primitives/empty-state'
import { Skeleton } from '@open-mercato/ui/primitives/skeleton'
import { DataTable } from '@open-mercato/ui/backend/DataTable'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@open-mercato/ui/primitives/dialog'
import { CheckboxField } from '@open-mercato/ui/primitives/checkbox-field'
import { apiCall, apiCallOrThrow } from '@open-mercato/ui/backend/utils/apiCall'
import { flash } from '@open-mercato/ui/backend/FlashMessages'
import { useConfirmDialog } from '@open-mercato/ui/backend/confirm-dialog'
import { formatDateTime } from '@open-mercato/shared/lib/time'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { MarketingSubNav, SETTINGS_TABS } from '../../../components/MarketingSubNav'
import { TourTriggerButton } from '../../../components/TourTriggerButton'
import { tourAnchorProps } from '@open-mercato/shared/lib/guided-tours/anchor'
import { BrandSwitcher, brandApiSuffix } from '../../../components/BrandSwitcher'
import { useMarketingMutation } from '../../../components/useMarketingMutation'
import type { LegacyColumnDef as ColumnDef } from '@tanstack/react-table/legacy'

type Provider = {
  id: string | null
  providerKey: string
  channelType: 'email' | 'sms'
  status: string
  isDefault: boolean
  adapterSource: string
  keyMask: string | null
  webhookConfigured: boolean
  senderConfig: Record<string, unknown>
  dnsLastCheckedAt: string | null
  lastHealthAt: string | null
  envSecretDetected: boolean
}

type DnsRecord = { type: string; host: string; expected: string; observed: string | null; status: string; hintKey: string }
type Connector = { id: string | null; connectorType: string; status: string; channelName: string | null; webhookMask: string | null; secretMask: string | null; inboundConfigured: boolean; inboundMask?: string | null; events: unknown }
type Delivery = { id: string; eventLabel: string | null; targetHost: string | null; httpStatus: number | null; durationMs: number | null; attempts: number; createdAt: string }

const EMAIL_KEYS = ['resend', 'ses', 'postmark', 'sendgrid', 'mailgun', 'smtp']
const SMS_KEYS = ['smsapi', 'twilio', 'vonage']

function providerLabel(t: (key: string, fallback: string) => string, key: string): string {
  return t(`marketing_automation.v10.provider.${key}`, key === 'ses' ? 'Amazon SES' : key === 'smtp' ? 'Custom SMTP' : key.toUpperCase())
}

function statusLabel(t: (key: string, fallback: string) => string, status: string): string {
  if (status === 'connected') return t('marketing_automation.v10.status.connected', 'Active')
  if (status === 'paused') return t('marketing_automation.v10.status.paused', 'Paused')
  if (status === 'error') return t('marketing_automation.v10.status.error', 'Needs attention')
  return t('marketing_automation.v10.status.disconnected', 'Not configured')
}

function dnsLabel(t: (key: string, fallback: string) => string, status: string): string {
  if (status === 'verified') return t('marketing_automation.v10.dns.verified', 'Verified')
  if (status === 'warning') return t('marketing_automation.v10.dns.warning', 'Warning')
  if (status === 'syntax') return t('marketing_automation.v10.dns.syntax', 'Syntax error')
  if (status === 'timeout') return t('marketing_automation.v10.dns.timeoutBadge', 'DNS timeout')
  return t('marketing_automation.v10.dns.missingBadge', 'Missing record')
}

export default function ChannelsPage() {
  const t = useT()
  const runMutation = useMarketingMutation('channels-v10')
  const { confirm, ConfirmDialogElement } = useConfirmDialog()
  const [providers, setProviders] = React.useState<Provider[] | null>(null)
  const [connectors, setConnectors] = React.useState<Connector[]>([])
  const [deliveries, setDeliveries] = React.useState<Delivery[]>([])
  const [wizard, setWizard] = React.useState<Provider | null>(null)
  const [step, setStep] = React.useState(0)
  const [domain, setDomain] = React.useState('mail.example.com')
  const [fromName, setFromName] = React.useState('Store')
  const [fromEmail, setFromEmail] = React.useState('hello@example.com')
  const [senderId, setSenderId] = React.useState('SKLEPPL')
  const [smsMode, setSmsMode] = React.useState('pro')
  const [gsm, setGsm] = React.useState(true)
  const [region, setRegion] = React.useState('eu')
  const [apiKey, setApiKey] = React.useState('')
  const [webhookSecret, setWebhookSecret] = React.useState('')
  const [rotate, setRotate] = React.useState(false)
  const [dns, setDns] = React.useState<DnsRecord[] | null>(null)
  const [dnsLoading, setDnsLoading] = React.useState(false)
  const [testTo, setTestTo] = React.useState('')
  const [testResult, setTestResult] = React.useState<string | null>(null)
  const [connectOpen, setConnectOpen] = React.useState<string | null>(null)
  const [webhookUrl, setWebhookUrl] = React.useState('')
  const [channelName, setChannelName] = React.useState('#sales-vip-alerts')
  const [inboundUrl, setInboundUrl] = React.useState<string | null>(null)
  const [inboundOnce, setInboundOnce] = React.useState<string | null>(null)
  const [events, setEvents] = React.useState<string[]>(['lead_captured', 'deal_won'])
  const [payloadPreview, setPayloadPreview] = React.useState('{\n  "event": "lead_captured"\n}')
  const [lastTest, setLastTest] = React.useState<string | null>(null)

  const load = React.useCallback(() => {
    const suffix = brandApiSuffix()
    void apiCall<{ providers?: Provider[] }>(`/api/marketing_automation/channels/providers${suffix}`).then((result) => {
      if (result.ok) setProviders(result.result?.providers ?? [])
    })
    void apiCall<{ connectors?: Connector[]; deliveries?: Delivery[] }>('/api/marketing_automation/connectors/ecosystem').then((result) => {
      if (!result.ok) return
      setConnectors(result.result?.connectors ?? [])
      setDeliveries(result.result?.deliveries ?? [])
    })
  }, [])

  React.useEffect(() => { load() }, [load])

  const copy = async (value: string) => {
    await navigator.clipboard.writeText(value)
    flash(t('marketing_automation.v10.copied', 'Copied to clipboard'), 'success')
  }

  const openWizard = (provider: Provider) => {
    setWizard(provider)
    setStep(0)
    setApiKey('')
    setWebhookSecret('')
    setRotate(!provider.keyMask)
    setDns(null)
    setTestResult(null)
    setDomain(typeof provider.senderConfig.domain === 'string' ? provider.senderConfig.domain : 'mail.example.com')
    setSenderId(typeof provider.senderConfig.senderId === 'string' ? provider.senderConfig.senderId : 'SKLEPPL')
  }

  const saveWizard = async (activate: boolean) => {
    if (!wizard) return
    await runMutation(() => apiCallOrThrow(`/api/marketing_automation/channels/providers${brandApiSuffix()}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        providerKey: wizard.providerKey,
        action: activate ? 'connect' : 'save',
        apiKey: apiKey || undefined,
        webhookSecret: webhookSecret || undefined,
        isDefault: activate,
        senderConfig: { domain, fromName, fromEmail, senderId, smsMode, gsm, region },
      }),
    }))
    setApiKey('')
    setRotate(false)
    load()
  }

  const checkDns = async () => {
    if (!wizard) return
    setDnsLoading(true)
    const result = await runMutation(() => apiCall<{ records?: DnsRecord[] }>(`/api/marketing_automation/dns-check${brandApiSuffix()}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ domain, provider: wizard.providerKey }),
    }))
    setDns(result.result?.records ?? [])
    setDnsLoading(false)
  }

  const deliveryColumns = React.useMemo<ColumnDef<Delivery>[]>(() => [
    { header: t('marketing_automation.v10.deliveries.time', 'Time'), cell: ({ row }) => formatDateTime(row.original.createdAt) ?? '—' },
    { header: t('marketing_automation.v10.deliveries.event', 'Event'), cell: ({ row }) => row.original.eventLabel ?? t('marketing_automation.v10.event.test', 'Test event') },
    { header: t('marketing_automation.v10.deliveries.target', 'Target'), cell: ({ row }) => row.original.targetHost ?? '—' },
    { header: t('marketing_automation.v10.deliveries.http', 'HTTP status'), cell: ({ row }) => row.original.httpStatus ?? '—' },
    { header: t('marketing_automation.v10.deliveries.duration', 'Response time'), cell: ({ row }) => row.original.durationMs != null ? `${row.original.durationMs} ms` : '—' },
    { header: t('marketing_automation.v10.deliveries.attempts', 'Attempts'), cell: ({ row }) => String(row.original.attempts) },
    {
      header: t('marketing_automation.v10.deliveries.actions', 'Actions'),
      cell: ({ row }) => (
        <Button size="sm" variant="outline" onClick={() => { void runMutation(() => apiCall(`/api/marketing_automation/connectors/ecosystem/deliveries/${row.original.id}/retry`, { method: 'POST' })).then(load) }}>
          {t('marketing_automation.v10.retry', 'Retry')}
        </Button>
      ),
    },
  ], [load, t])

  if (!providers) {
    return <Page><PageBody><MarketingSubNav items={SETTINGS_TABS} /><Skeleton className="h-40 w-full" /></PageBody></Page>
  }

  const emailProviders = providers.filter((item) => EMAIL_KEYS.includes(item.providerKey))
  const smsProviders = providers.filter((item) => SMS_KEYS.includes(item.providerKey))

  return (
    <Page>
      <PageBody>
        <MarketingSubNav items={SETTINGS_TABS} />
        <div className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-semibold">{t('marketing_automation.v10.channels.title', 'Channels and integrations')}</h1>
          <TourTriggerButton tourId="marketing_automation.channel-setup" />
          <div className="flex shrink-0 items-center gap-2">
            <BrandSwitcher onChange={() => load()} />
            <Button variant="outline" onClick={load}>{t('marketing_automation.v10.refresh', 'Refresh')}</Button>
          </div>
        </div>
        <Tabs defaultValue="email">
          <TabsList>
            <TabsTrigger value="email">{t('marketing_automation.v10.tab.email', 'Email')}</TabsTrigger>
            <TabsTrigger value="sms">{t('marketing_automation.v10.tab.sms', 'SMS')}</TabsTrigger>
            <TabsTrigger value="comms">{t('marketing_automation.v10.tab.comms', 'Slack and Teams')}</TabsTrigger>
            <TabsTrigger value="auto">{t('marketing_automation.v10.tab.auto', 'n8n, Make and Zapier')}</TabsTrigger>
            <TabsTrigger value="whatsapp">{t('marketing_automation.channels.whatsapp.nav', 'WhatsApp Business Cloud')}</TabsTrigger>
            <TabsTrigger value="webpush">{t('marketing_automation.channels.webPush.nav', 'Customer Web Push')}</TabsTrigger>
          </TabsList>
          <TabsContent value="email">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" {...tourAnchorProps('marketing_automation.channels.provider-grid')}>
              {emailProviders.map((provider) => (
                <ProviderCard key={provider.providerKey} provider={provider} t={t} onConfigure={() => openWizard(provider)} onDisconnect={() => {
                  void confirm({ text: t('marketing_automation.v10.disconnectConfirm', 'Disconnect this provider? Stored keys will be removed.') }).then((ok) => {
                    if (!ok) return
                    void runMutation(() => apiCallOrThrow(`/api/marketing_automation/channels/providers${brandApiSuffix()}`, {
                      method: 'POST', headers: { 'content-type': 'application/json' },
                      body: JSON.stringify({ providerKey: provider.providerKey, action: 'disconnect' }),
                    })).then(load)
                  })
                }} />
              ))}
            </div>
          </TabsContent>
          <TabsContent value="sms">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {smsProviders.map((provider) => (
                <ProviderCard key={provider.providerKey} provider={provider} t={t} onConfigure={() => openWizard(provider)} onDisconnect={() => {
                  void runMutation(() => apiCallOrThrow(`/api/marketing_automation/channels/providers${brandApiSuffix()}`, {
                    method: 'POST', headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ providerKey: provider.providerKey, action: 'disconnect' }),
                  })).then(load)
                }} />
              ))}
            </div>
          </TabsContent>
          <TabsContent value="comms">
            <div className="grid gap-3 md:grid-cols-2">
              {connectors.filter((item) => item.connectorType === 'slack' || item.connectorType === 'teams').map((connector) => (
                <div key={connector.connectorType} className="min-w-0 rounded-lg border border-border p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="font-medium">{connector.connectorType === 'slack' ? t('marketing_automation.v10.provider.slack', 'Slack') : t('marketing_automation.v10.provider.teams', 'Microsoft Teams')}</div>
                    <StatusBadge variant={connector.status === 'connected' ? 'success' : 'warning'}>{statusLabel(t, connector.status)}</StatusBadge>
                  </div>
                  <p className="text-sm text-muted-foreground">{connector.channelName ?? t('marketing_automation.v10.noChannel', 'No channel selected yet')}</p>
                  <p className="text-sm">{connector.webhookMask ?? t('marketing_automation.v10.noWebhook', 'Webhook not saved')}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {connector.status === 'connected' || connector.status === 'paused' ? (
                      <Button variant="outline" onClick={() => { void runMutation(() => apiCall('/api/marketing_automation/connectors/ecosystem', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'disconnect', connectorType: connector.connectorType }) })).then(load) }}>
                        {t('marketing_automation.v10.disconnect', 'Disconnect')}
                      </Button>
                    ) : (
                      <Button onClick={() => { setConnectOpen(connector.connectorType); setWebhookUrl('') }}>{t('marketing_automation.v10.connect', 'Connect')}</Button>
                    )}
                    {connector.id ? (
                      <>
                        <Button variant="outline" onClick={() => { void runMutation(() => apiCall<{ httpStatus?: number; durationMs?: number }>(`/api/marketing_automation/connectors/ecosystem/${connector.id}/test`, { method: 'POST' })).then((result) => setLastTest(`${result.result?.httpStatus ?? '—'} · ${result.result?.durationMs ?? 0} ms`)) }}>
                          {t('marketing_automation.v10.sendTest', 'Send test message')}
                        </Button>
                        {connector.status === 'paused' ? (
                          <Button variant="outline" onClick={() => { void runMutation(() => apiCall('/api/marketing_automation/connectors/ecosystem', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'activate', connectorType: connector.connectorType, id: connector.id }) })).then(load) }}>{t('marketing_automation.v10.activate', 'Activate')}</Button>
                        ) : (
                          <Button variant="outline" onClick={() => { void runMutation(() => apiCall('/api/marketing_automation/connectors/ecosystem', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'pause', connectorType: connector.connectorType, id: connector.id }) })).then(load) }}>{t('marketing_automation.v10.pause', 'Pause')}</Button>
                        )}
                      </>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
            {lastTest ? <p className="mt-3 text-sm">{lastTest}</p> : null}
          </TabsContent>
          <TabsContent value="auto">
            <div className="mb-4 grid gap-3 md:grid-cols-3">
              {(['n8n', 'make', 'zapier'] as const).map((platform) => (
                <div key={platform} className="rounded-lg border border-border p-4">
                  <div className="font-medium">{t(`marketing_automation.v10.provider.${platform}`, platform)}</div>
                  <Button className="mt-3" variant="outline" onClick={() => {
                    void apiCall<{ blueprint?: unknown }>(`/api/marketing_automation/connectors/blueprints/${platform}?inboundUrl=${encodeURIComponent(inboundUrl ?? '')}`).then((result) => {
                      const blob = new Blob([JSON.stringify(result.result?.blueprint ?? {}, null, 2)], { type: 'application/json' })
                      const url = URL.createObjectURL(blob)
                      const link = document.createElement('a')
                      link.href = url
                      link.download = `${platform}-blueprint.json`
                      link.click()
                    })
                  }}>{platform === 'zapier' ? t('marketing_automation.v10.copyZapier', 'Copy Zapier recipe') : t('marketing_automation.v10.downloadBlueprint', 'Download JSON blueprint')}</Button>
                </div>
              ))}
            </div>
            <div className="mb-4 rounded-lg border border-border p-4">
              <h2 className="mb-2 font-medium">{t('marketing_automation.v10.outboundTitle', 'Outbound webhooks')}</h2>
              <div className="grid gap-2 md:grid-cols-2">
                {['lead_captured', 'form_submitted', 'deal_won', 'consent_changed', 'cart_abandoned', 'rfm_at_risk', 'coupon_redeemed', 'campaign_error', 'journey_step_reached'].map((eventKey) => (
                  <CheckboxField key={eventKey} label={t(`marketing_automation.v10.event.${eventKey}`, eventKey)} checked={events.includes(eventKey)} onCheckedChange={(checked) => {
                    setEvents((current) => checked ? [...current, eventKey] : current.filter((item) => item !== eventKey))
                    setPayloadPreview(JSON.stringify({ event: eventKey, sample: { contactName: 'Anna Kowalska' } }, null, 2))
                  }} />
                ))}
              </div>
              <pre className="mt-3 overflow-auto rounded-md bg-muted p-3 text-xs">{payloadPreview}</pre>
              <div className="mt-3 flex flex-wrap gap-2">
                {connectors.filter((item) => item.connectorType === 'n8n' || item.connectorType === 'make' || item.connectorType === 'zapier').map((connector) => (
                  connector.status === 'connected' ? (
                    <Button key={connector.connectorType} variant="outline" onClick={() => { void runMutation(() => apiCall('/api/marketing_automation/connectors/ecosystem', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'disconnect', connectorType: connector.connectorType }) })).then(load) }}>
                      {t('marketing_automation.v10.disconnect', 'Disconnect')} {t(`marketing_automation.v10.provider.${connector.connectorType}`, connector.connectorType)}
                    </Button>
                  ) : (
                    <Button key={connector.connectorType} onClick={() => { setConnectOpen(connector.connectorType); setWebhookUrl('') }}>
                      {t('marketing_automation.v10.connect', 'Connect')} {t(`marketing_automation.v10.provider.${connector.connectorType}`, connector.connectorType)}
                    </Button>
                  )
                ))}
                {connectors.find((item) => item.connectorType === 'n8n')?.id ? (
                  <Button variant="outline" onClick={() => {
                    const id = connectors.find((item) => item.connectorType === 'n8n')?.id
                    if (!id) return
                    void runMutation(() => apiCall<{ httpStatus?: number; durationMs?: number; signaturePreview?: string }>(`/api/marketing_automation/connectors/ecosystem/${id}/test`, { method: 'POST' })).then((result) => {
                      setLastTest(`${result.result?.httpStatus ?? '—'} · ${result.result?.durationMs ?? 0} ms · ${result.result?.signaturePreview ?? ''}`)
                    })
                  }}>{t('marketing_automation.v10.sendTestWebhook', 'Send test webhook')}</Button>
                ) : null}
              </div>
              {lastTest ? <p className="mt-2 text-sm">{lastTest}</p> : null}
            </div>
            <div className="mb-4 rounded-lg border border-border p-4">
              <h2 className="mb-2 font-medium">{t('marketing_automation.v10.inboundTitle', 'Signed inbound endpoint')}</h2>
              {(() => {
                const inboundConnector = connectors.find((item) => item.inboundConfigured)
                const inboundActive = Boolean(inboundUrl) || inboundConnector?.inboundConfigured === true
                const maskedUrl = inboundUrl
                  ? inboundUrl
                  : `${typeof window !== 'undefined' ? window.location.origin : ''}/api/marketing_automation/connectors/inbound`
                if (!inboundActive) {
                  return <EmptyState title={t('marketing_automation.v10.noInbound', 'Generate a signed inbound endpoint to trigger journeys from n8n, Make or Zapier.')} />
                }
                const inboundMask = inboundConnector?.inboundMask
                  ?? (inboundOnce ? `••••${inboundOnce.slice(-4)}` : null)
                return (
                  <div className="space-y-2">
                    <StatusBadge variant="success">{t('marketing_automation.v10.status.active', 'Active')}</StatusBadge>
                    <p className="break-all text-sm">{maskedUrl}</p>
                    {inboundMask ? <p className="text-sm text-muted-foreground">{inboundMask}</p> : null}
                  </div>
                )
              })()}
              <div className="mt-3 flex flex-wrap gap-2">
                {connectors.some((item) => item.inboundConfigured) || inboundUrl ? (
                  <>
                    <Button onClick={() => {
                      void runMutation(() => apiCall<{ url?: string; tokenOnce?: string }>('/api/marketing_automation/connectors/inbound-token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ connectorType: 'n8n', action: 'generate' }) })).then((result) => {
                        setInboundUrl(result.result?.url ?? null)
                        setInboundOnce(result.result?.tokenOnce ?? null)
                        load()
                      })
                    }}>{t('marketing_automation.v10.rotateSecret', 'Rotate secret')}</Button>
                    <Button variant="outline" onClick={() => {
                      void runMutation(() => apiCall('/api/marketing_automation/connectors/inbound-token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ connectorType: 'n8n', action: 'revoke' }) })).then(() => {
                        setInboundUrl(null)
                        setInboundOnce(null)
                        load()
                      })
                    }}>{t('marketing_automation.v10.revokeInbound', 'Revoke')}</Button>
                  </>
                ) : (
                  <Button onClick={() => {
                    void runMutation(() => apiCall<{ url?: string; tokenOnce?: string }>('/api/marketing_automation/connectors/inbound-token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ connectorType: 'n8n', action: 'generate' }) })).then((result) => {
                      setInboundUrl(result.result?.url ?? null)
                      setInboundOnce(result.result?.tokenOnce ?? null)
                      load()
                    })
                  }}>{t('marketing_automation.v10.generateInbound', 'Generate signed inbound endpoint')}</Button>
                )}
                {inboundUrl ? <Button variant="outline" onClick={() => { void copy(inboundUrl) }}>{t('marketing_automation.v10.copyUrl', 'Copy URL')}</Button> : null}
                {inboundUrl ? <Button variant="outline" onClick={() => { void copy(`curl -X POST '${inboundUrl}' -H 'content-type: application/json' -H 'X-Inbound-Token: ${inboundOnce ?? 'YOUR_TOKEN'}' -d '{"email":"lead@example.com"}'`) }}>{t('marketing_automation.v10.copyCurl', 'Copy cURL example')}</Button> : null}
              </div>
            </div>
            {deliveries.length === 0 ? (
              <EmptyState title={t('marketing_automation.v10.noDeliveries', 'No deliveries in the last day. Send a test webhook to see the history.')} />
            ) : (
              <DataTable columns={deliveryColumns} data={deliveries} />
            )}
          </TabsContent>
          <TabsContent value="whatsapp">
            <WhatsappPanel t={t} runMutation={runMutation} />
          </TabsContent>
          <TabsContent value="webpush">
            <WebPushPanel t={t} runMutation={runMutation} />
          </TabsContent>
        </Tabs>

        <Drawer open={Boolean(wizard)} onOpenChange={(open) => { if (!open) setWizard(null) }}>
          <DrawerContent className="w-full max-w-[680px]">
            <DrawerHeader>
              <DrawerTitle>{wizard ? providerLabel(t, wizard.providerKey) : ''}</DrawerTitle>
            </DrawerHeader>
            <DrawerBody className="space-y-4">
              <StepIndicator
                steps={[
                  { id: 'sender', label: t('marketing_automation.v10.wizard.step1', 'Provider and sender'), status: step === 0 ? 'current' : 'complete' },
                  { id: 'creds', label: t('marketing_automation.v10.wizard.step2', 'Secure credentials'), status: step === 1 ? 'current' : step > 1 ? 'complete' : 'pending' },
                  { id: 'dns', label: wizard?.channelType === 'sms' ? t('marketing_automation.v10.wizard.step3Sms', 'Test and activate') : t('marketing_automation.v10.wizard.step3', 'DNS check and test'), status: step === 2 ? 'current' : 'pending' },
                ]}
                onStepClick={(id) => setStep(id === 'sender' ? 0 : id === 'creds' ? 1 : 2)}
              />
              {step === 0 && wizard ? (
                <div className="space-y-3">
                  {wizard.channelType === 'email' ? (
                    <>
                      <Label>{t('marketing_automation.v10.domain', 'Sending domain')}</Label>
                      <Input value={domain} onChange={(event) => setDomain(event.target.value)} />
                      <Label>{t('marketing_automation.v10.fromName', 'Sender name')}</Label>
                      <Input value={fromName} onChange={(event) => setFromName(event.target.value)} />
                      <Label>{t('marketing_automation.v10.fromEmail', 'From email')}</Label>
                      <Input value={fromEmail} onChange={(event) => setFromEmail(event.target.value)} />
                      {(wizard.providerKey === 'mailgun' || wizard.providerKey === 'ses') ? (
                        <SegmentedControl value={region} onValueChange={setRegion}>
                          <SegmentedControlItem value="eu">{t('marketing_automation.v10.region.eu', 'Europe')}</SegmentedControlItem>
                          <SegmentedControlItem value="us">{t('marketing_automation.v10.region.us', 'United States')}</SegmentedControlItem>
                        </SegmentedControl>
                      ) : null}
                    </>
                  ) : (
                    <>
                      {wizard.providerKey === 'smsapi' ? (
                        <SegmentedControl value={smsMode} onValueChange={setSmsMode}>
                          <SegmentedControlItem value="pro">{t('marketing_automation.v10.smsapi.pro', 'PRO (own sender name)')}</SegmentedControlItem>
                          <SegmentedControlItem value="eco">{t('marketing_automation.v10.smsapi.eco', 'ECO')}</SegmentedControlItem>
                        </SegmentedControl>
                      ) : null}
                      <Label>{t('marketing_automation.v10.smsSender', 'SMS sender')}</Label>
                      <Input value={senderId} maxLength={11} onChange={(event) => setSenderId(event.target.value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 11))} />
                      <p className="text-xs text-muted-foreground">{senderId.length}/11</p>
                      {wizard.providerKey === 'smsapi' ? (
                        <SwitchField label={t('marketing_automation.v10.smsapi.gsm', 'Normalize Polish characters to GSM-7')} checked={gsm} onCheckedChange={(checked) => setGsm(checked === true)} />
                      ) : null}
                    </>
                  )}
                </div>
              ) : null}
              {step === 1 && wizard ? (
                <div className="space-y-3" {...tourAnchorProps('marketing_automation.channels.credentials-form')}>
                  <Alert status="information"><AlertDescription>{t('marketing_automation.v10.credentials.notice', 'Keys are encrypted per organization and never written to environment files or logs.')}</AlertDescription></Alert>
                  {wizard.envSecretDetected ? <Alert status="warning"><AlertDescription>{t('marketing_automation.v10.credentials.envDetected', 'An older environment secret was detected. Save the secret here to move it into the encrypted store.')}</AlertDescription></Alert> : null}
                  {wizard.keyMask && !rotate ? (
                    <div className="flex items-center justify-between gap-2 rounded-md border border-border p-3">
                      <span>{wizard.keyMask} · {t('marketing_automation.v10.credentials.saved', 'Saved')}</span>
                      <Button variant="outline" onClick={() => setRotate(true)}>{t('marketing_automation.v10.credentials.rotate', 'Rotate / change key')}</Button>
                    </div>
                  ) : (
                    <>
                      <Label>{t('marketing_automation.v10.credentials.apiKey', 'API key')}</Label>
                      <Input type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} />
                    </>
                  )}
                  {wizard.channelType === 'email' ? (
                    <>
                      <Label>{t('marketing_automation.v10.credentials.webhookSecret', 'Bounce and complaint signing secret')}</Label>
                      <Input type="password" value={webhookSecret} onChange={(event) => setWebhookSecret(event.target.value)} />
                    </>
                  ) : null}
                </div>
              ) : null}
              {step === 2 && wizard ? (
                <div className="space-y-3">
                  {wizard.channelType === 'email' ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <div {...tourAnchorProps('marketing_automation.channels.dns-checker')}>{t('marketing_automation.v10.dns.title', 'DNS verification')} · {domain}</div>
                        <Button variant="outline" onClick={() => { void checkDns() }}>{t('marketing_automation.v10.dns.checkNow', 'Check DNS now')}</Button>
                      </div>
                      {wizard.dnsLastCheckedAt ? <p className="text-xs text-muted-foreground">{formatDateTime(wizard.dnsLastCheckedAt)}</p> : null}
                      {dnsLoading ? <Skeleton className="h-24 w-full" /> : null}
                      {(dns ?? []).map((record) => (
                        <div key={record.type} className="rounded-md border border-border p-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-medium">{record.type}</div>
                            <StatusBadge variant={record.status === 'verified' ? 'success' : record.status === 'warning' || record.status === 'timeout' ? 'warning' : 'error'}>{dnsLabel(t, record.status)}</StatusBadge>
                          </div>
                          <div className="mt-1 flex flex-wrap gap-2 text-sm">
                            <span className="min-w-0 break-all">{record.host}</span>
                            <Button size="sm" variant="ghost" onClick={() => { void copy(record.host) }}>{t('marketing_automation.v10.dns.copyHost', 'Copy host')}</Button>
                            <Button size="sm" variant="ghost" onClick={() => { void copy(record.expected) }}>{t('marketing_automation.v10.dns.copyValue', 'Copy value')}</Button>
                          </div>
                          {record.status !== 'verified' ? <p className="mt-1 text-sm text-muted-foreground">{t(record.hintKey, 'Copy the record into DNS and check again after a few minutes.')}</p> : null}
                        </div>
                      ))}
                    </>
                  ) : (
                    <p className="text-sm">{t('marketing_automation.v10.smsHealth', 'SMS providers skip DNS and run an API health check instead.')}</p>
                  )}
                  <Label>{t('marketing_automation.v10.testRecipient', 'Test recipient')}</Label>
                  <Input value={testTo} onChange={(event) => setTestTo(event.target.value)} />
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => {
                      void runMutation(() => apiCall<{ ok?: boolean; httpStatus?: number; durationMs?: number }>(`/api/marketing_automation/channels/providers/${wizard.providerKey}/test${brandApiSuffix()}`, {
                        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'health' }),
                      })).then((result) => setTestResult(`${result.result?.httpStatus ?? '—'} · ${result.result?.durationMs ?? 0} ms`))
                    }}>{t('marketing_automation.v10.testConnection', 'Test connection')}</Button>
                    <Button variant="outline" onClick={() => {
                      void runMutation(() => apiCall<{ ok?: boolean; httpStatus?: number; durationMs?: number; id?: string }>(`/api/marketing_automation/channels/providers/${wizard.providerKey}/test${brandApiSuffix()}`, {
                        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'send', to: testTo }),
                      })).then((result) => setTestResult(`${result.result?.httpStatus ?? '—'} · ${result.result?.durationMs ?? 0} ms`))
                    }}><span {...tourAnchorProps('marketing_automation.channels.test-send-button')}>{wizard.channelType === 'sms' ? t('marketing_automation.v10.testSms', 'Send test SMS') : t('marketing_automation.v10.testEmail', 'Send test email')}</span></Button>
                  </div>
                  {testResult ? <p className="text-sm">{testResult}</p> : null}
                </div>
              ) : null}
            </DrawerBody>
            <DrawerFooter className="flex justify-between gap-2">
              <Button variant="outline" disabled={step === 0} onClick={() => setStep((current) => Math.max(0, current - 1))}>{t('marketing_automation.v10.back', 'Back')}</Button>
              {step < 2 ? (
                <Button onClick={() => { if (step === 1) void saveWizard(false); setStep((current) => current + 1) }}>{t('marketing_automation.v10.next', 'Next')}</Button>
              ) : (
                <Button onClick={() => { void saveWizard(true).then(() => setWizard(null)) }} {...tourAnchorProps('marketing_automation.channels.default-toggle')}>{t('marketing_automation.v10.activateDefault', 'Activate as default')}</Button>
              )}
            </DrawerFooter>
          </DrawerContent>
        </Drawer>

        <Dialog open={Boolean(connectOpen)} onOpenChange={(open) => { if (!open) setConnectOpen(null) }}>
          <DialogContent>
            <DialogHeader><DialogTitle>{t('marketing_automation.v10.connectDialog', 'Connect with an HTTPS webhook')}</DialogTitle></DialogHeader>
            <Label>{t('marketing_automation.v10.webhookUrl', 'Webhook URL')}</Label>
            <Input value={webhookUrl} onChange={(event) => setWebhookUrl(event.target.value)} />
            <Label>{t('marketing_automation.v10.channelName', 'Channel name')}</Label>
            <Input value={channelName} onChange={(event) => setChannelName(event.target.value)} />
            <DialogFooter>
              <Button variant="outline" onClick={() => setConnectOpen(null)}>{t('marketing_automation.v10.cancel', 'Cancel')}</Button>
              <Button disabled={!webhookUrl.startsWith('https://')} onClick={() => {
                if (!connectOpen) return
                void runMutation(() => apiCallOrThrow('/api/marketing_automation/connectors/ecosystem', {
                  method: 'POST', headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({ action: 'connect', connectorType: connectOpen, webhookUrl, channelName, events }),
                })).then(() => { setConnectOpen(null); load() })
              }}>{t('marketing_automation.v10.connect', 'Connect')}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        {ConfirmDialogElement}
      </PageBody>
    </Page>
  )
}

function WhatsappPanel({ t, runMutation }: { t: (key: string, fallback: string) => string; runMutation: ReturnType<typeof useMarketingMutation> }) {
  const [data, setData] = React.useState<{ configured?: boolean; tokenMask?: string | null; templates?: Array<{ id: string; name: string; status: string; rejectionReason?: string | null }> } | null>(null)
  const [wabaId, setWabaId] = React.useState('')
  const [phoneNumberId, setPhoneNumberId] = React.useState('')
  const [accessToken, setAccessToken] = React.useState('')
  const [appSecret, setAppSecret] = React.useState('')
  React.useEffect(() => {
    void apiCall<NonNullable<typeof data>>('/api/marketing_automation/channels/whatsapp').then((result) => { if (result.ok) setData(result.result ?? null) })
  }, [])
  return (
    <div className="space-y-3 rounded-lg border p-4">
      <p className="text-sm text-muted-foreground">{t('marketing_automation.channels.whatsapp.help', 'Meta tokens stay in the integrations vault. After save only a masked suffix is shown.')}</p>
      <Input value={wabaId} onChange={(event) => setWabaId(event.target.value)} placeholder={t('marketing_automation.channels.whatsapp.waba', 'WhatsApp Business Account ID')} />
      <Input value={phoneNumberId} onChange={(event) => setPhoneNumberId(event.target.value)} placeholder={t('marketing_automation.channels.whatsapp.phone', 'Phone number ID')} />
      <Input value={accessToken} onChange={(event) => setAccessToken(event.target.value)} placeholder={t('marketing_automation.channels.whatsapp.token', 'System user access token')} />
      <Input value={appSecret} onChange={(event) => setAppSecret(event.target.value)} placeholder={t('marketing_automation.channels.whatsapp.secret', 'App secret')} />
      {data?.tokenMask ? <p className="text-sm">{t('marketing_automation.channels.whatsapp.saved', 'Saved token')}: {data.tokenMask}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void runMutation(() => apiCallOrThrow('/api/marketing_automation/channels/whatsapp/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ wabaId, phoneNumberId, accessToken, appSecret }) }))}>{t('marketing_automation.channels.whatsapp.save', 'Save WhatsApp connection')}</Button>
        <Button variant="outline" onClick={() => void runMutation(() => apiCallOrThrow('/api/marketing_automation/channels/whatsapp/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) }))}>{t('marketing_automation.channels.whatsapp.verify', 'Verify Meta connection')}</Button>
        <Button variant="outline" onClick={() => void runMutation(() => apiCallOrThrow('/api/marketing_automation/channels/whatsapp/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) })).then(() => apiCall<NonNullable<typeof data>>('/api/marketing_automation/channels/whatsapp').then((result) => { if (result.ok) setData(result.result ?? null) }))}>{t('marketing_automation.channels.whatsapp.sync', 'Sync HSM templates')}</Button>
      </div>
      {(data?.templates ?? []).length === 0 ? <EmptyState title={t('marketing_automation.channels.whatsapp.empty', 'No HSM templates synced yet')} /> : (data?.templates ?? []).map((row) => (
        <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>{row.name}</span>
          <Badge className="max-w-full whitespace-normal">{t(`marketing_automation.channels.whatsapp.status.${row.status}`, row.status === 'approved' ? 'Approved' : row.status === 'rejected' ? 'Rejected' : 'Pending')}</Badge>
        </div>
      ))}
    </div>
  )
}

function WebPushPanel({ t, runMutation }: { t: (key: string, fallback: string) => string; runMutation: ReturnType<typeof useMarketingMutation> }) {
  const [mailto, setMailto] = React.useState('mailto:push@example.com')
  const [data, setData] = React.useState<{ configured?: boolean; publicKey?: string | null; privateKeyMask?: string | null } | null>(null)
  React.useEffect(() => {
    void apiCall<NonNullable<typeof data>>('/api/marketing_automation/channels/web-push').then((result) => { if (result.ok) setData(result.result ?? null) })
  }, [])
  return (
    <div className="space-y-3 rounded-lg border p-4">
      <Input value={mailto} onChange={(event) => setMailto(event.target.value)} />
      {data?.publicKey ? <p className="break-all text-sm">{t('marketing_automation.channels.webPush.public', 'VAPID public key')}: {data.publicKey}</p> : null}
      {data?.privateKeyMask ? <p className="text-sm">{t('marketing_automation.channels.webPush.private', 'VAPID private key')}: {data.privateKeyMask}</p> : null}
      <Button onClick={() => void runMutation(() => apiCallOrThrow('/api/marketing_automation/channels/web-push/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mailto, serviceWorker: true }) }))}>{t('marketing_automation.channels.webPush.generate', 'Generate VAPID key pair')}</Button>
    </div>
  )
}

function ProviderCard({
  provider,
  t,
  onConfigure,
  onDisconnect,
}: {
  provider: Provider
  t: (key: string, fallback: string) => string
  onConfigure: () => void
  onDisconnect: () => void
}) {
  const connected = provider.status === 'connected'
  return (
    <div className="min-w-0 rounded-lg border border-border p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="font-medium">{providerLabel(t, provider.providerKey)}</div>
        {provider.isDefault ? <Badge>{t('marketing_automation.v10.defaultBadge', 'Default')}</Badge> : null}
      </div>
      <div className="mb-2 flex flex-wrap gap-2">
        <StatusBadge variant={connected ? 'success' : 'warning'}>{statusLabel(t, provider.status)}</StatusBadge>
        <Badge>{provider.adapterSource === 'om_core' ? t('marketing_automation.v10.adapter.om', 'Installed in the app') : t('marketing_automation.v10.adapter.ma', 'Marketing Automation adapter')}</Badge>
      </div>
      {provider.keyMask ? <p className="text-sm">{t('marketing_automation.v10.key', 'Key')}: {provider.keyMask}</p> : null}
      {provider.lastHealthAt ? <p className="text-xs text-muted-foreground">{formatDateTime(provider.lastHealthAt)}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {connected ? (
          <Button variant="outline" onClick={onDisconnect}>{t('marketing_automation.v10.disconnect', 'Disconnect')}</Button>
        ) : (
          <Button onClick={onConfigure}>{t('marketing_automation.v10.connectOneClick', 'Connect in 1 click')}</Button>
        )}
        {connected ? <Button variant="outline" onClick={onConfigure}>{t('marketing_automation.v10.configure', 'Configure')}</Button> : null}
      </div>
    </div>
  )
}
