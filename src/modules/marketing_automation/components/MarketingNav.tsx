'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useT } from '@open-mercato/shared/lib/i18n/context'

const NAV_ITEMS = [
  { href: '/backend/marketing', labelKey: 'marketing_automation.nav.campaigns', fallback: 'Campaigns' },
  { href: '/backend/marketing/runs', labelKey: 'marketing_automation.nav.runs', fallback: 'Runs' },
  { href: '/backend/marketing/consents', labelKey: 'marketing_automation.nav.consents', fallback: 'Consents' },
  { href: '/backend/marketing/segments', labelKey: 'marketing_automation.nav.segments', fallback: 'Segments' },
  { href: '/backend/marketing/score-rules', labelKey: 'marketing_automation.nav.scoreRules', fallback: 'Score Rules' },
  { href: '/backend/marketing/content-blocks', labelKey: 'marketing_automation.nav.blocks', fallback: 'Content Blocks' },
  { href: '/backend/marketing/inbound-hooks', labelKey: 'marketing_automation.nav.hooks', fallback: 'Inbound Hooks' },
]

export function MarketingSubNav() {
  const pathname = usePathname()
  const t = useT()

  return (
    <nav
      aria-label={t('marketing_automation.nav.group', 'Marketing Automation')}
      className="flex flex-wrap items-center gap-1 border-b border-border pb-3 mb-6"
    >
      {NAV_ITEMS.map((item) => {
        const active =
          item.href === '/backend/marketing'
            ? pathname === '/backend/marketing' || pathname?.startsWith('/backend/marketing/campaigns')
            : pathname === item.href
        return (
          <Link
            key={item.href}
            href={item.href}
            className={
              active
                ? 'rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground'
                : 'rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground'
            }
          >
            {t(item.labelKey, item.fallback)}
          </Link>
        )
      })}
    </nav>
  )
}
