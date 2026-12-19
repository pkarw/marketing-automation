'use client'

import * as React from 'react'
import { Button } from '@open-mercato/ui/primitives/button'
import { Input } from '@open-mercato/ui/primitives/input'
import { SegmentedControl, SegmentedControlItem } from '@open-mercato/ui/primitives/segmented-control'
import { StatusBadge } from '@open-mercato/ui/primitives/status-badge'
import { Alert, AlertDescription } from '@open-mercato/ui/primitives/alert'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import type { BrandKit, EmailBlock, EmailSection } from '../../lib/email/schema'
import { substitutePreviewSamples } from '../../lib/email/preview-samples'
import { previewStockGuardrail, type StockSimulatorMode } from '../../lib/email/stock-preview'
import { SAMPLE_CART_LINES, decideCartLine, CART_SUMMARY_DEFAULTS } from '../../lib/engine/cart-summary'
import { availabilityForSimulator } from '../../lib/email/stock-preview'
import { visibilityBadgeLabel } from '../../lib/engine/visibility'
import { blockVisibleFor, type VisibilityPersona } from '../../lib/engine/visibility'
import { ErpBlockPreview, type ErpPreviewResult } from './ErpBlockPreview'

const ERP_BLOCK_TYPES = new Set(['erp_quote_summary', 'erp_invoice_status', 'erp_shipment_tracking', 'erp_recurring_order', 'erp_catalog_live_sku'])

