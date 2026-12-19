'use client';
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
type LibraryItem = {
    id: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
    url: string;
    thumbnailUrl?: string;
    createdAt: string;
};
const ACCEPT = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'];
export function MediaPickerDialog({ open, onOpenChange, onPick, emailContext = false, }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onPick: (item: {
        url: string;
        alt: string;
        attachmentId: string;
        mimeType: string;
    }) => void;
    emailContext?: boolean;
}) {
    const t = useT();
    const [search, setSearch] = React.useState('');
    const [sort, setSort] = React.useState('createdAt');
    const [items, setItems] = React.useState<LibraryItem[]>([]);
    const [selected, setSelected] = React.useState<LibraryItem | null>(null);
    const [alt, setAlt] = React.useState('');
    const [error, setError] = React.useState<string | null>(null);
    const [progress, setProgress] = React.useState<number | null>(null);
    const [external, setExternal] = React.useState('');
    const fileRef = React.useRef<HTMLInputElement>(null);
    const load = React.useCallback(async () => {
        const result = await apiCall<{
            items?: LibraryItem[];
        }>(`/api/attachments/library?page=1&pageSize=24&search=${encodeURIComponent(search)}&sortField=${sort}&sortDir=desc`);
        if (!result.ok) {
            setError(t('marketing_automation.mediaPicker.unavailable', 'The media library is not available. Paste an image URL instead.'));
            setItems([]);
            return;
        }
        setError(null);
        setItems(result.result?.items ?? []);
    }, [search, sort, t]);
    React.useEffect(() => { if (open)
        void load(); }, [open, load]);
    const upload = async (file: File) => {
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
    return (<Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>{t('marketing_automation.mediaPicker.title', 'Media library')}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('marketing_automation.mediaPicker.search', 'Search by name or tag')}/>
          <Select value={sort} onValueChange={setSort}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt">{t('marketing_automation.mediaPicker.sortNewest', 'Newest')}</SelectItem>
              <SelectItem value="fileName">{t('marketing_automation.mediaPicker.sortName', 'Name')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {error ? <Alert><AlertDescription>{error}</AlertDescription></Alert> : null}
        <div className="rounded-md border border-dashed border-border p-4 text-center text-sm text-muted-foreground" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
            event.preventDefault();
            const file = event.dataTransfer.files?.[0];
            if (file)
                void upload(file);
        }}>
          {t('marketing_automation.mediaPicker.dropzoneHint', 'Drop a file here or click to upload (PNG, JPG, WebP, SVG ≤ 5 MB)')}
          <div className="mt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>{t('marketing_automation.mediaPicker.upload', 'Upload file')}</Button>
          </div>
          <input ref={fileRef} className="sr-only" type="file" accept={ACCEPT.join(',')} onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file)
                void upload(file);
        }}/>
          {progress !== null ? <Progress value={progress}/> : null}
        </div>
        {items.length === 0 ? (<EmptyState title={t('marketing_automation.mediaPicker.empty', 'Upload the first image to the library')}/>) : (<div className="grid max-h-72 grid-cols-4 gap-2 overflow-auto">
            {items.map((item) => (<button key={item.id} type="button" className={['rounded-md border p-1 text-left text-xs', selected?.id === item.id ? 'border-primary' : 'border-border'].join(' ')} onClick={() => { setSelected(item); setAlt(item.fileName); }}>
                <img src={item.thumbnailUrl ?? item.url} alt="" className="mb-1 h-16 w-full object-cover"/>
                <span className="block truncate">{item.fileName}</span>
              </button>))}
          </div>)}
        {selected ? (<div className="space-y-2 text-sm">
            <div>{selected.fileName}</div>
            <Input value={alt} onChange={(event) => setAlt(event.target.value)} aria-label={t('marketing_automation.mediaPicker.alt', 'Alternative text')}/>
            {emailContext && selected.mimeType === 'image/svg+xml' ? (<p className="text-xs text-muted-foreground">{t('marketing_automation.mediaPicker.svgEmailWarning', 'Some email clients, such as Outlook, do not display SVG. PNG or JPG is safer.')}</p>) : null}
          </div>) : null}
        <Input value={external} onChange={(event) => setExternal(event.target.value)} placeholder={t('marketing_automation.mediaPicker.externalUrl', 'Paste an external URL')}/>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t('marketing_automation.action.cancel', 'Cancel')}</Button>
          <Button type="button" onClick={() => {
            if (selected)
                onPick({ url: selected.url, alt, attachmentId: selected.id, mimeType: selected.mimeType });
            else if (external)
                onPick({ url: external, alt: alt || external, attachmentId: '', mimeType: '' });
            onOpenChange(false);
        }}>{t('marketing_automation.mediaPicker.use', 'Use image')}</Button>
        </div>
      </DialogContent>
    </Dialog>);
}
