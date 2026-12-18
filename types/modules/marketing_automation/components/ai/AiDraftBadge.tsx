'use client';
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { useT } from "@open-mercato/shared/lib/i18n/context";
/** Shown while an agent-written record has not been reviewed by a person. */
export function AiDraftBadge({ origin, reviewedAt, }: {
    origin?: 'ai' | 'mcp' | null;
    reviewedAt?: string | null;
}) {
    const t = useT();
    if (!origin || reviewedAt)
        return null;
    return (<StatusBadge variant="warning">
      {origin === 'mcp'
            ? t('marketing_automation.ai.badge.mcp', 'MCP draft')
            : t('marketing_automation.ai.badge.ai', 'AI draft')}
    </StatusBadge>);
}
