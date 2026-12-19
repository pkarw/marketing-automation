import type { MarketingToolContext } from '../../ai-tools/types.js'

export function enqueuePreview(
  context: MarketingToolContext,
  componentId: string,
  payload: Record<string, unknown>,
): void {
  context.uiParts?.enqueue({ componentId, payload })
}

export function markdownFallback(title: string, reviewUrl: string, lines: string[]): string {
  return [`## ${title}`, ...lines, '', `Review: ${reviewUrl}`, '', 'This is a draft. A person must publish or send it.'].join('\n')
}
