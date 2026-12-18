'use client'

import * as React from 'react'
import { PRESET_COLORS, normalizeHex, type ColorSwatch } from '../../lib/email/color'

/**
 * A color chosen by eye.
 *
 * The swatch opens a panel: a native color input, one-click brand colors, a short preset row,
 * and hex only as a second way in. The hex box never replaces the picker.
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
  const [open, setOpen] = React.useState(false)
  const [hex, setHex] = React.useState(value)
  const shown = normalizeHex(value) ?? '#111827'
  React.useEffect(() => { setHex(value) }, [value])

  const commit = (next: string) => {
    const normalized = normalizeHex(next)
    if (!normalized) return
    onChange(normalized)
    setHex(normalized)
  }

  return (
    <div className="relative">
      <button
        type="button"
        className="flex w-full items-center gap-2 rounded-md border border-border bg-card px-2 py-1.5 text-left text-sm text-foreground"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false)
        }}
      >
        <span className="h-6 w-6 shrink-0 rounded-md border border-border" style={{ background: shown }} />
        <span className="truncate">{label}</span>
      </button>
      {open ? (
        <div className="absolute z-20 mt-1 w-full rounded-md border border-border bg-card p-3 shadow-lg" role="dialog" aria-label={label}>
          <input
            type="color"
            aria-label={label}
            className="h-10 w-full cursor-pointer rounded-md border border-border bg-card"
            value={shown}
            onChange={(event) => commit(event.target.value)}
          />
          {swatches.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1" role="listbox" aria-label={label}>
              {swatches.map((swatch) => (
                <button
                  key={swatch.id}
                  type="button"
                  role="option"
                  aria-label={swatch.label}
                  aria-selected={normalizeHex(swatch.value) === shown}
                  className="h-6 w-6 rounded-md border border-border"
                  style={{ background: swatch.value }}
                  onClick={() => commit(swatch.value)}
                />
              ))}
            </div>
          ) : null}
          <div className="mt-2 flex flex-wrap gap-1">
            {PRESET_COLORS.map((preset) => (
              <button
                key={preset}
                type="button"
                aria-label={preset}
                className="h-5 w-5 rounded-sm border border-border"
                style={{ background: preset }}
                onClick={() => commit(preset)}
              />
            ))}
          </div>
          <input
            className="mt-2 w-full rounded-md border border-border bg-card px-2 py-1 text-xs text-foreground"
            value={hex}
            aria-label={`${label} hex`}
            onChange={(event) => {
              setHex(event.target.value)
              const normalized = normalizeHex(event.target.value)
              if (normalized) onChange(normalized)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') commit(hex)
              if (event.key === 'Escape') setOpen(false)
            }}
          />
        </div>
      ) : null}
    </div>
  )
}
