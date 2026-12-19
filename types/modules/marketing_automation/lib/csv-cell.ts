/**
 * Quoting is not the only thing a CSV cell needs.
 *
 * Spreadsheet applications treat a cell that starts with `=`, `+`, `-`, `@`, tab or CR as a
 * formula. RFC 4180 quoting does nothing about that: the cell is a well-formed string that
 * Excel and Sheets both evaluate. Prefixing an apostrophe is the standard neutralization —
 * the cell displays unchanged and is never evaluated.
 *
 * Always quoted so a neutralized prefix cannot be stripped by a consumer that unquotes.
 */
const FORMULA_LEAD = /^[=+\-@\t\r]/;
export function csvCell(value: string | null | undefined): string {
    const raw = value ?? '';
    const text = FORMULA_LEAD.test(raw) ? `'${raw}` : raw;
    return `"${text.replace(/"/g, '""')}"`;
}
