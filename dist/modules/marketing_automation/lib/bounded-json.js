import { NextResponse } from "next/server";
import { readBoundedBody } from "./inbound.js";
/** Public and webhook JSON bodies are capped at 64 KiB, matching the audit plan. */
export const PUBLIC_JSON_BODY_BYTES = 64 * 1024;
export async function readBoundedJson(req, limit = PUBLIC_JSON_BODY_BYTES) {
    const raw = await readBoundedBody(req, limit);
    if (!raw.ok) {
        return { ok: false, response: NextResponse.json({ error: 'Payload too large' }, { status: 413 }) };
    }
    if (!raw.text.trim())
        return { ok: true, value: null };
    try {
        return { ok: true, value: JSON.parse(raw.text) };
    }
    catch {
        return { ok: false, response: NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 }) };
    }
}
export async function readBoundedText(req, limit = PUBLIC_JSON_BODY_BYTES) {
    const raw = await readBoundedBody(req, limit);
    if (!raw.ok) {
        return { ok: false, response: NextResponse.json({ error: 'Payload too large' }, { status: 413 }) };
    }
    return { ok: true, text: raw.text };
}
