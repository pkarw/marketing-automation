'use client'

import * as React from 'react'
import { Button } from '@open-mercato/ui/primitives/button'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { listStarterTemplates } from '../../lib/email/starter-templates'
import type { ColumnLayoutPreset, EmailBlockType } from '../../lib/email/schema'

const BLOCKS: EmailBlockType[] = ['heading', 'text', 'image', 'button', 'product_card', 'coupon_code', 'cart_summary', 'erp_quote_summary', 'erp_invoice_status', 'erp_shipment_tracking', 'erp_recurring_order', 'erp_catalog_live_sku', 'divider', 'social', 'footer']
const LAYOUTS: ColumnLayoutPreset[] = ['100', '50-50', '33-67', '67-33', '33-33-33']

export function EmailBlockPalette({
  onAddBlock,
  onAddSection,
  onUseStarter,
}: {
  onAddBlock: (type: EmailBlockType) => void
  onAddSection: (layout: ColumnLayoutPreset) => void
  onUseStarter: (key: string) => void
}) {
  const t = useT()
  const [tab, setTab] = React.useState<'blocks' | 'templates' | 'brand'>('blocks')
  return (
    <div className="flex h-full w-60 shrink-0 flex-col border-r border-border bg-card">
      <div className="flex border-b border-border text-xs">
        {(['blocks', 'templates', 'brand'] as const).map((item) => (
          <button
            key={item}
            type="button"
            className={['flex-1 px-2 py-2', tab === item ? 'text-foreground' : 'text-muted-foreground'].join(' ')}
            onClick={() => setTab(item)}
          >
            {t(`marketing_automation.studio.palette.${item}`, item === 'blocks' ? 'Blocks' : item === 'templates' ? 'Templates' : 'Brand kit')}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-auto p-3">
        {tab === 'blocks' ? (
          <>
            <div className="text-xs text-muted-foreground">{t('marketing_automation.studio.palette.sections', 'Sections')}</div>
            <div className="grid grid-cols-2 gap-1">
              {LAYOUTS.map((layout) => (
                <Button key={layout} type="button" variant="outline" size="sm" onClick={() => onAddSection(layout)}>
                  {layout}
                </Button>
              ))}
            </div>
            <div className="text-xs text-muted-foreground">{t('marketing_automation.studio.palette.blocks', 'Blocks')}</div>
            <div className="space-y-1">
              {BLOCKS.map((type) => (
                <button
                  key={type}
                  type="button"
                  draggable
                  className="w-full rounded-md border border-border px-2 py-1.5 text-left text-sm text-foreground"
                  onDragStart={(event) => event.dataTransfer.setData('application/x-email-block', type)}
                  onClick={() => onAddBlock(type)}
                >
                  {t(`marketing_automation.studio.block.${type}`, type)}
                </button>
              ))}
            </div>
          </>
        ) : null}
        {tab === 'templates' ? (
          <div className="space-y-1">
            {listStarterTemplates().map((entry) => (
              <Button key={entry.key} type="button" variant="outline" size="sm" className="w-full justify-start" onClick={() => onUseStarter(entry.key)}>
                {t(`marketing_automation.studio.starter.${entry.key}`, entry.key)}
              </Button>
            ))}
          </div>
        ) : null}
        {tab === 'brand' ? (
          <p className="text-sm text-muted-foreground">
            {t('marketing_automation.studio.palette.brandHint', 'Colors and the logo come from the brand kit unless this email overrides them. Reset a field in the inspector to inherit again.')}
          </p>
        ) : null}
      </div>
    </div>
  )
}
