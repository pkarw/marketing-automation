/** Client-safe SDK surface: labels and preview helpers only. No DNS, ORM or encryption. */
export type SdkClientBlockPreview = {
    type: string;
    label: string;
    icon?: string;
};
export function previewCustomBlockLabel(type: string, fallback: string): string {
    return fallback || type;
}
