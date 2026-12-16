import { asScopedService, defineProcessDiRegistrar } from "@open-mercato/shared/lib/di/process-registrar";
import { createMarketingAutomationPrivacyHandler } from "./lib/privacy.js";
export function register(container) {
    container.register({
        marketingAutomationPrivacyHandler: asScopedService((scope) => createMarketingAutomationPrivacyHandler(scope.resolve('em'))),
    });
}
defineProcessDiRegistrar(register);
