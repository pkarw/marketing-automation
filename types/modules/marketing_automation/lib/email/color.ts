const HEX = /^#?([0-9a-fA-F]{6})$/;
/** A 6-digit hex, or null when the text is not a color. */
export function normalizeHex(value: string): string | null {
    const match = HEX.exec(value.trim());
    return match ? `#${match[1].toLowerCase()}` : null;
}
export const PRESET_COLORS = [
    '#111827', '#1f2937', '#ffffff', '#f3f4f6', '#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#db2777',
] as const;
export type ColorSwatch = {
    id: string;
    label: string;
    value: string;
};
export function swatchesFromBrand(colors: {
    primary: string;
    secondary: string;
    background: string;
    surface: string;
    text: string;
    mutedText: string;
    link?: string;
}): ColorSwatch[] {
    return [
        { id: 'primary', label: 'primary', value: colors.primary },
        { id: 'secondary', label: 'secondary', value: colors.secondary },
        { id: 'text', label: 'text', value: colors.text },
        { id: 'background', label: 'background', value: colors.background },
        { id: 'surface', label: 'surface', value: colors.surface },
        { id: 'mutedText', label: 'muted', value: colors.mutedText },
        { id: 'link', label: 'link', value: colors.link || colors.primary },
    ];
}
