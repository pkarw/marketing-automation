const HEALTH_TIMEOUT_MS = 10000;
export async function fetchWithTimeout(url, init = {}, timeoutMs = HEALTH_TIMEOUT_MS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, { ...init, signal: controller.signal, redirect: 'manual' });
    }
    finally {
        clearTimeout(timer);
    }
}
export async function readSnippet(response, max = 240) {
    const text = await response.text().catch(() => '');
    return text.slice(0, max);
}
