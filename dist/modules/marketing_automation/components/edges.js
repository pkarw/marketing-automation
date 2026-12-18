'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath } from "@xyflow/react";
import { Plus } from "lucide-react";
import { useT } from "@open-mercato/shared/lib/i18n/context";
export function InsertableEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, markerEnd, }) {
    const t = useT();
    const [path, labelX, labelY] = getSmoothStepPath({
        sourceX,
        sourceY,
        targetX,
        targetY,
        sourcePosition,
        targetPosition,
        borderRadius: 16,
    });
    const share = typeof data?.variantShare === 'number' ? `${Math.round(data.variantShare * 100)}%` : null;
    const variantText = data?.variantLabel
        ? `${data.variantLabel}${share ? ` · ${share}` : ''}`
        : data?.variantKey
            ? `${t('marketing_automation.canvas.variant.letter', 'Variant {letter}').replace('{letter}', data.variantKey.toUpperCase())}${share ? ` · ${share}` : ''}`
            : null;
    return (_jsxs(_Fragment, { children: [_jsx(BaseEdge, { id: id, path: path, markerEnd: markerEnd }), _jsx(EdgeLabelRenderer, { children: _jsxs("div", { className: "nodrag nopan pointer-events-auto absolute", style: { transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }, children: [variantText ? (_jsxs("div", { className: "mb-1 max-w-56 truncate rounded-full border border-border bg-card px-2 py-0.5 text-xs text-foreground shadow-sm", title: variantText, children: [variantText, data?.isWinner ? ' 🏆' : ''] })) : null, data?.insert ? (_jsx("button", { type: "button", "data-insert": "true", className: "flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm", title: t('marketing_automation.canvas.insert', 'Add a step here'), onClick: (event) => {
                                event.stopPropagation();
                                const target = data.insert;
                                if (!target)
                                    return;
                                window.dispatchEvent(new CustomEvent('marketing-canvas-insert', { detail: target }));
                            }, children: _jsx(Plus, { className: "h-3.5 w-3.5" }) })) : null] }) })] }));
}
export const campaignEdgeTypes = { insertable: InsertableEdge };