export function EmailCanvas({
  brandKit,
  subject,
  preheader,
  sections,
  width,
  selectedBlockId,
  onSubject,
  onPreheader,
  onSelect,
  onDropBlock,
  onMove,
  onDuplicate,
  onRemoveBlock,
  onRemoveSection,
  persona,
  showHidden = false,
  erpMode = 'sample',
  onErpMode,
  erpPreviewByKind,
}: {
  brandKit?: BrandKit | null
  subject: string
  preheader: string
  sections: EmailSection[]
  width: 600 | 375
  selectedBlockId: string | null
  onSubject: (value: string) => void
  onPreheader: (value: string) => void
  onSelect: (blockId: string) => void
  onDropBlock: (sectionId: string, columnIndex: number, type: string) => void
  onMove: (blockId: string, direction: -1 | 1) => void
  onDuplicate: (blockId: string) => void
  onRemoveBlock: (blockId: string) => void
  onRemoveSection: (sectionId: string) => void
  persona?: VisibilityPersona | null
  showHidden?: boolean
  erpMode?: 'sample' | 'fallback' | 'live'
  onErpMode?: (mode: 'sample' | 'fallback' | 'live') => void
  erpPreviewByKind?: Record<string, ErpPreviewResult | null>
}) {
  const t = useT()
  const [stockMode, setStockMode] = React.useState<StockSimulatorMode>('in_stock')
  const hasGuardedProduct = sections.some((section) => section.columns.some((column) => column.blocks.some((block) => (block.type === 'product_card' && block.stockGuardrail?.enabled !== false && block.productId) || (block.type === 'cart_summary' && block.stockGuardrail?.enabled !== false))))
  const hasErpBlock = sections.some((section) => section.columns.some((column) => column.blocks.some((block) => ERP_BLOCK_TYPES.has(block.type))))
  return (
    <div className="min-w-0 flex-1 overflow-auto bg-muted/40 p-4">
      <div className="mx-auto mb-3 max-w-[600px] space-y-2">
        <Input
          value={subject}
          aria-label={t('marketing_automation.studio.subject', 'Subject')}
          placeholder={t('marketing_automation.studio.subject', 'Subject')}
          onChange={(event) => onSubject(event.target.value)}
        />
        <Input
          value={preheader}
          aria-label={t('marketing_automation.studio.preheader', 'Preheader')}
          placeholder={t('marketing_automation.studio.preheader', 'Preheader')}
          onChange={(event) => onPreheader(event.target.value)}
        />
        {hasGuardedProduct ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">{t('marketing_automation.stockGuardrail.simulate', 'Simulate WMS stock')}</span>
            <SegmentedControl value={stockMode} onValueChange={(value) => setStockMode(value as StockSimulatorMode)}>
              <SegmentedControlItem value="in_stock">{t('marketing_automation.stockGuardrail.inStock', 'In stock')}</SegmentedControlItem>
              <SegmentedControlItem value="low_stock">{t('marketing_automation.stockGuardrail.lowStock', 'Low stock')}</SegmentedControlItem>
              <SegmentedControlItem value="out_of_stock">{t('marketing_automation.stockGuardrail.outOfStock', 'Out of stock')}</SegmentedControlItem>
            </SegmentedControl>
          </div>
        ) : null}
        {hasErpBlock ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">{t('marketing_automation.v09.erp.simulator', 'ERP data simulator')}</span>
            <SegmentedControl value={erpMode} onValueChange={(value) => onErpMode?.(value as 'sample' | 'fallback' | 'live')}>
              <SegmentedControlItem value="sample">{t('marketing_automation.v09.erp.mode.sample', 'Sample')}</SegmentedControlItem>
              <SegmentedControlItem value="fallback">{t('marketing_automation.v09.erp.mode.fallback', 'Fallback')}</SegmentedControlItem>
              <SegmentedControlItem value="live">{t('marketing_automation.v09.erp.mode.live', 'Live contact')}</SegmentedControlItem>
            </SegmentedControl>
          </div>
        ) : null}
      </div>
      <div className="mx-auto box-border overflow-hidden border border-border bg-card shadow-sm" style={{ maxWidth: width, width: '100%' }}>
        {sections.map((section) => (
          <div key={section.id} className="border-b border-border">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-muted px-3 py-1 text-xs text-muted-foreground">
              <span className="min-w-0 flex-1 truncate">{section.layout}</span>
              <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => onRemoveSection(section.id)}>
                {t('marketing_automation.studio.removeSection', 'Remove section')}
              </Button>
            </div>
            <div className="flex min-w-0">
              {section.columns.map((column, columnIndex) => (
                <div
                  key={column.id}
                  className="min-h-16 min-w-0 border-r border-border p-2 last:border-r-0"
                  style={{ width: `${column.widthPct}%` }}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    const type = event.dataTransfer.getData('application/x-email-block')
                    const moving = event.dataTransfer.getData('application/x-email-block-id')
                    if (type) onDropBlock(section.id, columnIndex, type)
                    else if (moving) onDropBlock(section.id, columnIndex, `move:${moving}`)
                  }}
                >
                  {column.blocks.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">{t('marketing_automation.studio.dropHere', 'Drop a block here')}</p>
                  ) : null}
                  {column.blocks.map((block) => (
                    <BlockCard
                      key={block.id}
                      brandKit={brandKit}
                      block={block}
                      stockMode={stockMode}
                      persona={persona}
                      showHidden={showHidden}
                      erpPreview={erpPreviewByKind?.[block.type] ?? null}
                      selected={block.id === selectedBlockId}
                      onSelect={() => onSelect(block.id)}
                      onMove={onMove}
                      onDuplicate={onDuplicate}
                      onRemove={onRemoveBlock}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function footerLinkLabel(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim() ?? ''
  if (!trimmed || trimmed.includes('{{')) return fallback
  return trimmed
}

function BlockCard({
  brandKit,
  block,
  stockMode,
  persona,
  showHidden,
  erpPreview,
  selected,
  onSelect,
  onMove,
  onDuplicate,
  onRemove,
}: {
  brandKit?: BrandKit | null
  block: EmailBlock
  stockMode: StockSimulatorMode
  persona?: VisibilityPersona | null
  showHidden?: boolean
  erpPreview?: ErpPreviewResult | null
  selected: boolean
  onSelect: () => void
  onMove: (blockId: string, direction: -1 | 1) => void
  onDuplicate: (blockId: string) => void
  onRemove: (blockId: string) => void
}) {
  const t = useT()
  const raw = 'text' in block ? block.text : 'title' in block ? block.title : 'label' in block ? block.label : ''
  const label = substitutePreviewSamples(raw)
  const primary = brandKit?.colors.primary ?? '#111827'
  const decision = block.type === 'product_card' && 'productId' in block && block.productId && block.stockGuardrail?.enabled !== false
    ? previewStockGuardrail(block, stockMode)
    : { action: 'keep' as const, badge: null }
  if (block.type === 'product_card' && decision.action === 'hide') return null
  const visible = blockVisibleFor(block.visibilityRule, persona ?? null)
  if (!visible && !showHidden) return null
  const badge = visibilityBadgeLabel(block.visibilityRule)
  return (
    <div
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData('application/x-email-block-id', block.id)
        event.dataTransfer.effectAllowed = 'move'
      }}
      className={['relative mb-2 rounded-md border p-2 text-sm hover:border-primary', selected ? 'mt-9 border-primary ring-2 ring-primary' : 'border-border', !visible ? 'opacity-35' : ''].join(' ')}
    >
      {badge ? <span className="absolute right-1 top-1 rounded bg-violet-100 px-1 text-[10px] text-violet-800">{badge}</span> : null}
      {!visible ? <span className="text-[10px] text-muted-foreground">{t('marketing_automation.emailStudio.visibility.hidden', 'Hidden for this persona')}</span> : null}
      <button type="button" className="w-full text-left" onClick={onSelect}>
        {block.type === 'heading' ? <div className="text-xl font-semibold text-foreground">{label || t('marketing_automation.studio.emptyBlock', 'Empty')}</div> : null}
        {block.type === 'text' ? <div className="text-sm text-foreground">{label || t('marketing_automation.studio.emptyBlock', 'Empty')}</div> : null}
        {block.type === 'button' ? <span className="inline-block rounded-md px-3 py-2 text-sm text-white" style={{ background: primary }}>{label || t('marketing_automation.studio.emptyBlock', 'Empty')}</span> : null}
        {block.type === 'image' && 'src' in block ? (block.src ? <img src={block.src} alt={block.alt} className="max-h-32" /> : <div className="text-sm text-muted-foreground">{t('marketing_automation.studio.dropImage', 'Drop an image, or choose a file')}</div>) : null}
        {String(block.type).startsWith('custom:') ? <div className="text-sm text-muted-foreground">{t('marketing_automation.v10.missingBlock', 'Missing extension block')} · {block.type}</div> : null}
        {block.type === 'product_card' ? (
          <div>
            {decision.action === 'skip_email' ? (
              <Alert status="warning"><AlertDescription>{t('marketing_automation.stockGuardrail.skippedPreview', 'This email would be skipped because the product is out of stock.')}</AlertDescription></Alert>
            ) : null}
            {decision.action === 'substitute' ? (
              <p className="mb-2 text-xs text-muted-foreground">{t('marketing_automation.stockGuardrail.substitutedPreview', 'Out of stock — a substitute product would be shown.')}</p>
            ) : null}
            {block.imageUrl ? <img src={block.imageUrl} alt="" className="mb-2 max-h-32 rounded-md" /> : <div className="mb-2 h-16 rounded-md bg-muted" />}
            <div className="text-sm font-medium text-foreground">{substitutePreviewSamples(block.title) || t('marketing_automation.studio.emptyBlock', 'Empty')}</div>
            {decision.action === 'keep' && decision.badge ? <StatusBadge variant="warning">{decision.badge}</StatusBadge> : null}
            {block.priceText ? <div className="text-sm text-foreground">{substitutePreviewSamples(block.priceText)}</div> : null}
            {block.ctaLabel ? <span className="mt-2 inline-block rounded-md px-3 py-2 text-sm text-white" style={{ background: primary }}>{substitutePreviewSamples(block.ctaLabel)}</span> : null}
          </div>
        ) : null}
        {block.type === 'coupon_code' ? (
          <div className="rounded-md border border-dashed border-border p-3 text-center">
            <div className="text-xs text-muted-foreground">{block.heading}</div>
            <div className="text-lg font-semibold">SAVE-8K4P9M</div>
            {block.showExpiry ? <div className="text-xs text-muted-foreground">{t('marketing_automation.emailStudio.blocks.couponCode.previewExpiry', 'Valid for 48 hours')}</div> : null}
          </div>
        ) : null}
        {ERP_BLOCK_TYPES.has(block.type) ? (
          <div className="rounded-md border border-border p-2 text-xs">
            <div className="mb-1 font-medium">{t(`marketing_automation.studio.block.${block.type}`, block.type)}</div>
            <ErpBlockPreview kind={block.type} preview={erpPreview ?? null} />
          </div>
        ) : null}
        {block.type === 'cart_summary' ? (
          <div>
            <div className="mb-1 text-xs font-medium">{t('marketing_automation.stockGuardrail.live', 'WMS Live Guard')}</div>
            {SAMPLE_CART_LINES.slice(0, block.maxItems).map((line, index) => {
              const mode = stockMode === 'out_of_stock' && index === 0 ? 'out_of_stock' : stockMode === 'low_stock' && index === 0 ? 'low_stock' : 'in_stock'
              const decisionLine = decideCartLine(block.stockGuardrail ?? CART_SUMMARY_DEFAULTS.stockGuardrail, availabilityForSimulator(mode, block.stockGuardrail?.lowStockThreshold ?? 5))
              if (decisionLine.action === 'hide') return null
              return (
                <div key={line.sku} className="flex justify-between gap-2 border-b border-border py-1 text-xs">
                  <span>{line.title} · {line.quantity}{decisionLine.action === 'keep' && decisionLine.badge ? ` · ${decisionLine.badge}` : ''}{decisionLine.action === 'keep' && decisionLine.unavailable ? ` · ${t('marketing_automation.emailStudio.blocks.cartSummary.unavailable', 'Temporarily unavailable')}` : ''}</span>
                  {block.showPrices ? <span>{line.unitPrice}</span> : null}
                </div>
              )
            })}
          </div>
        ) : null}
        {block.type === 'divider' ? <hr className="border-border" /> : null}
        {block.type === 'footer' ? (
          <div className="text-xs text-muted-foreground">
            {block.companyLine ? <div>{substitutePreviewSamples(block.companyLine)}</div> : null}
            <div>
              <span className="underline">{footerLinkLabel(block.unsubscribeLabel, t('marketing_automation.studio.footer.unsubscribe', 'Unsubscribe'))}</span>
              {block.includePreferencesLink === false ? null : (
                <>
                  {' · '}
                  <span className="underline">{footerLinkLabel(block.preferencesLabel, t('marketing_automation.studio.footer.preferences', 'Manage preferences'))}</span>
                </>
              )}
            </div>
          </div>
        ) : null}
        {block.type === 'social' ? <div className="text-sm" style={{ color: primary }}>{t('marketing_automation.studio.block.social', 'Social')}</div> : null}
      </button>
      {selected ? (
        <div className="absolute -top-8 right-0 flex max-w-full flex-wrap gap-1 rounded-md border border-border bg-card p-1 shadow-sm">
          <Button type="button" variant="outline" size="sm" onClick={() => onDuplicate(block.id)}>{t('marketing_automation.studio.template.duplicate', 'Duplicate')}</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => onMove(block.id, -1)}>{t('marketing_automation.action.moveUp', 'Move up')}</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => onMove(block.id, 1)}>{t('marketing_automation.action.moveDown', 'Move down')}</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => onRemove(block.id)}>{t('marketing_automation.action.delete', 'Delete')}</Button>
        </div>
      ) : null}
    </div>
  )
}
