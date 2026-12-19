export function nextApprovalStatus(current, transition) {
    if (transition === 'edit') {
        if (current === 'approved' || current === 'in_review' || current === 'published')
            return 'draft';
        if (current === 'changes_requested')
            return 'draft';
        return current;
    }
    if (transition === 'submit' && (current === 'draft' || current === 'changes_requested'))
        return 'in_review';
    if (transition === 'approve' && current === 'in_review')
        return 'approved';
    if (transition === 'request_changes' && current === 'in_review')
        return 'changes_requested';
    if (transition === 'withdraw' && current === 'in_review')
        return 'draft';
    if (transition === 'publish' && (current === 'approved' || current === 'draft'))
        return 'published';
    return null;
}
export function editInvalidatesApproval(status) {
    return status === 'approved' || status === 'in_review' || status === 'published';
}
export function publishBlockedByReview(input) {
    if (!input.enterpriseReview)
        return false;
    if (input.status !== 'approved')
        return true;
    if (!input.approvedRevisionId || !input.currentRevisionId)
        return true;
    return input.approvedRevisionId !== input.currentRevisionId;
}
export function authorMayApprove(input) {
    if (!input.requireDifferentReviewer)
        return true;
    if (!input.submittedBy)
        return true;
    return input.submittedBy !== input.reviewerId;
}
