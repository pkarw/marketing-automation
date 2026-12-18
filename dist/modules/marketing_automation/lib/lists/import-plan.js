import { createHash } from "node:crypto";
import { parseCsv } from "../engine/csv.js";
const HEADER_ALIASES = {
    email: 'email',
    'e-mail': 'email',
    'adres e-mail': 'email',
    'adres email': 'email',
    imie: 'firstName',
    'imię': 'firstName',
    firstname: 'firstName',
    first_name: 'firstName',
    nazwisko: 'lastName',
    lastname: 'lastName',
    last_name: 'lastName',
    telefon: 'phone',
    phone: 'phone',
    firma: 'company',
    company: 'company',
};
export function emailHash(email) {
    return createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}
export function planCsvImport(raw, mapping) {
    const table = parseCsv(raw);
    const headers = table.headers;
    const resolved = headers.map((header, index) => {
        const override = mapping?.[header] ?? mapping?.[String(index)];
        if (override === 'skip')
            return null;
        if (override)
            return override;
        return HEADER_ALIASES[header.trim().toLowerCase()] ?? null;
    });
    const rows = table.rows.map((cells, index) => {
        const record = {};
        resolved.forEach((field, column) => {
            if (!field)
                return;
            record[field] = (cells[column] ?? '').trim();
        });
        const email = (record.email ?? '').trim().toLowerCase();
        const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
        return {
            line: index + 2,
            email,
            hash: valid ? emailHash(email) : '',
            firstName: record.firstName || null,
            lastName: record.lastName || null,
            company: record.company || null,
            phone: record.phone || null,
            error: valid ? null : 'invalid_email',
        };
    });
    return { headers, rows, errors: rows.filter((row) => row.error).length };
}
