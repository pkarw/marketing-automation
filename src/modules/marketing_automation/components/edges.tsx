'use client'

import * as React from 'react'
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath } from '@xyflow/react'
import type { Edge, EdgeProps } from '@xyflow/react'
import { Plus } from 'lucide-react'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import type { InsertTarget } from '../lib/canvas/graph-mapping'

const BRANCH_LABELS: Record<string, [string, string]> = {
  yes: ['marketing_automation.canvas.branch.yes', 'Yes'],
  no: ['marketing_automation.canvas.branch.no', 'No'],
  matched: ['marketing_automation.canvas.branch.occurred', 'Event occurred'],
  timeout: ['marketing_automation.canvas.branch.elapsed', 'Time elapsed'],
}

export type InsertableEdgeData = {
  insert?: InsertTarget
  variantKey?: string
  variantLabel?: string
  variantShare?: number
  isWinner?: boolean
  /** Always show the add button, even before hover. The last edge of a chain sets this. */
  terminal?: boolean
}

export function InsertableEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  markerEnd,
}: EdgeProps<Edge<InsertableEdgeData>>) {
  const t = useT()
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 16,
  })
  const branchKey = data?.variantKey && BRANCH_LABELS[data.variantKey] ? data.variantKey : null
  const share = !branchKey && typeof data?.variantShare === 'number' ? `${Math.round(data.variantShare * 100)}%` : null
  const variantText = branchKey
    ? t(BRANCH_LABELS[branchKey][0], BRANCH_LABELS[branchKey][1])
    : data?.variantLabel && !data.variantLabel.startsWith('marketing_automation.')
      ? `${data.variantLabel}${share ? ` · ${share}` : ''}`
      : data?.variantKey
        ? `${t('marketing_automation.canvas.variant.letter', 'Variant {letter}').replace('{letter}', data.variantKey.toUpperCase())}${share ? ` · ${share}` : ''}`
        : null

  return (
    <>
      <BaseEdge id={id} path={path} markerEnd={markerEnd} />
      <EdgeLabelRenderer>
        <div
          className="nodrag nopan pointer-events-auto absolute"
          style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
        >
          {variantText ? (
            <div
              className="mb-1 max-w-56 truncate rounded-full border border-border bg-card px-2 py-0.5 text-xs text-foreground shadow-sm"
              title={variantText}
            >
              {variantText}
              {data?.isWinner ? ' 🏆' : ''}
            </div>
          ) : null}
          {data?.insert ? (
            <button
              type="button"
              data-insert="true"
              className="flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm"
              title={t('marketing_automation.canvas.insert', 'Add a step here')}
              onDragOver={(event) => {
                if (event.dataTransfer.types.includes('application/x-marketing-step') || event.dataTransfer.types.includes('application/x-marketing-step-id')) {
                  event.preventDefault()
                }
              }}
              onDrop={(event) => {
                event.preventDefault()
                event.stopPropagation()
                const target = data.insert
                if (!target) return
                const stepType = event.dataTransfer.getData('application/x-marketing-step')
                const moveStepId = event.dataTransfer.getData('application/x-marketing-step-id')
                window.dispatchEvent(new CustomEvent('marketing-canvas-insert', {
                  detail: { ...target, ...(stepType ? { stepType } : {}), ...(moveStepId ? { moveStepId } : {}) },
                }))
              }}
              onClick={(event) => {
                event.stopPropagation()
                const target = data.insert
                if (!target) return
                window.dispatchEvent(new CustomEvent('marketing-canvas-insert', { detail: target }))
              }}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </EdgeLabelRenderer>
    </>
  )
}

export const campaignEdgeTypes = { insertable: InsertableEdge }
