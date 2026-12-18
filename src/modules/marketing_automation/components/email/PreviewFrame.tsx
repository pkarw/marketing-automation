'use client'

import * as React from 'react'
import { preparePreviewDocument } from '../../lib/email/preview-document'

/**
 * A sandboxed preview that can still load this app's images.
 *
 * `allow-same-origin` without `allow-scripts` sends cookies for `/api/attachments/file/...` and
 * does not let the document run script or reach the parent page.
 */
export function PreviewFrame({
  title,
  html,
  className,
  style,
}: {
  title: string
  html: string
  className?: string
  style?: React.CSSProperties
}) {
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  const srcDoc = preparePreviewDocument(html, origin)
  return (
    <iframe
      title={title}
      className={className}
      style={style}
      sandbox="allow-same-origin"
      srcDoc={srcDoc}
    />
  )
}
