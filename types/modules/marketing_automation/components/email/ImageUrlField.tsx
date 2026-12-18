'use client';
import * as React from "react";
import { Input } from "@open-mercato/ui/primitives/input";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { uploadAttachment } from "./upload-attachment.js";
/** A URL field, plus a file upload when the host can store one. A failed upload leaves the URL. */
export function ImageUrlField({ value, onChange, allowUpload, }: {
    value: string;
    onChange: (url: string) => void;
    allowUpload?: boolean;
}) {
    const t = useT();
    const [hint, setHint] = React.useState(false);
    const [busy, setBusy] = React.useState(false);
    const fileRef = React.useRef<HTMLInputElement>(null);
    const send = (file: File) => {
        setBusy(true);
        void uploadAttachment(file).then((url) => {
            setBusy(false);
            if (url)
                onChange(url);
            else
                setHint(true);
        });
    };
    return (<>
      {value ? <img src={value} alt="" className="max-h-16 rounded-md border border-border"/> : null}
      {allowUpload ? (<div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-border p-3 text-center text-xs text-muted-foreground" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
                event.preventDefault();
                const file = event.dataTransfer.files?.[0];
                if (file)
                    send(file);
            }}>
          <p>{busy ? t('marketing_automation.studio.uploading', 'Uploading…') : t('marketing_automation.studio.dropImage', 'Drop an image, or choose a file')}</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button type="button" className="rounded-md border border-border bg-card px-2 py-1 text-foreground" onClick={() => fileRef.current?.click()}>{t('marketing_automation.studio.upload', 'Upload an image')}</button>
            {value ? <button type="button" className="rounded-md border border-border bg-card px-2 py-1 text-foreground" onClick={() => onChange('')}>{t('marketing_automation.studio.removeImage', 'Remove image')}</button> : null}
          </div>
          <input ref={fileRef} className="sr-only" type="file" accept="image/*" aria-label={t('marketing_automation.studio.upload', 'Upload an image')} onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file)
                    send(file);
            }}/>
        </div>) : null}
      <Input value={value} aria-label={t('marketing_automation.studio.field.url', 'URL')} onChange={(event) => onChange(event.target.value)}/>
      {hint ? <p className="text-xs text-muted-foreground">{t('marketing_automation.studio.uploadFallback', 'Paste an image URL. File upload is not available here.')}</p> : null}
    </>);
}
