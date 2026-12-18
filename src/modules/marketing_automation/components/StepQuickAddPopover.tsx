'use client'

import * as React from 'react'
import { Button } from '@open-mercato/ui/primitives/button'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import type { UiFieldSpec } from '../lib/engine/registry'
import type { InsertTarget } from '../lib/canvas/graph-mapping'

export type QuickAddStep = {
  type: string
  labelKey: string
  available?: boolean
  uiFields?: UiFieldSpec[]
}

/**
 * The list a `+` on an edge opens. Picking a type inserts it at the edge's target.
 */
export function StepQuickAddPopover({
  open,
  steps,
  onClose,
  onPick,
}: {
  open: boolean
  steps: QuickAddStep[]
  onClose: () => void
  onPick: (type: string) => void
}) {
  const t = useT()
  if (!open) return null
  const groups: Array<{ key: string; types: string[] }> = [
    { key: 'communication', types: ['send_email', 'nps_survey'] },
    { key: 'flow', types: ['wait', 'split'] },
    { key: 'crm', types: ['add_points', 'add_tag', 'assign_owner', 'issue_referral_code'] },
    { key: 'automation', types: ['notify', 'send_signal'] },
  ]
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-background/40 pt-24" onClick={onClose}>
      <div className="w-80 rounded-xl border border-border bg-card p-3 shadow-lg" onClick={(event) => event.stopPropagation()}>
        <div className="mb-2 text-sm font-medium text-foreground">{t('marketing_automation.canvas.insert', 'Add a step here')}</div>
        <div className="max-h-96 space-y-3 overflow-auto">
          {groups.map((group) => {
            const items = steps.filter((step) => group.types.includes(step.type))
            if (items.length === 0) return null
            return (
              <div key={group.key}>
                <div className="mb-1 text-xs text-muted-foreground">
                  {t(`marketing_automation.canvas.group.${group.key}`, group.key)}
                </div>
                <div className="space-y-1">
                  {items.map((step) => (
                    <Button
                      key={step.type}
                      variant="outline"
                      className="w-full justify-start"
                      disabled={step.available === false}
                      onClick={() => onPick(step.type)}
                    >
                      {t(step.labelKey, step.type)}
                    </Button>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export type { InsertTarget }
