'use client';
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Input } from "@open-mercato/ui/primitives/input";
import { useT } from "@open-mercato/shared/lib/i18n/context";
/** A URL field, plus a file upload when the host can store one. A failed upload leaves the URL. */
export function ImageUrlField({ value, onChange, allowUpload, }) {
    const t = useT();
    const [hint, setHint] = React.useState(false);
    return (_jsxs(_Fragment, { children: [_jsx(Input, { value: value, "aria-label": t('marketing_automation.studio.field.url', 'URL'), onChange: (event) => onChange(event.target.value) }), allowUpload ? (_jsx("input", { type: "file", accept: "image/*", "aria-label": t('marketing_automation.studio.upload', 'Upload an image'), onChange: (event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (!file)
                        return;
                    const body = new FormData();
                    body.set('file', file);
                    void fetch('/api/files', { method: 'POST', body }).then(async (response) => {
                        if (!response.ok) {
                            setHint(true);
                            return;
                        }
                        const payload = await response.json();
                        if (payload.url)
                            onChange(payload.url);
                        else
                            setHint(true);
                    }).catch(() => setHint(true));
                } })) : null, hint ? _jsx("p", { className: "text-xs text-muted-foreground", children: t('marketing_automation.studio.uploadFallback', 'Paste an image URL. File upload is not available here.') }) : null] }));
}
