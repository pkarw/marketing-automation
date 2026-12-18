import type { AwilixContainer } from "awilix";
/** Tenant default for "pause promotional sends while an open deal exists". Off until somebody turns it on. */
export const PAUSE_ON_OPEN_DEAL_CONFIG = 'pauseOnOpenDeal';
type ModuleConfigLike = {
    getValue<T = unknown>(moduleId: string, name: string, options?: {
        defaultValue?: T | null;
        scope?: {
            tenantId?: string | null;
            organizationId?: string | null;
        };
    }): Promise<T | null>;
};
/**
 * A campaign or broadcast that set the flag wins. Otherwise the tenant default applies, and that
 * default is false: existing installations keep sending.
 */
export async function resolvePauseOnOpenDeal(container: AwilixContainer, scope: {
    tenantId: string;
    organizationId: string;
}, explicit: boolean | undefined): Promise<boolean> {
    if (typeof explicit === 'boolean')
        return explicit;
    try {
        const service = container.resolve<ModuleConfigLike>('moduleConfigService');
        const value = await service.getValue<boolean>('marketing_automation', PAUSE_ON_OPEN_DEAL_CONFIG, { defaultValue: false, scope });
        return value === true;
    }
    catch {
        return false;
    }
}
