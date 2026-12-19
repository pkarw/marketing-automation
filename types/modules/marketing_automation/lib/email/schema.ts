import { z } from "zod";
/**
 * The block document a marketer authors, and the only shape the email compiler accepts.
 *
 * Versioned and strict on purpose. Stage 2 renders this exact document; a field renamed here
 * is a blank inspector there. `editorMode: 'html'` keeps the old freeform body available inside
 * the same document so a template can be either blocks or HTML without a second column.
 */
export const EMAIL_LOCALES = ['en', 'pl', 'de', 'es', 'ko'] as const;
export type EmailLocale = (typeof EMAIL_LOCALES)[number];
export const COLUMN_LAYOUT_PRESETS = ['100', '50-50', '33-67', '67-33', '33-33-33'] as const;
export type ColumnLayoutPreset = (typeof COLUMN_LAYOUT_PRESETS)[number];
export const EMAIL_BLOCK_TYPES = [
    'heading',
    'text',
    'image',
    'button',
    'product_card',
    'coupon_code',
    'cart_summary',
    'erp_quote_summary',
    'erp_invoice_status',
    'erp_shipment_tracking',
    'erp_recurring_order',
    'erp_catalog_live_sku',
    'divider',
    'social',
    'footer',
] as const;
export const visibilityRuleSchema = z.object({
    dimension: z.enum(['segment', 'customer_groups', 'rfm', 'locale']),
    operator: z.enum(['in', 'not_in']),
    values: z.array(z.string().trim().min(1).max(80)).max(20),
});
export const visibilityPolicySchema = z.object({
    enabled: z.boolean(),
    combinator: z.enum(['and', 'or']),
    rules: z.array(visibilityRuleSchema).max(8),
});
export type EmailBlockType = (typeof EMAIL_BLOCK_TYPES)[number];
export const SOCIAL_NETWORKS = ['website', 'instagram', 'linkedin', 'x', 'facebook', 'youtube'] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];
const color = z.string().trim().min(1).max(40);
const paddingY = z.enum(['none', 'sm', 'md', 'lg']);
export const emailStyleOverridesSchema = z.object({
    backgroundColor: color.optional(),
    textColor: color.optional(),
    paddingY: paddingY.optional(),
    align: z.enum(['left', 'center', 'right']).optional(),
    paddingPx: z.number().int().min(0).max(80).optional(),
    borderRadiusPx: z.number().int().min(0).max(40).optional(),
    fontSizePx: z.number().int().min(10).max(48).optional(),
    fontFamily: z.string().max(40).optional(),
});
export type EmailStyleOverrides = z.infer<typeof emailStyleOverridesSchema>;
const blockBase = {
    id: z.string().trim().min(1).max(80),
    styleOverrides: emailStyleOverridesSchema.optional(),
    visibilityRule: visibilityPolicySchema.optional(),
    attachmentId: z.string().max(80).optional(),
};
export const emailBlockSchema = z.discriminatedUnion('type', [
    z.object({
        ...blockBase,
        type: z.literal('heading'),
        level: z.enum(['h1', 'h2', 'h3']).default('h1'),
        text: z.string().max(500),
    }),
    z.object({
        ...blockBase,
        type: z.literal('text'),
        text: z.string().max(20000),
    }),
    z.object({
        ...blockBase,
        type: z.literal('image'),
        src: z.string().max(2000),
        alt: z.string().max(300),
        href: z.string().max(2000).optional(),
        width: z.number().int().positive().max(1200).optional(),
    }),
    z.object({
        ...blockBase,
        type: z.literal('button'),
        label: z.string().max(200),
        href: z.string().max(2000),
    }),
    z.object({
        ...blockBase,
        type: z.literal('product_card'),
        productId: z.string().max(80).nullable().optional(),
        variantId: z.string().max(80).nullable().optional(),
        title: z.string().max(300),
        priceText: z.string().max(80),
        compareAtPriceText: z.string().max(80).optional(),
        imageUrl: z.string().max(2000).optional(),
        ctaLabel: z.string().max(200),
        ctaUrl: z.string().max(2000),
        showPrice: z.boolean().optional(),
        stockGuardrail: z.object({
            enabled: z.boolean(),
            onOutOfStock: z.enum(['hide', 'substitute', 'skip_email']),
            substituteRule: z.enum(['relations', 'category_bestsellers', 'similar_price', 'manual']).optional(),
            fallbackProductIds: z.array(z.string().max(80)).max(8).optional(),
            lowStockBadge: z.object({
                enabled: z.boolean(),
                threshold: z.number().int().min(1).max(100),
                label: z.string().max(80),
                tone: z.enum(['warning', 'danger', 'neutral']),
            }).optional(),
        }).optional(),
    }),
    z.object({
        ...blockBase,
        type: z.literal('coupon_code'),
        source: z.enum(['journey_step', 'static_code']).default('journey_step'),
        stepId: z.string().max(80).nullable().optional(),
        staticCode: z.string().max(80).nullable().optional(),
        frame: z.enum(['dashed', 'card', 'bar']).default('dashed'),
        heading: z.string().max(200).default('Your personal discount code'),
        showExpiry: z.boolean().default(true),
        showCta: z.boolean().default(true),
        ctaLabel: z.string().max(80).default('Use code in cart'),
        ctaUrl: z.string().max(2000).default('/cart'),
        autoApply: z.boolean().default(true),
    }),
    z.object({
        ...blockBase,
        type: z.literal('cart_summary'),
        layout: z.enum(['list', 'grid']).default('list'),
        maxItems: z.number().int().min(1).max(8).default(3),
        showThumbnails: z.boolean().default(true),
        showPrices: z.boolean().default(true),
        showCta: z.boolean().default(true),
        ctaLabel: z.string().max(80).default('Return to cart'),
        ctaUrl: z.string().max(2000).default('/cart'),
        stockGuardrail: z.object({
            enabled: z.boolean(),
            onOutOfStock: z.enum(['hide', 'mark', 'skip_email']),
            lowStockBadge: z.boolean(),
            lowStockThreshold: z.number().int().min(1).max(100),
        }).optional(),
    }),
    z.object({
        ...blockBase,
        type: z.literal('erp_quote_summary'),
        source: z.enum(['trigger', 'latest_open']).default('latest_open'),
        showLines: z.boolean().default(true),
        maxLines: z.number().int().min(1).max(8).default(5),
        showTotals: z.boolean().default(true),
        showAcceptCta: z.boolean().default(true),
        fallbackMode: z.enum(['hide', 'fallback', 'skip_email']).default('hide'),
        fallbackText: z.string().max(300).optional(),
    }),
    z.object({
        ...blockBase,
        type: z.literal('erp_invoice_status'),
        fallbackMode: z.enum(['hide', 'fallback', 'skip_email']).default('hide'),
        fallbackText: z.string().max(300).optional(),
    }),
    z.object({
        ...blockBase,
        type: z.literal('erp_shipment_tracking'),
        fallbackMode: z.enum(['hide', 'fallback', 'skip_email']).default('hide'),
        fallbackText: z.string().max(300).optional(),
    }),
    z.object({
        ...blockBase,
        type: z.literal('erp_recurring_order'),
        fallbackMode: z.enum(['hide', 'fallback', 'skip_email']).default('hide'),
        fallbackText: z.string().max(300).optional(),
    }),
    z.object({
        ...blockBase,
        type: z.literal('erp_catalog_live_sku'),
        productId: z.string().max(80).nullable().optional(),
        fallbackMode: z.enum(['hide', 'fallback', 'skip_email']).default('hide'),
        fallbackText: z.string().max(300).optional(),
    }),
    z.object({
        ...blockBase,
        type: z.literal('divider'),
    }),
    z.object({
        ...blockBase,
        type: z.literal('social'),
        useBrandKitLinks: z.boolean(),
        links: z.array(z.object({
            network: z.enum(SOCIAL_NETWORKS),
            url: z.string().max(2000),
        })).max(12).optional(),
    }),
    z.object({
        ...blockBase,
        type: z.literal('footer'),
        companyLine: z.string().max(300),
        addressLine: z.string().max(300).optional(),
        unsubscribeLabel: z.string().max(80),
        preferencesLabel: z.string().max(80).optional(),
        includePreferencesLink: z.boolean().optional(),
    }),
]);
export const customEmailBlockSchema = z.object({
    ...blockBase,
    type: z.custom<`custom:${string}`>((value) => typeof value === 'string' && /^custom:[a-z0-9_-]+:[a-z0-9_-]+$/.test(value)),
    props: z.record(z.string(), z.unknown()).optional(),
});
export const anyEmailBlockSchema = z.union([emailBlockSchema, customEmailBlockSchema]);
export type BuiltInEmailBlock = z.infer<typeof emailBlockSchema>;
export type CustomEmailBlock = z.infer<typeof customEmailBlockSchema>;
export type EmailBlock = BuiltInEmailBlock | CustomEmailBlock;
export const emailColumnSchema = z.object({
    id: z.string().trim().min(1).max(80),
    widthPct: z.number().positive().max(100),
    blocks: z.array(anyEmailBlockSchema).max(40),
});
export type EmailColumn = z.infer<typeof emailColumnSchema>;
export const emailSectionSchema = z.object({
    id: z.string().trim().min(1).max(80),
    layout: z.enum(COLUMN_LAYOUT_PRESETS),
    backgroundColor: color.optional(),
    paddingY: paddingY.optional(),
    columns: z.array(emailColumnSchema).min(1).max(3),
});
export type EmailSection = z.infer<typeof emailSectionSchema>;
export const emailBrandOverrideSchema = z.object({
    backgroundColor: color.optional(),
    surfaceColor: color.optional(),
    primaryColor: color.optional(),
    fontFamily: z.string().max(80).optional(),
});
const localeCopySchema = z.object({
    subject: z.string().max(500).optional(),
    preheader: z.string().max(300).optional(),
    sections: z.array(emailSectionSchema).max(40).optional(),
    bodyHtml: z.string().max(200000).optional(),
});
export const emailDocumentSchema = z.object({
    version: z.literal(1),
    editorMode: z.enum(['blocks', 'html']),
    defaultLocale: z.enum(EMAIL_LOCALES),
    brandKitOverride: emailBrandOverrideSchema.optional(),
    sections: z.array(emailSectionSchema).max(40),
    localeOverrides: z.partialRecord(z.enum(EMAIL_LOCALES), localeCopySchema).optional(),
});
export type EmailDocumentV1 = z.infer<typeof emailDocumentSchema>;
export type EmailLocaleCopy = z.infer<typeof localeCopySchema>;
export const HEADING_FONTS = ['inter', 'georgia', 'system-sans', 'merriweather', 'helvetica'] as const;
export const BODY_FONTS = ['inter', 'georgia', 'system-sans', 'helvetica'] as const;
export const brandKitSchema = z.object({
    logoUrl: z.string().max(2000).nullable(),
    logoAlt: z.string().max(200),
    logoWidthPx: z.number().int().min(60).max(280).default(140),
    colors: z.object({
        primary: color,
        secondary: color,
        background: color,
        surface: color,
        text: color,
        mutedText: color,
        link: color.optional(),
    }),
    typography: z.object({
        headingFont: z.enum(HEADING_FONTS),
        bodyFont: z.enum(BODY_FONTS),
        baseFontSizePx: z.union([z.literal(14), z.literal(15), z.literal(16)]),
    }),
    buttonStyle: z.object({
        borderRadiusPx: z.union([z.literal(0), z.literal(4), z.literal(8), z.literal(9999)]),
        paddingY: z.enum(['sm', 'md', 'lg']),
        fontWeight: z.enum(['medium', 'semibold', 'bold']),
    }),
    footer: z.object({
        companyLine: z.string().max(300),
        addressLine: z.string().max(300),
        socialLinks: z.array(z.object({
            network: z.enum(SOCIAL_NETWORKS),
            url: z.string().max(2000),
        })).max(12),
    }),
});
export type BrandKit = z.infer<typeof brandKitSchema>;
export const DEFAULT_BRAND_KIT: BrandKit = {
    logoUrl: null,
    logoAlt: '',
    logoWidthPx: 140,
    colors: {
        primary: '#111827',
        secondary: '#4b5563',
        background: '#f3f4f6',
        surface: '#ffffff',
        text: '#111827',
        mutedText: '#6b7280',
        link: '#2563eb',
    },
    typography: {
        headingFont: 'system-sans',
        bodyFont: 'system-sans',
        baseFontSizePx: 16,
    },
    buttonStyle: {
        borderRadiusPx: 4,
        paddingY: 'md',
        fontWeight: 'semibold',
    },
    footer: {
        companyLine: '',
        addressLine: '',
        socialLinks: [],
    },
};
export const autoUtmSchema = z.object({
    enabled: z.boolean().default(true),
    source: z.string().trim().max(80).optional(),
    medium: z.string().trim().max(80).optional(),
    campaign: z.string().trim().max(120).optional(),
});
export const broadcastVariantSchema = z.object({
    id: z.string().trim().min(1).max(40),
    label: z.string().trim().min(1).max(80),
    subject: z.string().max(500),
    preheader: z.string().max(300).optional(),
    fromName: z.string().max(120).optional(),
    fromEmail: z.string().email().optional(),
});
export const broadcastConfigSchema = z.object({
    scheduledAt: z.string().datetime({ offset: true }).nullable().optional(),
    useRecipientTimezone: z.boolean().default(false),
    fallbackTimezone: z.string().trim().min(1).max(80).default('UTC'),
    batchSize: z.number().int().positive().max(10000).default(500),
    batchIntervalSeconds: z.number().int().min(0).max(86400).default(60),
    fromName: z.string().trim().max(120).nullable().optional(),
    replyTo: z.string().trim().email().nullable().optional(),
    autoUtm: autoUtmSchema.optional(),
    /** Audience subtracted from the include set. Absent means nobody is excluded. */
    includeAudience: z.unknown().nullable().optional(),
    excludeAudience: z.unknown().nullable().optional(),
    /** Pause this broadcast while the recipient has an open deal. Absent inherits the tenant default. */
    pauseOnOpenDeal: z.boolean().optional(),
    abTest: z.object({
        enabled: z.boolean(),
        metric: z.enum(['open_rate', 'click_rate', 'conversion_rate', 'true_net_paid_revenue']),
        conversionWindowHours: z.union([z.literal(24), z.literal(48), z.literal(72), z.literal(168)]).optional(),
        samplePercent: z.number().positive().max(100),
        evaluationWindowMinutes: z.number().int().positive().max(60 * 24 * 30),
        variants: z.array(broadcastVariantSchema).min(2).max(4),
        /** Which side wins when the rates are equal. `variant_a` is the first authored variant. */
        tieBreaker: z.string().trim().min(1).max(40).default('variant_a'),
        winnerVariantId: z.string().max(40).nullable().optional(),
        evaluatedAt: z.string().datetime({ offset: true }).nullable().optional(),
    }).optional(),
});
export type BroadcastConfig = z.infer<typeof broadcastConfigSchema>;
export type BroadcastVariant = z.infer<typeof broadcastVariantSchema>;
