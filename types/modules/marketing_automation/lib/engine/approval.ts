/**
 * Campaign / form approval state machine.
 *
 * Light mode (the default) still lets a person publish a draft. Enterprise Review mode requires
 * a valid approval of the CURRENT revision. Any edit after Approved or In Review drops the
 * resource back to Draft so a signature cannot travel with a document it never saw.
 */
export type ApprovalStatus = 'draft' | 'in_review' | 'changes_requested' | 'approved' | 'published';
export type ApprovalTransition = 'submit' | 'approve' | 'request_changes' | 'withdraw' | 'publish' | 'edit';
export type ApprovalRecord = {
    status: ApprovalStatus;
    revisionId: string | null;
    submittedBy: string | null;
};
export function nextApprovalStatus(current: ApprovalStatus, transition: ApprovalTransition): ApprovalStatus | null {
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
export function editInvalidatesApproval(status: ApprovalStatus): boolean {
    return status === 'approved' || status === 'in_review' || status === 'published';
}
export function publishBlockedByReview(input: {
    enterpriseReview: boolean;
    status: ApprovalStatus;
    approvedRevisionId: string | null;
    currentRevisionId: string | null;
}): boolean {
    if (!input.enterpriseReview)
        return false;
    if (input.status !== 'approved')
        return true;
    if (!input.approvedRevisionId || !input.currentRevisionId)
        return true;
    return input.approvedRevisionId !== input.currentRevisionId;
}
export function authorMayApprove(input: {
    requireDifferentReviewer: boolean;
    submittedBy: string | null;
    reviewerId: string;
}): boolean {
    if (!input.requireDifferentReviewer)
        return true;
    if (!input.submittedBy)
        return true;
    return input.submittedBy !== input.reviewerId;
}
