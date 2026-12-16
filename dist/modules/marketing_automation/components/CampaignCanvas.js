'use client';
import { jsx as _jsx } from "react/jsx-runtime";
import * as React from "react";
import dynamic from "next/dynamic";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
/**
 * `@xyflow/react` is several megabytes and has no business in the server bundle, so the canvas
 * is loaded behind `next/dynamic({ ssr: false })` — the same boundary the workflow editor uses.
 */
const CampaignCanvasImpl = dynamic(() => import("./CampaignCanvasImpl.js"), {
    ssr: false,
    loading: () => (_jsx("div", { className: "flex h-[70vh] items-center justify-center rounded-md border border-border bg-background", children: _jsx(Spinner, {}) })),
});
export function CampaignCanvas(props) {
    return _jsx(CampaignCanvasImpl, { ...props });
}
