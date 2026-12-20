'use client'

import * as React from 'react'
import { GripVertical } from 'lucide-react'
import { Button } from '@open-mercato/ui/primitives/button'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { tourAnchorProps } from '@open-mercato/shared/lib/guided-tours/anchor'

export type PaletteStep = {
  type: string
  labelKey: string
  available?: boolean
  blockedReasonKey?: string | null
}

const GROUPS: Array<{ id: string; types: string[] }> = [
  { id: 'communication', types: ['send_email', 'nps_survey', 'notify'] },
  { id: 'logic', types: ['wait', 'split', 'if_else', 'wait_for_event'] },
  { id: 'crm', types: ['add_points', 'add_tag', 'assign_owner', 'issue_referral_code', 'send_signal'] },
]

export function StepPaletteSidebar({
  steps,
  onInsert,
}: {
  steps: PaletteStep[]
  onInsert: (type: string) => void
}) {
  const t = useT()
  const [open, setOpen] = React.useState<Record<string, boolean>>({ communication: true, logic: true, crm: true })
  const grouped = new Set(GROUPS.flatMap((group) => group.types))
  const rest = steps.filter((step) => !grouped.has(step.type))
  return (
    <div className="space-y-2" {...tourAnchorProps('marketing_automation.journey.step-palette')}>
      {GROUPS.map((group) => {
        const items = steps.filter((step) => group.types.includes(step.type))
        if (items.length === 0) return null
        return (
          <div key={group.id}>
            <button type="button" className="mb-1 text-xs font-medium text-muted-foreground" onClick={() => setOpen((current) => ({ ...current, [group.id]: !current[group.id] }))}>
              {t(`marketing_automation.canvas.group.${group.id}`, group.id)}
            </button>
            {open[group.id] ? items.map((step) => (
              <StepButton key={step.type} step={step} onInsert={onInsert} />
            )) : null}
          </div>
        )
      })}
      {rest.map((step) => <StepButton key={step.type} step={step} onInsert={onInsert} />)}
    </div>
  )
}

function StepButton({ step, onInsert }: { step: PaletteStep; onInsert: (type: string) => void }) {
  const t = useT()
  return (
    <div className="mb-1">
      <Button
        type="button"
        variant="outline"
        className="w-full justify-start"
        disabled={step.available === false}
        draggable={step.available !== false}
        onDragStart={(event) => {
          event.dataTransfer.setData('application/x-marketing-step', step.type)
          event.dataTransfer.effectAllowed = 'copy'
        }}
        onClick={() => onInsert(step.type)}
      >
        <GripVertical className="mr-1 h-3.5 w-3.5 text-muted-foreground" />
        <span className="truncate">{t(step.labelKey, step.type)}</span>
      </Button>
      {step.available === false && step.blockedReasonKey ? (
        <div className="mt-1 text-xs text-muted-foreground">{t(step.blockedReasonKey, '')}</div>
      ) : null}
    </div>
  )
}
