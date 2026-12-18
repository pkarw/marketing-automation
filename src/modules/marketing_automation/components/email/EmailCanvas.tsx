'use client'

import * as React from 'react'
import { Button } from '@open-mercato/ui/primitives/button'
import { Input } from '@open-mercato/ui/primitives/input'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import type { EmailBlock, EmailSection } from '../../lib/email/schema'

export function EmailCanvas({
  subject,
  preheader,
  sections,
  width,
  selectedBlockId,
  onSubject,
  onPreheader,
  onSelect,
  onDropBlock,
  onMove,
  onDuplicate,
  onRemoveBlock,
  onRemoveSection,
}: {
  subject: string
  preheader: string
  sections: EmailSection[]
  width: 600 | 375
  selectedBlockId: string | null
  onSubject: (value: string) => void
  onPreheader: (value: string) => void
  onSelect: (blockId: string) => void
  onDropBlock: (sectionId: string, columnIndex: number, type: string) => void
  onMove: (blockId: string, direction: -1 | 1) => void
  onDuplicate: (blockId: string) => void
  onRemoveBlock: (blockId: string) => void
  onRemoveSection: (sectionId: string) => void
}) {
  const t = useT()
  return (
    <div className="min-w-0 flex-1 overflow-auto bg-muted/40 p-4">
      <div className="mx-auto mb-3 max-w-[600px] space-y-2">
        <Input
          value={subject}
          aria-label={t('marketing_automation.studio.subject', 'Subject')}
          placeholder={t('marketing_automation.studio.subject', 'Subject')}
          onChange={(event) => onSubject(event.target.value)}
        />
        <Input
          value={preheader}
          aria-label={t('marketing_automation.studio.preheader', 'Preheader')}
          placeholder={t('marketing_automation.studio.preheader', 'Preheader')}
          onChange={(event) => onPreheader(event.target.value)}
        />
      </div>
      <div className="mx-auto border border-border bg-card shadow-sm" style={{ width }}>
        {sections.map((section) => (
          <div key={section.id} className="border-b border-border">
            <div className="flex items-center justify-between bg-muted px-2 py-1 text-xs text-muted-foreground">
              <span>{section.layout}</span>
              <Button type="button" variant="outline" size="sm" onClick={() => onRemoveSection(section.id)}>
                {t('marketing_automation.studio.removeSection', 'Remove section')}
              </Button>
            </div>
            <div className="flex">
              {section.columns.map((column, columnIndex) => (
                <div
                  key={column.id}
                  className="min-h-16 border-r border-border p-2 last:border-r-0"
                  style={{ width: `${column.widthPct}%` }}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    const type = event.dataTransfer.getData('application/x-email-block')
                    const moving = event.dataTransfer.getData('application/x-email-block-id')
                    if (type) onDropBlock(section.id, columnIndex, type)
                    else if (moving) onDropBlock(section.id, columnIndex, `move:${moving}`)
                  }}
                >
                  {column.blocks.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">{t('marketing_automation.studio.dropHere', 'Drop a block here')}</p>
                  ) : null}
                  {column.blocks.map((block) => (
                    <BlockCard
                      key={block.id}
                      block={block}
                      selected={block.id === selectedBlockId}
                      onSelect={() => onSelect(block.id)}
                      onMove={onMove}
                      onDuplicate={onDuplicate}
                      onRemove={onRemoveBlock}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function BlockCard({
  block,
  selected,
  onSelect,
  onMove,
  onDuplicate,
  onRemove,
}: {
  block: EmailBlock
  selected: boolean
  onSelect: () => void
  onMove: (blockId: string, direction: -1 | 1) => void
  onDuplicate: (blockId: string) => void
  onRemove: (blockId: string) => void
}) {
  const t = useT()
  const label = 'text' in block ? block.text : 'title' in block ? block.title : 'label' in block ? block.label : block.type
  return (
    <div
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData('application/x-email-block-id', block.id)
        event.dataTransfer.effectAllowed = 'move'
      }}
      className={['relative mb-2 rounded-md border p-2 text-sm hover:border-primary', selected ? 'border-primary ring-2 ring-primary' : 'border-border'].join(' ')}
    >
      <button type="button" className="w-full text-left" onClick={onSelect}>
        <div className="text-xs text-muted-foreground">{t(`marketing_automation.studio.block.${block.type}`, block.type)}</div>
        <div className="truncate text-foreground">{label || t('marketing_automation.studio.emptyBlock', 'Empty')}</div>
      </button>
      {selected ? (
        <div className="absolute -top-3 right-2 flex gap-1 rounded-md border border-border bg-card p-1 shadow-sm">
          <Button type="button" variant="outline" size="sm" onClick={() => onDuplicate(block.id)}>{t('marketing_automation.studio.template.duplicate', 'Duplicate')}</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => onMove(block.id, -1)}>{t('marketing_automation.action.moveUp', 'Move up')}</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => onMove(block.id, 1)}>{t('marketing_automation.action.moveDown', 'Move down')}</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => onRemove(block.id)}>{t('marketing_automation.action.delete', 'Delete')}</Button>
        </div>
      ) : null}
    </div>
  )
}
