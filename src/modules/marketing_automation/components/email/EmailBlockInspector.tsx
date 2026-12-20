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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@open-mercato/ui/primitives/select'
import { CheckboxField } from '@open-mercato/ui/primitives/checkbox-field'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { COPY_PLACEHOLDERS } from '../../lib/interpolate'
import { uploadAttachment } from './upload-attachment'
import { ColorPickerField } from './ColorPickerField'
import { ProductCombobox } from './ProductCombobox'
import { VisibilityPanel } from './VisibilityPanel'
import { MediaPickerDialog } from './MediaPickerDialog'
import { CART_SUMMARY_DEFAULTS } from '../../lib/engine/cart-summary'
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
      {block.type === 'coupon_code' ? (
        <>
          <SegmentedControl value={block.source} onValueChange={(source) => onChange({ source })}>
            <SegmentedControlItem value="journey_step">{t('marketing_automation.emailStudio.blocks.couponCode.journey', 'Code from journey step')}</SegmentedControlItem>
            <SegmentedControlItem value="static_code">{t('marketing_automation.emailStudio.blocks.couponCode.static', 'Fixed promotion code')}</SegmentedControlItem>
          </SegmentedControl>
          {block.source === 'static_code' ? (
            <Input value={block.staticCode ?? ''} onChange={(event) => onChange({ staticCode: event.target.value.toUpperCase() })} aria-label={t('marketing_automation.emailStudio.blocks.couponCode.static', 'Fixed promotion code')} />
          ) : null}
          <Input value={block.heading} onChange={(event) => onChange({ heading: event.target.value })} />
          <SegmentedControl value={block.frame} onValueChange={(frame) => onChange({ frame })}>
            <SegmentedControlItem value="dashed">{t('marketing_automation.emailStudio.blocks.couponCode.dashed', 'Dashed coupon')}</SegmentedControlItem>
            <SegmentedControlItem value="card">{t('marketing_automation.emailStudio.blocks.couponCode.card', 'Shadow card')}</SegmentedControlItem>
            <SegmentedControlItem value="bar">{t('marketing_automation.emailStudio.blocks.couponCode.bar', 'Minimal bar')}</SegmentedControlItem>
          </SegmentedControl>
        </>
      ) : null}
      {block.type === 'cart_summary' ? (
        <>
          <SegmentedControl value={block.layout} onValueChange={(layout) => onChange({ layout })}>
            <SegmentedControlItem value="list">{t('marketing_automation.emailStudio.blocks.cartSummary.list', 'Vertical list')}</SegmentedControlItem>
            <SegmentedControlItem value="grid">{t('marketing_automation.emailStudio.blocks.cartSummary.grid', 'Compact grid')}</SegmentedControlItem>
          </SegmentedControl>
          <CounterInput value={block.maxItems} min={1} max={8} onChange={(maxItems) => onChange({ maxItems })} />
          <CheckboxField checked={block.stockGuardrail?.enabled !== false} onCheckedChange={(checked) => onChange({ stockGuardrail: { ...(block.stockGuardrail ?? CART_SUMMARY_DEFAULTS.stockGuardrail), enabled: checked === true } })} label={t('marketing_automation.emailStudio.blocks.cartSummary.wms', 'Protect against warehouse shortages')} />
        </>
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
      <VisibilityPanel value={block.visibilityRule} onChange={(visibilityRule) => onChange({ visibilityRule })} />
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
    <div className="space-y-1">
      <div className="text-xs text-muted-foreground" data-tour="marketing_automation.studio.variable-picker">{t('marketing_automation.studio.variable', 'Variable')}</div>
      <Select onValueChange={(value) => { if (value) onInsert(value) }}>
        <SelectTrigger aria-label={t('marketing_automation.studio.variable', 'Variable')}>
          <SelectValue placeholder={t('marketing_automation.studio.variablePlaceholder', 'Insert a variable')} />
        </SelectTrigger>
        <SelectContent>
          {COPY_PLACEHOLDERS.map((token) => (
            <SelectItem key={token} value={token}>{t(`marketing_automation.studio.var.${token.slice(2, -2)}`, token.slice(2, -2))}</SelectItem>
          ))}
          <SelectItem value='{{customer.displayName | default: "there"}}'>{t('marketing_automation.studio.variableDefault', 'Name, or “there”')}</SelectItem>
        </SelectContent>
      </Select>
    </div>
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
  const [picker, setPicker] = React.useState(false)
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
      <Button type="button" variant="outline" size="sm" onClick={() => setPicker(true)}>{t('marketing_automation.mediaPicker.open', 'Choose from library')}</Button>
      <MediaPickerDialog open={picker} onOpenChange={setPicker} emailContext onPick={(item) => onChange({ src: item.url, alt: item.alt, attachmentId: item.attachmentId })} />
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
      <div className="space-y-1">
        <div className="text-xs text-muted-foreground">{t('marketing_automation.studio.style.font', 'Font')}</div>
        <Select value={current.fontFamily ?? '__inherit__'} onValueChange={(value) => patch({ fontFamily: value === '__inherit__' ? undefined : value })}>
          <SelectTrigger aria-label={t('marketing_automation.studio.style.font', 'Font')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__inherit__">{t('marketing_automation.studio.style.fontInherit', 'Brand kit font')}</SelectItem>
            {HEADING_FONTS.map((font) => (
              <SelectItem key={font} value={font}>{font}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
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
          <CheckboxField
            checked={block.stockGuardrail?.enabled !== false}
            onCheckedChange={(checked) => onChange({ stockGuardrail: { enabled: checked === true, onOutOfStock: block.stockGuardrail?.onOutOfStock ?? 'hide', substituteRule: block.stockGuardrail?.substituteRule ?? 'relations', lowStockBadge: block.stockGuardrail?.lowStockBadge ?? { enabled: true, threshold: 5, label: t('marketing_automation.stockGuardrail.defaultBadge', 'Last items in stock'), tone: 'warning' } } })}
            label={t('marketing_automation.stockGuardrail.enabled', 'Live WMS stock guardrail')}
          />
          <Select
            value={block.stockGuardrail?.onOutOfStock ?? 'hide'}
            onValueChange={(value) => onChange({ stockGuardrail: { ...(block.stockGuardrail ?? { enabled: true }), enabled: true, onOutOfStock: value as 'hide' | 'substitute' | 'skip_email', lowStockBadge: block.stockGuardrail?.lowStockBadge ?? { enabled: true, threshold: 5, label: t('marketing_automation.stockGuardrail.defaultBadge', 'Last items in stock'), tone: 'warning' } } })}
          >
            <SelectTrigger aria-label={t('marketing_automation.stockGuardrail.outOfStockAction', 'When out of stock')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="hide">{t('marketing_automation.stockGuardrail.hide', 'Hide this product card')}</SelectItem>
              <SelectItem value="substitute">{t('marketing_automation.stockGuardrail.substitute', 'Substitute an available product')}</SelectItem>
              <SelectItem value="skip_email">{t('marketing_automation.stockGuardrail.skip', 'Skip the whole email')}</SelectItem>
            </SelectContent>
          </Select>
          <CheckboxField
            checked={block.stockGuardrail?.lowStockBadge?.enabled !== false}
            onCheckedChange={(checked) => onChange({
              stockGuardrail: {
                enabled: true,
                onOutOfStock: block.stockGuardrail?.onOutOfStock ?? 'hide',
                substituteRule: block.stockGuardrail?.substituteRule ?? 'relations',
                lowStockBadge: {
                  enabled: checked === true,
                  threshold: block.stockGuardrail?.lowStockBadge?.threshold ?? 5,
                  label: block.stockGuardrail?.lowStockBadge?.label ?? t('marketing_automation.stockGuardrail.defaultBadge', 'Last items in stock'),
                  tone: block.stockGuardrail?.lowStockBadge?.tone ?? 'warning',
                },
              },
            })}
            label={t('marketing_automation.stockGuardrail.lowStockBadge', 'Show a low-stock badge')}
          />
          <Input
            type="number"
            min={1}
            max={100}
            value={block.stockGuardrail?.lowStockBadge?.threshold ?? 5}
            aria-label={t('marketing_automation.stockGuardrail.badgeThreshold', 'Low-stock badge threshold')}
            onChange={(event) => onChange({
              stockGuardrail: {
                enabled: true,
                onOutOfStock: block.stockGuardrail?.onOutOfStock ?? 'hide',
                substituteRule: block.stockGuardrail?.substituteRule ?? 'relations',
                lowStockBadge: {
                  enabled: block.stockGuardrail?.lowStockBadge?.enabled !== false,
                  threshold: Math.min(100, Math.max(1, Number(event.target.value) || 5)),
                  label: block.stockGuardrail?.lowStockBadge?.label ?? t('marketing_automation.stockGuardrail.defaultBadge', 'Last items in stock'),
                  tone: block.stockGuardrail?.lowStockBadge?.tone ?? 'warning',
                },
              },
            })}
          />
          <Input
            value={block.stockGuardrail?.lowStockBadge?.label ?? t('marketing_automation.stockGuardrail.defaultBadge', 'Last items in stock')}
            aria-label={t('marketing_automation.stockGuardrail.badgeLabel', 'Low-stock badge label')}
            onChange={(event) => onChange({
              stockGuardrail: {
                enabled: true,
                onOutOfStock: block.stockGuardrail?.onOutOfStock ?? 'hide',
                substituteRule: block.stockGuardrail?.substituteRule ?? 'relations',
                lowStockBadge: {
                  enabled: block.stockGuardrail?.lowStockBadge?.enabled !== false,
                  threshold: block.stockGuardrail?.lowStockBadge?.threshold ?? 5,
                  label: event.target.value,
                  tone: block.stockGuardrail?.lowStockBadge?.tone ?? 'warning',
                },
              },
            })}
          />
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">{t('marketing_automation.stockGuardrail.needProduct', 'Pick a catalog product to enable stock protection.')}</p>
      )}
    </>
  )
}
