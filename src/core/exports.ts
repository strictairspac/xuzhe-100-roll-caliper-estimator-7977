import type { Handoff, Snapshot, BatchImportEvent, BatchMeasurementRecord } from './types'
import type { ReconcileResult } from '../domain/batch'
import { meta } from './workspace'

function downloadJson(filename: string, payload: unknown) {
  const text = JSON.stringify(payload, null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const anchor = Object.assign(document.createElement('a'), {
    href: url,
    download: filename,
  })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportHandoff(run: Snapshot, handoff?: Handoff) {
  downloadJson(meta.slug + '-' + run.id.slice(0, 8) + '.json', { workspace: meta.title, run, handoff: handoff ?? null })
}

export function exportBatchReport(
  result: ReconcileResult,
  measurements: BatchMeasurementRecord[],
  events: BatchImportEvent[],
) {
  downloadJson(
    meta.slug + '-batch-' + result.batch.batchId.replace(/[^a-z0-9-]/gi, '') + '.json',
    {
      workspace: meta.title,
      report: '两工位量测批次合批报告',
      generatedAt: new Date().toISOString(),
      batch: result.batch,
      categoryCounts: result.counts,
      totalSourceRows: result.total,
      rulerDecisions: result.rulerDecisions,
      rollResults: result.rollResults.map(roll => ({
        rollCode: roll.roll.code,
        rollName: roll.roll.name,
        scheduleId: roll.roll.scheduleId,
        scheduleState: roll.roll.scheduleState,
        status: roll.status,
        adoptedSourceRowId: roll.adopted?.id ?? null,
        effectiveLengthM: roll.effectiveM ?? null,
        note: roll.note,
        rows: roll.rows.map(row => ({
          id: row.id,
          station: row.station,
          rollCode: row.rollCode,
          readingM: row.readingM,
          rawReading: row.rawReading,
          rulerId: row.rulerId,
          measuredAt: row.measuredAt,
          submittedAt: row.submittedAt,
          kind: row.kind,
          category: row.category,
          reasonCode: row.reasonCode,
          reason: row.reason,
          duplicateOf: row.duplicateOf ?? null,
        })),
      })),
      measurements,
      importEvents: events,
    },
  )
}
