import { NextResponse } from "next/server";
import { readBoundedBody } from "./inbound.js";
/** Public and webhook JSON bodies are capped at 64 KiB, matching the audit plan. */
export const PUBLIC_JSON_BODY_BYTES = 64 * 1024;
export async function readBoundedJson(req: {
    headers: {
        get(name: string): string | null;
    };
    body: ReadableStream<Uint8Array> | null;
}, limit: number = PUBLIC_JSON_BODY_BYTES): Promise<{
    ok: true;
    value: unknown;
} | {
    ok: false;
    response: NextResponse;
}> {
    const raw = await readBoundedBody(req, limit);
    if (!raw.ok) {
        return { ok: false, response: NextResponse.json({ error: 'Payload too large' }, { status: 413 }) };
    }
    if (!raw.text.trim())
        return { ok: true, value: null };
    try {
        return { ok: true, value: JSON.parse(raw.text) as unknown };
    }
    catch {
        return { ok: false, response: NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 }) };
    }
}
export async function readBoundedText(req: {
    headers: {
        get(name: string): string | null;
    };
    body: ReadableStream<Uint8Array> | null;
}, limit: number = PUBLIC_JSON_BODY_BYTES): Promise<{
    ok: true;
    text: string;
} | {
    ok: false;
    response: NextResponse;
}> {
    const raw = await readBoundedBody(req, limit);
    if (!raw.ok) {
        return { ok: false, response: NextResponse.json({ error: 'Payload too large' }, { status: 413 }) };
    }
    return { ok: true, text: raw.text };
}
