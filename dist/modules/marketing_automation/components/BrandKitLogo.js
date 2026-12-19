'use client';
import { jsx as _jsx } from "react/jsx-runtime";
import * as React from "react";
import { Badge } from "@open-mercato/ui/primitives/badge";
export function BrandKitLogo({ logoUrl, logoAlt, fallback, className, }) {
    const [failed, setFailed] = React.useState(false);
    React.useEffect(() => { setFailed(false); }, [logoUrl]);
    const label = logoAlt.trim() || fallback;
    if (!logoUrl || failed) {
        return _jsx(Badge, { variant: "muted", className: className, children: label });
    }
    return (_jsx("img", { src: logoUrl, alt: logoAlt, className: className ?? 'h-10', onError: () => setFailed(true) }));
}
