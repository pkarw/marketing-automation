import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { readJsonSafe } from "../readJsonSafe.js";
/**
 * Open Mercato attachments upload.
 *
 * `POST /api/attachments` expects multipart form-data with `entityId`, `recordId` and `file`.
 * A library upload uses entity `attachments:library` and a fresh record id, which is how the
 * core library itself uploads a file that is not yet attached to another record. The response
 * is `{ ok: true, item: { url } }` where `url` is `/api/attachments/file/<id>`.
 *
 * Any failure returns null. The editor keeps the URL field.
 */
const LIBRARY_ENTITY_ID = 'attachments:library';
export async function uploadAttachment(file: File): Promise<string | null> {
    try {
        const body = new FormData();
        body.set('entityId', LIBRARY_ENTITY_ID);
        body.set('recordId', crypto.randomUUID());
        body.set('file', file);
        const result = await apiCall<{
            item?: {
                url?: string;
            };
            url?: string;
        }>('/api/attachments', { method: 'POST', body });
        const payload = result.result ?? await readJsonSafe<{
            item?: {
                url?: string;
            };
            url?: string;
        }>(result.response);
        if (!result.ok || !payload)
            return null;
        const url = payload.item?.url || payload.url;
        if (!url)
            return null;
        if (url.startsWith('http://') || url.startsWith('https://')) {
            try {
                const parsed = new URL(url);
                if (parsed.pathname.startsWith('/api/attachments/file/'))
                    return parsed.pathname;
            }
            catch {
                return url;
            }
        }
        return url;
    }
    catch {
        return null;
    }
}
