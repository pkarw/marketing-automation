import type { EmailBlock } from "./schema.js";
import { decideStockGuardrail, type AvailabilitySnapshot, type GuardrailDecision } from "../engine/stock-guardrail.js";
export type StockSimulatorMode = 'in_stock' | 'low_stock' | 'out_of_stock';
export function availabilityForSimulator(mode: StockSimulatorMode, threshold = 5): AvailabilitySnapshot {
    if (mode === 'out_of_stock')
        return { state: 'out_of_stock', availableQuantity: 0, canFulfil: false };
    if (mode === 'low_stock')
        return { state: 'low_stock', availableQuantity: Math.max(1, threshold), canFulfil: true };
    return { state: 'in_stock', availableQuantity: Math.max(threshold + 10, 20), canFulfil: true };
}
export function previewStockGuardrail(block: Extract<EmailBlock, {
    type: 'product_card';
}>, mode: StockSimulatorMode): GuardrailDecision {
    const threshold = block.stockGuardrail?.lowStockBadge?.threshold ?? 5;
    return decideStockGuardrail(block, availabilityForSimulator(mode, threshold), []);
}
