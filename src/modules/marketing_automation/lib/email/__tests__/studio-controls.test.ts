import { createElement } from 'react'

jest.mock('@open-mercato/ui/primitives/color-picker', () => ({
  ColorPicker: (props: { 'aria-label'?: string; value?: string }) => createElement('button', { 'aria-label': props['aria-label'], type: 'button' }, props.value),
}))
import { renderToStaticMarkup } from 'react-dom/server'
import { normalizeHex, swatchesFromBrand } from '../color'
import { substitutePreviewSamples } from '../preview-samples'
import { catalogProductFromRow } from '../../catalog/product-hit'
import { duplicateBlock } from '../document-edit'
import { ColorPickerField } from '../../../components/email/ColorPickerField'
import type { EmailSection } from '../schema'

describe('color picker values', () => {
  it('accepts a hex color and rejects prose', () => {
    expect(normalizeHex(' #AABBCC ')).toBe('#aabbcc')
    expect(normalizeHex('red')).toBeNull()
  })

  it('offers the brand colors, including link', () => {
    const swatches = swatchesFromBrand({
      primary: '#111111', secondary: '#222222', background: '#ffffff', surface: '#ffffff', text: '#000000', mutedText: '#666666', link: '#2563eb',
    })
    expect(swatches.map((swatch) => swatch.id)).toContain('link')
  })

  it('renders a labeled swatch button', () => {
    const html = renderToStaticMarkup(createElement(ColorPickerField, {
      label: 'Primary',
      value: '#111827',
      onChange: () => undefined,
      swatches: [{ id: 'primary', label: 'Primary', value: '#111827' }],
    }))
    expect(html).toContain('Primary')
    expect(html).toContain('#111827')
  })
})

describe('preview samples', () => {
  it('replaces merge tags with a sample person and links', () => {
    const html = substitutePreviewSamples('Hi {{customer.displayName}} <a href="{{unsubscribeUrl}}">x</a> {{firstName}}')
    expect(html).toContain('Ada Lovelace')
    expect(html).toContain('https://example.com/unsubscribe')
    expect(html).toContain('Ada')
    expect(html).not.toContain('{{')
  })
})

describe('catalog product rows', () => {
  it('reads title, sku, media and the resolved price', () => {
    const hit = catalogProductFromRow({
      id: 'p1',
      title: 'Boots',
      sku: 'B-1',
      default_media_url: 'https://cdn.example/boots.jpg',
      handle: 'boots',
      pricing: { unit_price_net: 89, currency_code: 'EUR' },
    })
    expect(hit).toMatchObject({
      id: 'p1',
      title: 'Boots',
      sku: 'B-1',
      imageUrl: 'https://cdn.example/boots.jpg',
      priceText: 'EUR 89',
      ctaUrl: '/products/boots',
    })
  })
})

describe('duplicating a canvas block', () => {
  it('inserts a copy with a new id after the original', () => {
    const sections: EmailSection[] = [{
      id: 's',
      layout: '100',
      columns: [{ id: 'c', widthPct: 100, blocks: [{ id: 'b', type: 'text', text: 'Hello' }] }],
    }]
    const next = duplicateBlock(sections, 'b')
    expect(next[0].columns[0].blocks).toHaveLength(2)
    expect(next[0].columns[0].blocks[1].id).not.toBe('b')
    expect(next[0].columns[0].blocks[1]).toMatchObject({ type: 'text', text: 'Hello' })
  })
})
