/**
 * A small RFC-4180 reader.
 *
 * Handles a leading UTF-8 BOM, quoted fields, escaped quotes, and both comma and semicolon
 * separators (the separator is the one that appears more often on the header line). No dependency:
 * a marketing import should not grow a parser we cannot see.
 */
export type CsvTable = {
    headers: string[];
    rows: string[][];
};
export function parseCsv(raw: string): CsvTable {
    const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw.replace(/^\uFEFF/, '');
    const records = splitRecords(text);
    const filled = records.filter((record) => record.some((cell) => cell.trim().length > 0));
    if (filled.length === 0)
        return { headers: [], rows: [] };
    const headerLine = firstPhysicalLine(text);
    const delimiter = detectDelimiter(headerLine);
    const headers = splitLine(filled[0].join('\n'), delimiter).map((cell) => cell.trim());
    // Re-parse with the detected delimiter so quoted commas stay inside a field.
    const parsed = parseWithDelimiter(text, delimiter);
    return {
        headers: parsed[0]?.map((cell) => cell.trim()) ?? headers,
        rows: parsed.slice(1).filter((row) => row.some((cell) => cell.trim().length > 0)),
    };
}
function firstPhysicalLine(text: string): string {
    const end = text.search(/\r?\n/);
    return end === -1 ? text : text.slice(0, end);
}
function detectDelimiter(headerLine: string): ',' | ';' {
    const commas = countUnquoted(headerLine, ',');
    const semis = countUnquoted(headerLine, ';');
    return semis > commas ? ';' : ',';
}
function countUnquoted(line: string, char: ',' | ';'): number {
    let count = 0;
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
        const current = line[i];
        if (current === '"') {
            if (quoted && line[i + 1] === '"') {
                i += 1;
                continue;
            }
            quoted = !quoted;
            continue;
        }
        if (!quoted && current === char)
            count += 1;
    }
    return count;
}
function splitRecords(text: string): string[][] {
    return parseWithDelimiter(text, ',');
}
function parseWithDelimiter(text: string, delimiter: ',' | ';'): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < text.length; i += 1) {
        const current = text[i];
        if (quoted) {
            if (current === '"') {
                if (text[i + 1] === '"') {
                    cell += '"';
                    i += 1;
                }
                else {
                    quoted = false;
                }
            }
            else {
                cell += current;
            }
            continue;
        }
        if (current === '"') {
            quoted = true;
            continue;
        }
        if (current === delimiter) {
            row.push(cell);
            cell = '';
            continue;
        }
        if (current === '\n' || current === '\r') {
            if (current === '\r' && text[i + 1] === '\n')
                i += 1;
            row.push(cell);
            rows.push(row);
            row = [];
            cell = '';
            continue;
        }
        cell += current;
    }
    if (cell.length > 0 || row.length > 0) {
        row.push(cell);
        rows.push(row);
    }
    return rows;
}
function splitLine(line: string, delimiter: ',' | ';'): string[] {
    const parsed = parseWithDelimiter(line, delimiter);
    return parsed[0] ?? [];
}
