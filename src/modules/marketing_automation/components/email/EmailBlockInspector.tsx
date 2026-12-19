'use client'

import * as React from 'react'
import { AlignCenter, AlignLeft, AlignRight, RotateCcw } from 'lucide-react'
import { Button } from '@open-mercato/ui/primitives/button'
import { CounterInput } from '@open-mercato/ui/primitives/counter-input'
import { SegmentedControl, SegmentedControlItem } from '@open-mercato/ui/primitives/segmented-control'
import { Slider } from '@open-mercato/ui/primitives/slider'
import { ImageUpload } from '@open-mercato/ui/primitives/image-upload'
import { Input } from '@open-mercato/ui/primitives/input'
import { Textarea } from '@open-mercato/ui/primitives/textarea'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { COPY_PLACEHOLDERS } from '../../lib/interpolate'
import { uploadAttachment } from './upload-attachment'
import { ColorPickerField } from './ColorPickerField'
import { ProductCombobox } from './ProductCombobox'
import { swatchesFromBrand } from '../../lib/email/color'
import { HEADING_FONTS, type BrandKit, type EmailBlock, type EmailStyleOverrides } from '../../lib/email/schema'

export function EmailBlockInspector({
  block,
  brandKit,
  hasCatalog,
  hasAttachments,
  onChange,
  onRemove,
}: {
  block: EmailBlock | null
  brandKit?: BrandKit | null
  hasCatalog: boolean
  hasAttachments: boolean
  onChange: (patch: Record<string, unknown>) => void
  onRemove: () => void
}) {
  const t = useT()
  if (!block) {
    return (
      <aside className="w-80 shrink-0 border-l border-border p-3 text-sm text-muted-foreground">
        {t('marketing_automation.studio.inspector.empty', 'Select a block to edit it.')}
      </aside>
    )
  }
  return (
    <aside className="flex w-80 shrink-0 flex-col gap-3 overflow-auto border-l border-border p-3">
      <div className="text-sm font-medium text-foreground">{t(`marketing_automation.studio.block.${block.type}`, block.type)}</div>
      <VariablePicker onInsert={(token) => insertInto(block, token, onChange)} />
      {block.type === 'heading' || block.type === 'text' ? (
        <Textarea value={block.text} onChange={(event) => onChange({ text: event.target.value })} />
      ) : null}
      {block.type === 'image' ? (
        <ImageFields block={block} hasAttachments={hasAttachments} onChange={onChange} />
      ) : null}
      {block.type === 'button' ? (
        <>
          <Input value={block.label} aria-label={t('marketing_automation.studio.field.label', 'Label')} onChange={(event) => onChange({ label: event.target.value })} />
          <Input value={block.href} aria-label={t('marketing_automation.studio.field.url', 'URL')} onChange={(event) => onChange({ href: event.target.value })} />
        </>
      ) : null}
      {block.type === 'product_card' ? (
        <ProductFields block={block} hasCatalog={hasCatalog} onChange={onChange} />
      ) : null}
      {block.type === 'footer' ? (
        <>
          <Input value={block.companyLine} aria-label={t('marketing_automation.studio.field.company', 'Company')} onChange={(event) => onChange({ companyLine: event.target.value })} />
          <Input value={block.unsubscribeLabel} aria-label={t('marketing_automation.studio.field.unsubscribe', 'Unsubscribe label')} onChange={(event) => onChange({ unsubscribeLabel: event.target.value })} />
        </>
      ) : null}
      <StyleControls
        style={block.styleOverrides}
        swatches={brandKit ? swatchesFromBrand(brandKit.colors) : []}
        onChange={(styleOverrides) => onChange({ styleOverrides })}
      />
      {block.type === 'social' ? (
        <label className="flex items-center gap-2 text-sm text-foreground">
          <input type="checkbox" checked={block.useBrandKitLinks} onChange={(event) => onChange({ useBrandKitLinks: event.target.checked })} />
          {t('marketing_automation.studio.field.useBrandSocials', 'Use brand kit social links')}
        </label>
      ) : null}
      {brandKit ? (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{t('marketing_automation.studio.inspector.inherits', 'Inherits the brand kit')}</span>
          <button type="button" title={t('marketing_automation.studio.inspector.reset', 'Reset to the brand kit')} onClick={() => onChange({ styleOverrides: undefined })}>
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
      <Button type="button" variant="outline" onClick={onRemove}>{t('marketing_automation.action.removeNode', 'Remove')}</Button>
    </aside>
  )
}

function VariablePicker({ onInsert }: { onInsert: (token: string) => void }) {
  const t = useT()
  return (
    <label className="block text-xs text-muted-foreground">
      {t('marketing_automation.studio.variable', 'Variable')}
      <select className="mt-1 w-full rounded-md border border-border bg-card px-2 py-1 text-sm text-foreground" value="" onChange={(event) => { if (event.target.value) onInsert(event.target.value) }}>
        <option value="">{t('marketing_automation.studio.variablePlaceholder', 'Insert a variable')}</option>
        {COPY_PLACEHOLDERS.map((token) => (
          <option key={token} value={token}>{t(`marketing_automation.studio.var.${token.slice(2, -2)}`, token.slice(2, -2))}</option>
        ))}
        <option value='{{customer.displayName | default: "there"}}'>{t('marketing_automation.studio.variableDefault', 'Name, or “there”')}</option>
      </select>
    </label>
  )
}

function insertInto(block: EmailBlock, token: string, onChange: (patch: Record<string, unknown>) => void) {
  if (block.type === 'heading' || block.type === 'text') onChange({ text: `${block.text}${token}` })
  else if (block.type === 'button') onChange({ label: `${block.label}${token}` })
  else if (block.type === 'footer') onChange({ unsubscribeLabel: block.unsubscribeLabel.includes('{{') ? block.unsubscribeLabel : `${block.unsubscribeLabel} ${token}` })
}

function ImageFields({
  block,
  hasAttachments,
  onChange,
}: {
  block: Extract<EmailBlock, { type: 'image' }>
  hasAttachments: boolean
  onChange: (patch: Record<string, unknown>) => void
}) {
  const t = useT()
  const [hint, setHint] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const send = (file: File) => {
    setBusy(true)
    void uploadAttachment(file).then((url) => {
      setBusy(false)
      if (url) onChange({ src: url })
      else setHint(true)
    })
  }
  return (
    <>
      {block.src ? <img src={block.src} alt={block.alt} className="max-h-24 rounded-md border border-border" /> : null}
      {hasAttachments ? (
        <ImageUpload
          src={block.src || null}
          alt={block.alt}
          kind="company"
          minWidth={1}
          minHeight={1}
          heading={busy ? t('marketing_automation.studio.uploading', 'Uploading…') : t('marketing_automation.studio.dropImage', 'Drop an image, or choose a file')}
          onChange={(file) => { if (file) send(file); else onChange({ src: '' }) }}
        />
      ) : null}
      <Input value={block.src} aria-label={t('marketing_automation.studio.field.url', 'URL')} placeholder={t('marketing_automation.studio.field.url', 'URL')} onChange={(event) => onChange({ src: event.target.value })} />
      <Input value={block.alt} aria-label={t('marketing_automation.studio.field.alt', 'Alt text')} onChange={(event) => onChange({ alt: event.target.value })} />
      {hint || !hasAttachments ? (
        <p className="text-xs text-muted-foreground">{t('marketing_automation.studio.uploadFallback', 'Paste an image URL. File upload is not available here.')}</p>
      ) : null}
    </>
  )
}

function StyleControls({
  style,
  swatches,
  onChange,
}: {
  style?: EmailStyleOverrides
  swatches: ReturnType<typeof swatchesFromBrand>
  onChange: (style: EmailStyleOverrides) => void
}) {
  const t = useT()
  const current = style ?? {}
  const patch = (next: Partial<EmailStyleOverrides>) => onChange({ ...current, ...next })
  return (
    <div className="space-y-2 border-t border-border pt-2">
      <SegmentedControl value={current.align ?? 'left'} onValueChange={(align) => patch({ align: align as 'left' | 'center' | 'right' })} aria-label={t('marketing_automation.studio.style.align', 'Alignment')}>
        <SegmentedControlItem value="left" aria-label={t('marketing_automation.studio.style.left', 'Left')}><AlignLeft className="h-4 w-4" /></SegmentedControlItem>
        <SegmentedControlItem value="center" aria-label={t('marketing_automation.studio.style.center', 'Center')}><AlignCenter className="h-4 w-4" /></SegmentedControlItem>
        <SegmentedControlItem value="right" aria-label={t('marketing_automation.studio.style.right', 'Right')}><AlignRight className="h-4 w-4" /></SegmentedControlItem>
      </SegmentedControl>
      <ColorPickerField label={t('marketing_automation.studio.style.text', 'Text color')} value={current.textColor ?? '#111827'} swatches={swatches} onChange={(textColor) => patch({ textColor })} />
      <ColorPickerField label={t('marketing_automation.studio.style.background', 'Background')} value={current.backgroundColor ?? '#ffffff'} swatches={swatches} onChange={(backgroundColor) => patch({ backgroundColor })} />
      <RangeField label={t('marketing_automation.studio.style.padding', 'Padding')} min={0} max={64} value={current.paddingPx ?? 8} onChange={(paddingPx) => patch({ paddingPx })} />
      <RangeField label={t('marketing_automation.studio.style.radius', 'Corner radius')} min={0} max={32} value={current.borderRadiusPx ?? 4} onChange={(borderRadiusPx) => patch({ borderRadiusPx })} />
      <RangeField label={t('marketing_automation.studio.style.size', 'Font size')} min={12} max={40} value={current.fontSizePx ?? 16} onChange={(fontSizePx) => patch({ fontSizePx })} />
      <label className="block text-xs text-muted-foreground">
        {t('marketing_automation.studio.style.font', 'Font')}
        <select className="mt-1 w-full rounded-md border border-border bg-card px-2 py-1 text-sm text-foreground" value={current.fontFamily ?? ''} onChange={(event) => patch({ fontFamily: event.target.value || undefined })}>
          <option value="">{t('marketing_automation.studio.style.fontInherit', 'Brand kit font')}</option>
          {HEADING_FONTS.map((font) => (
            <option key={font} value={font} style={{ fontFamily: font }}>{font}</option>
          ))}
        </select>
      </label>
    </div>
  )
}

function RangeField({ label, min, max, value, onChange }: { label: string; min: number; max: number; value: number; onChange: (value: number) => void }) {
  return (
    <label className="block text-xs text-muted-foreground">
      {label}
      <span className="mt-1 flex items-center gap-2">
        <Slider className="flex-1" aria-label={label} min={min} max={max} value={[value]} onValueChange={(next) => onChange(next[0] ?? min)} />
        <CounterInput aria-label={`${label} px`} min={min} max={max} value={value} onChange={(next) => onChange(next ?? min)} />
      </span>
    </label>
  )
}

function ProductFields({
  block,
  hasCatalog,
  onChange,
}: {
  block: Extract<EmailBlock, { type: 'product_card' }>
  hasCatalog: boolean
  onChange: (patch: Record<string, unknown>) => void
}) {
  const t = useT()
  return (
    <>
      {hasCatalog ? (
        <ProductCombobox onPick={(product) => onChange({
          productId: product.id,
          title: product.title,
          priceText: product.priceText || block.priceText,
          imageUrl: product.imageUrl,
          ctaUrl: product.ctaUrl || block.ctaUrl,
        })} />
      ) : (
        <p className="text-xs text-muted-foreground">{t('marketing_automation.studio.productManual', 'No product catalog is connected. Fill the card in by hand.')}</p>
      )}
      {!hasCatalog ? (
        <>
          <Input value={block.title} aria-label={t('marketing_automation.studio.field.title', 'Title')} onChange={(event) => onChange({ title: event.target.value })} />
          <Input value={block.priceText} aria-label={t('marketing_automation.studio.field.price', 'Price')} onChange={(event) => onChange({ priceText: event.target.value })} />
          <Input value={block.imageUrl ?? ''} aria-label={t('marketing_automation.studio.field.image', 'Image URL')} onChange={(event) => onChange({ imageUrl: event.target.value })} />
          <Input value={block.ctaUrl} aria-label={t('marketing_automation.studio.field.url', 'URL')} onChange={(event) => onChange({ ctaUrl: event.target.value })} />
        </>
      ) : null}
      <Input value={block.ctaLabel} aria-label={t('marketing_automation.studio.field.cta', 'Button label')} onChange={(event) => onChange({ ctaLabel: event.target.value })} />
      {block.productId ? (
        <div className="space-y-2 rounded-md border border-border p-2">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={block.stockGuardrail?.enabled !== false} onChange={(event) => onChange({ stockGuardrail: { enabled: event.target.checked, onOutOfStock: block.stockGuardrail?.onOutOfStock ?? 'hide', substituteRule: block.stockGuardrail?.substituteRule ?? 'relations', lowStockBadge: block.stockGuardrail?.lowStockBadge ?? { enabled: true, threshold: 5, label: 'Last items in stock', tone: 'warning' } } })} />
            {t('marketing_automation.stockGuardrail.enabled', 'Live WMS stock guardrail')}
          </label>
          <select className="w-full rounded-md border border-border bg-card px-2 py-1 text-sm" value={block.stockGuardrail?.onOutOfStock ?? 'hide'} onChange={(event) => onChange({ stockGuardrail: { ...(block.stockGuardrail ?? { enabled: true }), enabled: true, onOutOfStock: event.target.value as 'hide' | 'substitute' | 'skip_email' } })}>
            <option value="hide">{t('marketing_automation.stockGuardrail.hide', 'Hide this product card')}</option>
            <option value="substitute">{t('marketing_automation.stockGuardrail.substitute', 'Substitute an available product')}</option>
            <option value="skip_email">{t('marketing_automation.stockGuardrail.skip', 'Skip the whole email')}</option>
          </select>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">{t('marketing_automation.stockGuardrail.needProduct', 'Pick a catalog product to enable stock protection.')}</p>
      )}
    </>
  )
}
