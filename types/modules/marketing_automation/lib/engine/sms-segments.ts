const EXTRA = new Set(['€', '[', ']', '\\', '^', '{', '}', '|', '~']);
const GSM = new Set('@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ ÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà');
const FOLD: Record<string, string> = {
    ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z',
    Ą: 'A', Ć: 'C', Ę: 'E', Ł: 'L', Ń: 'N', Ó: 'O', Ś: 'S', Ź: 'Z', Ż: 'Z',
    '—': '-',
    '–': '-',
    '„': '"',
    '”': '"',
    '“': '"',
    '‘': "'",
    '’': "'",
    '…': '...',
    '«': '"',
    '»': '"',
    '\u00A0': ' ',
};
export function toGsm7(text: string): string {
    return [...text].map((char) => FOLD[char] ?? char).join('');
}
export function analyzeSms(text: string): {
    encoding: 'gsm-7' | 'ucs-2';
    length: number;
    perSegment: number;
    segments: number;
} {
    let units = 0;
    let gsm = true;
    for (const char of text) {
        if (GSM.has(char))
            units += 1;
        else if (EXTRA.has(char))
            units += 2;
        else {
            gsm = false;
            break;
        }
    }
    if (!gsm) {
        const length = [...text].length;
        const perSegment = length <= 70 ? 70 : 67;
        return { encoding: 'ucs-2', length, perSegment, segments: length === 0 ? 0 : Math.ceil(length / perSegment) };
    }
    const perSegment = units <= 160 ? 160 : 153;
    return { encoding: 'gsm-7', length: units, perSegment, segments: units === 0 ? 0 : Math.ceil(units / perSegment) };
}
