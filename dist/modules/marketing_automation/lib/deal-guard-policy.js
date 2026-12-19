/** Tenant default for "pause promotional sends while an open deal exists". Off until somebody turns it on. */
export const PAUSE_ON_OPEN_DEAL_CONFIG = 'pauseOnOpenDeal';
/**
 * A campaign or broadcast that set the flag wins. Otherwise the tenant default applies, and that
 * default is false: existing installations keep sending.
 */
export async function resolvePauseOnOpenDeal(container, scope, explicit) {
    if (typeof explicit === 'boolean')
        return explicit;
    try {
        const service = container.resolve('moduleConfigService');
        const value = await service.getValue('marketing_automation', PAUSE_ON_OPEN_DEAL_CONFIG, { defaultValue: false, scope });
        return value === true;
    }
    catch {
        return false;
    }
}
