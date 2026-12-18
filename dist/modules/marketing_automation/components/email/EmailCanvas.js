'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { useT } from "@open-mercato/shared/lib/i18n/context";
export function EmailCanvas({ subject, preheader, sections, width, selectedBlockId, onSubject, onPreheader, onSelect, onDropBlock, onMove, onDuplicate, onRemoveBlock, onRemoveSection, }) {
    const t = useT();
    return (_jsxs("div", { className: "min-w-0 flex-1 overflow-auto bg-muted/40 p-4", children: [_jsxs("div", { className: "mx-auto mb-3 max-w-[600px] space-y-2", children: [_jsx(Input, { value: subject, "aria-label": t('marketing_automation.studio.subject', 'Subject'), placeholder: t('marketing_automation.studio.subject', 'Subject'), onChange: (event) => onSubject(event.target.value) }), _jsx(Input, { value: preheader, "aria-label": t('marketing_automation.studio.preheader', 'Preheader'), placeholder: t('marketing_automation.studio.preheader', 'Preheader'), onChange: (event) => onPreheader(event.target.value) })] }), _jsx("div", { className: "mx-auto border border-border bg-card shadow-sm", style: { width }, children: sections.map((section) => (_jsxs("div", { className: "border-b border-border", children: [_jsxs("div", { className: "flex items-center justify-between bg-muted px-2 py-1 text-xs text-muted-foreground", children: [_jsx("span", { children: section.layout }), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => onRemoveSection(section.id), children: t('marketing_automation.studio.removeSection', 'Remove section') })] }), _jsx("div", { className: "flex", children: section.columns.map((column, columnIndex) => (_jsxs("div", { className: "min-h-16 border-r border-border p-2 last:border-r-0", style: { width: `${column.widthPct}%` }, onDragOver: (event) => event.preventDefault(), onDrop: (event) => {
                                    const type = event.dataTransfer.getData('application/x-email-block');
                                    const moving = event.dataTransfer.getData('application/x-email-block-id');
                                    if (type)
                                        onDropBlock(section.id, columnIndex, type);
                                    else if (moving)
                                        onDropBlock(section.id, columnIndex, `move:${moving}`);
                                }, children: [column.blocks.length === 0 ? (_jsx("p", { className: "py-4 text-center text-xs text-muted-foreground", children: t('marketing_automation.studio.dropHere', 'Drop a block here') })) : null, column.blocks.map((block) => (_jsx(BlockCard, { block: block, selected: block.id === selectedBlockId, onSelect: () => onSelect(block.id), onMove: onMove, onDuplicate: onDuplicate, onRemove: onRemoveBlock }, block.id)))] }, column.id))) })] }, section.id))) })] }));
}
function BlockCard({ block, selected, onSelect, onMove, onDuplicate, onRemove, }) {
    const t = useT();
    const label = 'text' in block ? block.text : 'title' in block ? block.title : 'label' in block ? block.label : block.type;
    return (_jsxs("div", { draggable: true, onDragStart: (event) => {
            event.dataTransfer.setData('application/x-email-block-id', block.id);
            event.dataTransfer.effectAllowed = 'move';
        }, className: ['relative mb-2 rounded-md border p-2 text-sm hover:border-primary', selected ? 'border-primary ring-2 ring-primary' : 'border-border'].join(' '), children: [_jsxs("button", { type: "button", className: "w-full text-left", onClick: onSelect, children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t(`marketing_automation.studio.block.${block.type}`, block.type) }), _jsx("div", { className: "truncate text-foreground", children: label || t('marketing_automation.studio.emptyBlock', 'Empty') })] }), selected ? (_jsxs("div", { className: "absolute -top-3 right-2 flex gap-1 rounded-md border border-border bg-card p-1 shadow-sm", children: [_jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => onDuplicate(block.id), children: t('marketing_automation.studio.template.duplicate', 'Duplicate') }), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => onMove(block.id, -1), children: t('marketing_automation.action.moveUp', 'Move up') }), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => onMove(block.id, 1), children: t('marketing_automation.action.moveDown', 'Move down') }), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => onRemove(block.id), children: t('marketing_automation.action.delete', 'Delete') })] })) : null] }));
}
