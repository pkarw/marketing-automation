/** Client-safe secret masking. Never import encryption helpers from this file. */
export function maskSecret(value: string | null | undefined): string | null {
    if (!value)
        return null;
    const trimmed = value.trim();
    if (!trimmed)
        return null;
    const tail = trimmed.slice(-4);
    return `••••${tail}`;
}
export function maskUrl(value: string | null | undefined): string | null {
    if (!value)
        return null;
    try {
        const url = new URL(value);
        const tail = value.slice(-4);
        return `${url.protocol}//${url.host}/••••${tail}`;
    }
    catch {
        return maskSecret(value);
    }
}
