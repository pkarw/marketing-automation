export function enqueuePreview(context, componentId, payload) {
    context.uiParts?.enqueue({ componentId, payload });
}
export function markdownFallback(title, reviewUrl, lines) {
    return [`## ${title}`, ...lines, '', `Review: ${reviewUrl}`, '', 'This is a draft. A person must publish or send it.'].join('\n');
}
