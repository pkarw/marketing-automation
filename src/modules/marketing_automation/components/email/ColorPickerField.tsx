'use client'

import * as React from 'react'
import { ColorPicker } from '@open-mercato/ui/primitives/color-picker'
import { normalizeHex, type ColorSwatch } from '../../lib/email/color'

/**
 * Brand and block colors.
 *
 * The swatch and popover come from the Open Mercato color picker. Hex stays visible beside the
 * name, and brand colors are the one-click row.
 */
export function ColorPickerField({
  label,
  value,
  onChange,
  swatches = [],
}: {
  label: string
  value: string
  onChange: (value: string) => void
  swatches?: ColorSwatch[]
}) {
  const shown = normalizeHex(value) ?? '#111827'
  const palette = swatches.map((swatch) => normalizeHex(swatch.value)).filter((item): item is string => Boolean(item))
  return (
    <div className="flex items-center gap-2">
      <ColorPicker
        aria-label={label}
        value={shown}
        swatches={palette.length > 0 ? palette : undefined}
        onChange={(next) => {
          const normalized = normalizeHex(next)
          if (normalized) onChange(normalized)
        }}
      />
      <span className="min-w-0 flex-1 truncate text-sm text-foreground">{label}</span>
      <span className="font-mono text-xs text-muted-foreground">{shown}</span>
    </div>
  )
}
