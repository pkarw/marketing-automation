function channel(value: number): number {
    const ratio = value / 255;
    return ratio <= 0.03928 ? ratio / 12.92 : ((ratio + 0.055) / 1.055) ** 2.4;
}
function parseHex(input: string): [
    number,
    number,
    number
] | null {
    const hex = input.trim().replace(/^#/, '');
    if (!/^[0-9a-fA-F]{6}$/.test(hex))
        return null;
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
}
/** WCAG relative contrast. Null when either color is not a 6-digit hex. */
export function contrastRatio(foreground: string, background: string): number | null {
    const fg = parseHex(foreground);
    const bg = parseHex(background);
    if (!fg || !bg)
        return null;
    const luminance = (rgb: [
        number,
        number,
        number
    ]) => 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
    const lighter = Math.max(luminance(fg), luminance(bg));
    const darker = Math.min(luminance(fg), luminance(bg));
    return (lighter + 0.05) / (darker + 0.05);
}
/** AA is 4.5:1 for body text and 3:1 for large text or a button. */
export function meetsWcagAa(ratio: number | null, large = false): boolean {
    if (ratio === null)
        return false;
    return ratio >= (large ? 3 : 4.5);
}
