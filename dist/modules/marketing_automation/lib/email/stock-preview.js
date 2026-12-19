import { decideStockGuardrail } from "../engine/stock-guardrail.js";
export function availabilityForSimulator(mode, threshold = 5) {
    if (mode === 'out_of_stock')
        return { state: 'out_of_stock', availableQuantity: 0, canFulfil: false };
    if (mode === 'low_stock')
        return { state: 'low_stock', availableQuantity: Math.max(1, threshold), canFulfil: true };
    return { state: 'in_stock', availableQuantity: Math.max(threshold + 10, 20), canFulfil: true };
}
export function previewStockGuardrail(block, mode) {
    const threshold = block.stockGuardrail?.lowStockBadge?.threshold ?? 5;
    return decideStockGuardrail(block, availabilityForSimulator(mode, threshold), []);
}
