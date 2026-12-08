import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { BATCH, reconcileBatch } from '../domain/batch'
import { readState, writeState } from './storage'
import { evaluate } from '../domain/analysis'
import { validateFields } from './validation'
import type { BatchImportEvent, BatchMeasurementRecord, Item, Parameters, Role, Snapshot, State } from './types'

export type BatchImportResult = { error: string; added: number; total: number; rerun: boolean }

export function createWorkspace() {
  const defaultState: State = {
    items: structuredClone(seedRecords),
    runs: [],
    handoffs: [],
    role: 'operator',
    measurements: [],
    batchEvents: [],
  }
  let current: State = readState() ?? defaultState
  const observers = new Set<() => void>()

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }] })
      return commit({ ...current, items: current.items.map(existing => existing.id === item.id ? item : existing) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    // 合批导入：纯引擎对固定 24 行做裁决，有效量测以「批次号:卷号」为稳定键入库。
    // 同批重跑时键已存在，只追加运行记录，不新增有效量测。
    importBatch(): BatchImportResult {
      const fail = (error: string): BatchImportResult => ({ error, added: 0, total: 0, rerun: false })
      if (current.role === 'reader') return fail('访客仅可查看合批结果，导入请切换到录入员。')
      if (current.role !== 'operator') return fail('批次导入属于录入工作，请切换到录入员后执行。')
      const result = reconcileBatch()
      const now = new Date().toISOString()
      const knownKeys = new Set(current.measurements.map(measurement => measurement.key))
      const addedRecords: BatchMeasurementRecord[] = result.measurements
        .filter(measurement => !knownKeys.has(measurement.key))
        .map(measurement => ({ ...measurement, importedAt: now }))
      const event: BatchImportEvent = {
        id: crypto.randomUUID(),
        batchId: BATCH.batchId,
        at: now,
        added: addedRecords.length,
        existing: result.measurements.length - addedRecords.length,
      }
      const next: State = {
        ...current,
        measurements: [...current.measurements, ...addedRecords],
        batchEvents: [event, ...current.batchEvents],
      }
      const error = commit(next)
      if (error) return fail(error)
      return { error: '', added: addedRecords.length, total: result.measurements.length, rerun: addedRecords.length === 0 }
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const run: Snapshot = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          inputs: items.map(item => item.name + ' · ' + item.id),
          result: evaluate(items, parameters),
        }
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      if (!current.runs.some(run => run.id === runId)) return '这份演算记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      const handoffs = [{ runId, at: new Date().toISOString(), note: note.trim() }, ...current.handoffs]
      return commit({ ...current, handoffs })
    },
  }
}

export const workspace = createWorkspace()
