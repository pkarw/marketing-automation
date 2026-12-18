'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { ColorPicker } from "@open-mercato/ui/primitives/color-picker";
import { normalizeHex } from "../../lib/email/color.js";
/**
 * Brand and block colors.
 *
 * The swatch and popover come from the Open Mercato color picker. Hex stays visible beside the
 * name, and brand colors are the one-click row.
 */
export function ColorPickerField({ label, value, onChange, swatches = [], }) {
    const shown = normalizeHex(value) ?? '#111827';
    const palette = swatches.map((swatch) => normalizeHex(swatch.value)).filter((item) => Boolean(item));
    return (_jsxs("div", { className: "flex items-center gap-2", children: [_jsx(ColorPicker, { "aria-label": label, value: shown, swatches: palette.length > 0 ? palette : undefined, onChange: (next) => {
                    const normalized = normalizeHex(next);
                    if (normalized)
                        onChange(normalized);
                } }), _jsx("span", { className: "min-w-0 flex-1 truncate text-sm text-foreground", children: label }), _jsx("span", { className: "font-mono text-xs text-muted-foreground", children: shown })] }));
}
