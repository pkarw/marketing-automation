'use client'

import * as React from 'react'
import { Badge } from '@open-mercato/ui/primitives/badge'

export function BrandKitLogo({
  logoUrl,
  logoAlt,
  fallback,
  className,
}: {
  logoUrl: string | null | undefined
  logoAlt: string
  fallback: string
  className?: string
}) {
  const [failed, setFailed] = React.useState(false)
  React.useEffect(() => { setFailed(false) }, [logoUrl])
  const label = logoAlt.trim() || fallback
  if (!logoUrl || failed) {
    return <Badge variant="muted" className={className}>{label}</Badge>
  }
  return (
    <img
      src={logoUrl}
      alt={logoAlt}
      className={className ?? 'h-10'}
      onError={() => setFailed(true)}
    />
  )
}
