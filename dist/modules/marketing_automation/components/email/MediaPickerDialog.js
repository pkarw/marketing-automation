'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { uploadAttachment } from "./upload-attachment.js";
const ACCEPT = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'];
export function MediaPickerDialog({ open, onOpenChange, onPick, emailContext = false, }) {
    const t = useT();
    const [search, setSearch] = React.useState('');
    const [sort, setSort] = React.useState('createdAt');
    const [items, setItems] = React.useState([]);
    const [selected, setSelected] = React.useState(null);
    const [alt, setAlt] = React.useState('');
    const [error, setError] = React.useState(null);
    const [progress, setProgress] = React.useState(null);
    const [external, setExternal] = React.useState('');
    const fileRef = React.useRef(null);
    const load = React.useCallback(async () => {
        const result = await apiCall(`/api/attachments/library?page=1&pageSize=24&search=${encodeURIComponent(search)}&sortField=${sort}&sortDir=desc`);
        if (!result.ok) {
            setError(t('marketing_automation.mediaPicker.unavailable', 'The media library is not available. Paste an image URL instead.'));
            setItems([]);
            return;
        }
        setError(null);
        setItems(result.result?.items ?? []);
    }, [search, sort, t]);
    React.useEffect(() => {
        if (open)
            void load();
    }, [open, load]);
    const upload = async (file) => {
        if (!ACCEPT.includes(file.type) || file.size > 5 * 1024 * 1024) {
            setError(t('marketing_automation.mediaPicker.invalidFile', 'Use PNG, JPG, WebP, GIF or SVG up to 5 MB.'));
            return;
        }
        setProgress(30);
        const url = await uploadAttachment(file);
        setProgress(100);
        if (!url) {
            setError(t('marketing_automation.mediaPicker.uploadFailed', 'Upload failed.'));
            return;
        }
        await load();
        setProgress(null);
    };
    return (_jsx(Dialog, { open: open, onOpenChange: onOpenChange, children: _jsxs(DialogContent, { className: "max-w-4xl", children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: t('marketing_automation.mediaPicker.title', 'Media library') }) }), _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx(Input, { value: search, onChange: (event) => setSearch(event.target.value), placeholder: t('marketing_automation.mediaPicker.search', 'Search by name or tag') }), _jsxs(Select, { value: sort, onValueChange: setSort, children: [_jsx(SelectTrigger, { className: "w-40", children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "createdAt", children: t('marketing_automation.mediaPicker.sortNewest', 'Newest') }), _jsx(SelectItem, { value: "fileName", children: t('marketing_automation.mediaPicker.sortName', 'Name') })] })] })] }), error ? _jsx(Alert, { children: _jsx(AlertDescription, { children: error }) }) : null, _jsxs("div", { className: "rounded-md border border-dashed border-border p-4 text-center text-sm text-muted-foreground", onDragOver: (event) => event.preventDefault(), onDrop: (event) => {
                        event.preventDefault();
                        const file = event.dataTransfer.files?.[0];
                        if (file)
                            void upload(file);
                    }, children: [t('marketing_automation.mediaPicker.dropzoneHint', 'Drop a file here or click to upload (PNG, JPG, WebP, SVG ≤ 5 MB)'), _jsx("div", { className: "mt-2", children: _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => fileRef.current?.click(), children: t('marketing_automation.mediaPicker.upload', 'Upload file') }) }), _jsx("input", { ref: fileRef, className: "sr-only", type: "file", accept: ACCEPT.join(','), onChange: (event) => {
                                const file = event.target.files?.[0];
                                event.target.value = '';
                                if (file)
                                    void upload(file);
                            } }), progress !== null ? _jsx(Progress, { value: progress }) : null] }), items.length === 0 ? (_jsx(EmptyState, { title: t('marketing_automation.mediaPicker.empty', 'Upload the first image to the library') })) : (_jsx("div", { className: "grid max-h-72 grid-cols-4 gap-2 overflow-auto", children: items.map((item) => (_jsxs("button", { type: "button", className: ['rounded-md border p-1 text-left text-xs', selected?.id === item.id ? 'border-primary' : 'border-border'].join(' '), onClick: () => { setSelected(item); setAlt(item.fileName); }, children: [_jsx("img", { src: item.thumbnailUrl ?? item.url, alt: "", className: "mb-1 h-16 w-full object-cover" }), _jsx("span", { className: "block truncate", children: item.fileName })] }, item.id))) })), selected ? (_jsxs("div", { className: "space-y-2 text-sm", children: [_jsx("div", { children: selected.fileName }), _jsx(Input, { value: alt, onChange: (event) => setAlt(event.target.value), "aria-label": t('marketing_automation.mediaPicker.alt', 'Alternative text') }), emailContext && selected.mimeType === 'image/svg+xml' ? (_jsx("p", { className: "text-xs text-muted-foreground", children: t('marketing_automation.mediaPicker.svgEmailWarning', 'Some email clients, such as Outlook, do not display SVG. PNG or JPG is safer.') })) : null] })) : null, _jsx(Input, { value: external, onChange: (event) => setExternal(event.target.value), placeholder: t('marketing_automation.mediaPicker.externalUrl', 'Paste an external URL') }), _jsxs("div", { className: "flex justify-end gap-2", children: [_jsx(Button, { type: "button", variant: "outline", onClick: () => onOpenChange(false), children: t('marketing_automation.action.cancel', 'Cancel') }), _jsx(Button, { type: "button", onClick: () => {
                                if (selected)
                                    onPick({ url: selected.url, alt, attachmentId: selected.id, mimeType: selected.mimeType });
                                else if (external)
                                    onPick({ url: external, alt: alt || external, attachmentId: '', mimeType: '' });
                                onOpenChange(false);
                            }, children: t('marketing_automation.mediaPicker.use', 'Use image') })] })] }) }));
}
