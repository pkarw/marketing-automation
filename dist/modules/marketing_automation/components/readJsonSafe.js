/**
 * Safe JSON reader for marketing UI fetch flows.
 *
 * Re-exports Open Mercato's `readJsonSafe` so a 502 HTML body, an empty 204, or a truncated
 * proxy response returns the fallback instead of throwing inside a click handler.
 */
export { readJsonSafe } from "@open-mercato/ui/backend/utils/serverErrors";
