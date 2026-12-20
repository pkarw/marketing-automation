'use client';
let cached = 'unknown';
let inflight = null;
export function startGuidedTour(tourId, restart = false) {
    if (typeof window === 'undefined')
        return;
    window.dispatchEvent(new CustomEvent('om:guided-tours:start', { detail: { tourId, restart } }));
}
export function openGuidedToursDialog() {
    if (typeof window === 'undefined')
        return;
    window.dispatchEvent(new CustomEvent('om:guided-tours:open-dialog'));
}
export async function detectGuidedToursAvailability() {
    if (cached !== 'unknown')
        return cached;
    if (inflight)
        return inflight;
    inflight = (async () => {
        try {
            const response = await fetch('/api/guided_tours/config', { credentials: 'same-origin' });
            if (!response.ok) {
                cached = 'unavailable';
                return cached;
            }
            const { readJsonSafe } = await import("../components/readJsonSafe.js");
            const payload = await readJsonSafe(response);
            cached = payload?.enabled && payload.standalone?.enabled ? 'available' : 'unavailable';
            return cached;
        }
        catch {
            cached = 'unavailable';
            return cached;
        }
        finally {
            inflight = null;
        }
    })();
    return inflight;
}
export function resetGuidedToursAvailabilityCache() {
    cached = 'unknown';
}
