'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { useReactFlow, useViewport } from "@xyflow/react";
import { Button } from "@open-mercato/ui/primitives/button";
import { useT } from "@open-mercato/shared/lib/i18n/context";
export function CanvasControlsBar({ minimap, onToggleMinimap, }) {
    const t = useT();
    const { zoomIn, zoomOut, fitView } = useReactFlow();
    const viewport = useViewport();
    const [help, setHelp] = React.useState(false);
    const percent = `${Math.round(viewport.zoom * 100)}%`;
    return (_jsxs("div", { className: "absolute bottom-3 left-3 z-10 flex items-center gap-1 rounded-md border border-border bg-card p-1 shadow-sm", children: [_jsx(Button, { type: "button", size: "sm", variant: "outline", onClick: () => void zoomOut(), "aria-label": t('marketing_automation.canvas.zoomOut', 'Zoom out'), children: "\u2212" }), _jsx("span", { className: "w-12 text-center text-xs text-foreground", children: percent }), _jsx(Button, { type: "button", size: "sm", variant: "outline", onClick: () => void zoomIn(), "aria-label": t('marketing_automation.canvas.zoomIn', 'Zoom in'), children: "+" }), _jsx(Button, { type: "button", size: "sm", variant: "outline", onClick: () => void fitView({ padding: 0.2 }), children: t('marketing_automation.canvas.fit', 'Fit') }), _jsx(Button, { type: "button", size: "sm", variant: minimap ? 'default' : 'outline', onClick: onToggleMinimap, children: t('marketing_automation.canvas.minimap', 'Minimap') }), _jsx(Button, { type: "button", size: "sm", variant: "outline", "aria-label": t('marketing_automation.canvas.shortcuts', 'Keyboard shortcuts'), onClick: () => setHelp((open) => !open), children: "?" }), help ? (_jsxs("div", { className: "absolute bottom-12 left-0 w-64 rounded-md border border-border bg-card p-3 text-xs text-foreground shadow-lg", children: [_jsx("p", { children: t('marketing_automation.canvas.shortcut.undo', 'Undo: Cmd/Ctrl+Z') }), _jsx("p", { children: t('marketing_automation.canvas.shortcut.redo', 'Redo: Cmd/Ctrl+Shift+Z or Ctrl+Y') }), _jsx("p", { children: t('marketing_automation.canvas.shortcut.move', 'Move a step: Alt+Up / Alt+Down') })] })) : null] }));
}
