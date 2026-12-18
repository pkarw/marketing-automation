export function claimWaitStatus(current, next) {
    return current === 'waiting' ? next : current;
}
