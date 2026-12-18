'use client';
import { jsx as _jsx } from "react/jsx-runtime";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { useT } from "@open-mercato/shared/lib/i18n/context";
/** Shown while an agent-written record has not been reviewed by a person. */
export function AiDraftBadge({ origin, reviewedAt, }) {
    const t = useT();
    if (!origin || reviewedAt)
        return null;
    return (_jsx(StatusBadge, { variant: "warning", children: origin === 'mcp'
            ? t('marketing_automation.ai.badge.mcp', 'MCP draft')
            : t('marketing_automation.ai.badge.ai', 'AI draft') }));
}
