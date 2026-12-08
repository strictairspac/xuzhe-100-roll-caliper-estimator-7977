// 两工位量测批次：24 条来源行 → 合批裁决（采用 / 重复 / 隔离 / 待定）
// 纯数据 + 纯函数，不依赖 Vue 与浏览器存储，可独立复核。

export type Category = 'adopted' | 'duplicate' | 'quarantined' | 'pending'
export type CategoryTone = 'good' | 'warn' | 'neutral'
export type Station = '工位一' | '工位二'
export type RulerEpoch = 'old' | 'new' | 'unknown'
export type RowKind = '初测' | '补传' | '换尺补测'
export type ScheduleState = 'unsigned' | 'signed'

export type ReasonCode =
  | 'adopted-signed'
  | 'adopted-ruler-new'
  | 'adopted-first'
  | 'duplicate-fingerprint'
  | 'duplicate-consistent'
  | 'invalid'
  | 'ruler-superseded'
  | 'signed-freeze'
  | 'conflict'

export interface BatchMeta {
  batchId: string
  title: string
  collectedAt: string
  cutoffLabel: string
  stations: { station: Station; file: string; rows: number; scope: string }[]
  rulerChange: {
    at: string
    oldRuler: string
    newRuler: string
    offsetM: number
    memo: string
  }
  toleranceM: number
  lengthRange: { min: number; max: number }
  sourceCount: number
}

export interface BatchSourceRow {
  id: string
  station: Station
  rollCode: string
  rawReading: string
  readingM: number | null
  rulerId: string
  rulerEpoch: RulerEpoch
  measuredAt: string
  submittedAt: string
  kind: RowKind
  note: string
}

export interface RollSchedule {
  code: string
  name: string
  shelf: string
  ledgerId?: string
  ledgerEstimateM?: number
  scheduleId: string
  scheduleState: ScheduleState
  signedAt?: string
  signedBy?: string
  credentialId?: string
  signedSourceRowId?: string
  signedReadingM?: number
  rulerCase?: 'unsigned-change' | 'signed-freeze'
  rulerOldRowId?: string
  rulerNewRowId?: string
  risk?: 'loose' | 'splice'
  mergeNote: string
}

export interface ClassifiedRow extends BatchSourceRow {
  category: Category
  reasonCode: ReasonCode
  reason: string
  duplicateOf?: string
}

export interface RollMerge {
  roll: RollSchedule
  rows: ClassifiedRow[]
  adopted?: ClassifiedRow
  effectiveM?: number
  status: 'resolved' | 'pending'
  headline: string
  note: string
}

export interface BatchMeasurement {
  key: string
  batchId: string
  rollCode: string
  rollName: string
  lengthM: number
  sourceRowId: string
  rulerId: string
  rule: ReasonCode
}

export interface RulerDecision {
  rollCode: string
  rollName: string
  scheduleId: string
  scheduleState: ScheduleState
  signedAt?: string
  credentialId?: string
  oldRowId: string
  oldReadingM: number
  oldRulerId: string
  newRowId: string
  newReadingM: number
  newRulerId: string
  deltaM: number
  deltaPercent: number
  decision: 'adopt-new' | 'keep-signed'
  effectiveM: number
  effectiveSourceRowId: string
  explanation: string
}

export interface ReconcileResult {
  batch: BatchMeta
  rows: ClassifiedRow[]
  rollResults: RollMerge[]
  measurements: BatchMeasurement[]
  rulerDecisions: RulerDecision[]
  counts: Record<Category, number>
  total: number
}

export const CATEGORY_META: { key: Category; label: string; tone: CategoryTone; summary: string; rule: string }[] = [
  {
    key: 'adopted',
    label: '采用',
    tone: 'good',
    summary: '被选为某卷当前有效量测的来源行，每卷至多一条。',
    rule: '通过校验与指纹去重后，按「已签冻结 → 未签换尺采新 → 最早正本」的顺序选取。',
  },
  {
    key: 'duplicate',
    label: '重复',
    tone: 'neutral',
    summary: '与批次内正本业务指纹完全一致的补传、重发或跨工位重复行。',
    rule: '指纹 = 卷号 + 读数 + 尺号 + 量测时刻；只认首条正本，重复行不生成有效量测。',
  },
  {
    key: 'quarantined',
    label: '隔离',
    tone: 'warn',
    summary: '不得进入有效量测：无效行、换尺后被取代的旧尺行、试图改写已签卷长的迟到行。',
    rule: '命中硬门禁即隔离，保留来源行与原因，单独陈列，不参与合成。',
  },
  {
    key: 'pending',
    label: '待定',
    tone: 'warn',
    summary: '规则无法自动裁决：同卷多站读数超差，或松卷、中途拼接须展开复核。',
    rule: '同卷有效读数极差超过容差 0.50 m 时，相关行全部挂起，待复核员确认。',
  },
]

export const BATCH: BatchMeta = {
  batchId: 'PC-20261208-1140',
  title: '12月8日 · 两工位余料量测合批',
  collectedAt: '2026-12-08T11:40:00+08:00',
  cutoffLabel: '11:40 收批',
  stations: [
    { station: '工位一', file: 'GW1-量测批次-20261208.json', rows: 13, scope: '西量台 · 两向卡尺换算后录长' },
    { station: '工位二', file: 'GW2-量测批次-20261208.json', rows: 11, scope: '东量台 · 交叉复量与补传' },
  ],
  rulerChange: {
    at: '2026-12-08T10:30:00+08:00',
    oldRuler: 'JC-07',
    newRuler: 'JC-12',
    offsetM: 0.06,
    memo: '换尺比对单 RC-1208-01：旧尺 JC-07 端部零位磨损，同一标准段三次比对，旧尺读数平均比检定新尺 JC-12 偏大 0.06 m；10:30 起一律改用 JC-12，JC-07 停用送检。',
  },
  toleranceM: 0.5,
  lengthRange: { min: 0.2, max: 50 },
  sourceCount: 24,
}

export const ROLLS: RollSchedule[] = [
  {
    code: 'SYH-01', name: '松影灰哑膜', shelf: 'A 架 · 单色', ledgerId: 'R1', ledgerEstimateM: 8.34,
    scheduleId: '排程 D-11（长展板贴面）', scheduleState: 'unsigned',
    rulerCase: 'unsigned-change', rulerOldRowId: 'S01', rulerNewRowId: 'S03',
    mergeNote: '排程 D-11 尚未签发：换尺后改采新尺读数 S03 = 8.36 m，与台账 R1 卡尺点估 8.34 m 吻合；旧尺行 S01 隔离留痕。',
  },
  {
    code: 'SYH-02', name: '松影灰哑膜 · 第二卷', shelf: 'A 架 · 单色',
    scheduleId: '备料排程 H-042', scheduleState: 'signed',
    signedAt: '2026-12-08T09:22:00+08:00', signedBy: '复核员', credentialId: '交接凭证 SG-1208-02',
    signedSourceRowId: 'S04', signedReadingM: 7.86,
    rulerCase: 'signed-freeze', rulerOldRowId: 'S04', rulerNewRowId: 'S07',
    mergeNote: 'H-042 已于 09:22 凭 S04（旧尺 7.86 m）签发并生成凭证；迟到新尺行 S07 = 7.80 m 被隔离，已签卷长维持 7.86 m。',
  },
  {
    code: 'XSJ-01', name: '杏色绢纹膜', shelf: 'B 架 · 表面纹理', ledgerId: 'R2', ledgerEstimateM: 6.05,
    scheduleId: '排程 D-12（窄幅字带）', scheduleState: 'unsigned',
    mergeNote: '正本 S08 = 6.08 m，S09 为跨工位补传重复行；与台账 R2 估长 6.05 m 一致。',
  },
  {
    code: 'SLS-01', name: '石蓝素纹膜', shelf: 'B 架 · 表面纹理', ledgerId: 'R3', ledgerEstimateM: 5.94,
    scheduleId: '排程 D-13（窄幅字带）', scheduleState: 'unsigned',
    mergeNote: '正本 S10 = 5.92 m，S11/S12 为补传重复；S22 为负值误录行隔离；与台账 R3 估长 5.94 m 一致。',
  },
  {
    code: 'DQ-01', name: '黛青细格膜', shelf: 'B 架 · 表面纹理', ledgerId: 'R4', ledgerEstimateM: 3.33,
    scheduleId: '排程 D-14（字带补料）', scheduleState: 'unsigned',
    mergeNote: '正本 S13 = 3.35 m，S14/S24 为两工位补传重复；与台账 R4 估长 3.33 m 一致。',
  },
  {
    code: 'XYG-01', name: '象牙透光膜', shelf: 'A 架 · 单色', ledgerId: 'R5', ledgerEstimateM: 1.13,
    scheduleId: '排程 D-15（透光衬边）', scheduleState: 'unsigned',
    mergeNote: '正本 S15 = 1.12 m，S23 为补传重复；S21 读数混入字符无法解析而隔离；与台账 R5 估长 1.13 m 一致。',
  },
  {
    code: 'LB-01', name: '砾白砂纹膜', shelf: 'C 架 · 待展卷', ledgerId: 'R6', ledgerEstimateM: 8.83,
    scheduleId: '排程 D-16（待展开）', scheduleState: 'unsigned', risk: 'loose',
    mergeNote: '卷绕疏松，S16 = 8.42 与 S17 = 9.18 相差 0.76 m，超过 0.50 m 容差；两行待定，须摊开复量（台账 R6 估 8.83 m 仅供参考）。',
  },
  {
    code: 'TZ-01', name: '藤紫压纹膜', shelf: 'C 架 · 待展卷', ledgerId: 'R7', ledgerEstimateM: 8.16,
    scheduleId: '排程 D-17（待展开）', scheduleState: 'unsigned', risk: 'splice',
    mergeNote: '中途有拼接且接头未标，S18 = 7.86 与 S19 = 8.52 相差 0.66 m；两行待定，须展开定位接头（台账 R7 估 8.16 m 仅供参考）。',
  },
]

// 24 条来源记录：按收批清单编号 S01–S24。
// 其中补传重复行带有新的来源行号与提交时刻，但业务指纹与正本一致。
export const SOURCE_ROWS: BatchSourceRow[] = [
  { id: 'S01', station: '工位一', rollCode: 'SYH-01', rawReading: '8.42', readingM: 8.42, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:06:00+08:00', submittedAt: '2026-12-08T09:14:00+08:00', kind: '初测', note: '松影灰一号卷首测，旧尺 JC-07 读数。' },
  { id: 'S02', station: '工位二', rollCode: 'SYH-01', rawReading: '8.42', readingM: 8.42, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:06:00+08:00', submittedAt: '2026-12-08T10:14:00+08:00', kind: '补传', note: '工位二补传文件整行重复 S01，来源行号不同。' },
  { id: 'S03', station: '工位一', rollCode: 'SYH-01', rawReading: '8.36', readingM: 8.36, rulerId: 'JC-12', rulerEpoch: 'new', measuredAt: '2026-12-08T10:52:00+08:00', submittedAt: '2026-12-08T11:31:00+08:00', kind: '换尺补测', note: '10:30 换尺后用 JC-12 复测；迟到，随 11:40 批次收齐。' },
  { id: 'S04', station: '工位一', rollCode: 'SYH-02', rawReading: '7.86', readingM: 7.86, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:09:00+08:00', submittedAt: '2026-12-08T09:16:00+08:00', kind: '初测', note: '松影灰二号卷首测；09:22 复核员据此签发 H-042。' },
  { id: 'S05', station: '工位二', rollCode: 'SYH-02', rawReading: '7.86', readingM: 7.86, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:09:00+08:00', submittedAt: '2026-12-08T10:12:00+08:00', kind: '补传', note: '补传重复行；旧导入曾把它当作新读数追加。' },
  { id: 'S06', station: '工位一', rollCode: 'SYH-02', rawReading: '7.86', readingM: 7.86, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:09:00+08:00', submittedAt: '2026-12-08T10:26:00+08:00', kind: '补传', note: '工位一重发同一行，该读数第三次到达。' },
  { id: 'S07', station: '工位二', rollCode: 'SYH-02', rawReading: '7.80', readingM: 7.8, rulerId: 'JC-12', rulerEpoch: 'new', measuredAt: '2026-12-08T10:58:00+08:00', submittedAt: '2026-12-08T11:28:00+08:00', kind: '换尺补测', note: '换尺后复测二号卷；迟到记录，旧流程曾用它改写已签卷长。' },
  { id: 'S08', station: '工位一', rollCode: 'XSJ-01', rawReading: '6.08', readingM: 6.08, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:14:00+08:00', submittedAt: '2026-12-08T09:21:00+08:00', kind: '初测', note: '杏色绢纹膜正本读数。' },
  { id: 'S09', station: '工位二', rollCode: 'XSJ-01', rawReading: '6.08', readingM: 6.08, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:14:00+08:00', submittedAt: '2026-12-08T10:18:00+08:00', kind: '补传', note: '与 S08 完全相同的补传副本。' },
  { id: 'S10', station: '工位一', rollCode: 'SLS-01', rawReading: '5.92', readingM: 5.92, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:18:00+08:00', submittedAt: '2026-12-08T09:26:00+08:00', kind: '初测', note: '石蓝素纹膜正本读数。' },
  { id: 'S11', station: '工位二', rollCode: 'SLS-01', rawReading: '5.92', readingM: 5.92, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:18:00+08:00', submittedAt: '2026-12-08T10:20:00+08:00', kind: '补传', note: '与 S10 完全相同的补传副本。' },
  { id: 'S12', station: '工位一', rollCode: 'SLS-01', rawReading: '5.92', readingM: 5.92, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:18:00+08:00', submittedAt: '2026-12-08T10:33:00+08:00', kind: '补传', note: '工位一再次重发 S10。' },
  { id: 'S13', station: '工位一', rollCode: 'DQ-01', rawReading: '3.35', readingM: 3.35, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:24:00+08:00', submittedAt: '2026-12-08T09:31:00+08:00', kind: '初测', note: '黛青细格膜正本读数。' },
  { id: 'S14', station: '工位二', rollCode: 'DQ-01', rawReading: '3.35', readingM: 3.35, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:24:00+08:00', submittedAt: '2026-12-08T10:22:00+08:00', kind: '补传', note: '与 S13 完全相同的跨工位补传。' },
  { id: 'S15', station: '工位一', rollCode: 'XYG-01', rawReading: '1.12', readingM: 1.12, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:30:00+08:00', submittedAt: '2026-12-08T09:37:00+08:00', kind: '初测', note: '象牙透光膜仅剩少数层，正本读数。' },
  { id: 'S16', station: '工位一', rollCode: 'LB-01', rawReading: '8.42', readingM: 8.42, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:35:00+08:00', submittedAt: '2026-12-08T09:42:00+08:00', kind: '初测', note: '砾白砂纹卷绕疏松，按外径估读，建议展开。' },
  { id: 'S17', station: '工位二', rollCode: 'LB-01', rawReading: '9.18', readingM: 9.18, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:52:00+08:00', submittedAt: '2026-12-08T10:05:00+08:00', kind: '初测', note: '工位二沿另一垂直方向复量；与 S16 差 0.76 m。' },
  { id: 'S18', station: '工位一', rollCode: 'TZ-01', rawReading: '7.86', readingM: 7.86, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:41:00+08:00', submittedAt: '2026-12-08T09:48:00+08:00', kind: '初测', note: '藤紫压纹有两段拼接，接头位置未标。' },
  { id: 'S19', station: '工位二', rollCode: 'TZ-01', rawReading: '8.52', readingM: 8.52, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:58:00+08:00', submittedAt: '2026-12-08T10:08:00+08:00', kind: '初测', note: '复量与 S18 差 0.66 m，拼接处未展开。' },
  { id: 'S20', station: '工位二', rollCode: '', rawReading: '7.64', readingM: 7.64, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:47:00+08:00', submittedAt: '2026-12-08T10:41:00+08:00', kind: '补传', note: '补传表漏填卷号与品名，无法归属到具体卷。' },
  { id: 'S21', station: '工位一', rollCode: 'XYG-01', rawReading: '1.12a', readingM: null, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:46:00+08:00', submittedAt: '2026-12-08T09:52:00+08:00', kind: '初测', note: '读数栏混入单位字符，无法解析为数值。' },
  { id: 'S22', station: '工位二', rollCode: 'SLS-01', rawReading: '-2.40', readingM: -2.4, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T10:02:00+08:00', submittedAt: '2026-12-08T10:37:00+08:00', kind: '补传', note: '补录时符号误录，长度为负，超出有效量程。' },
  { id: 'S23', station: '工位二', rollCode: 'XYG-01', rawReading: '1.12', readingM: 1.12, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:30:00+08:00', submittedAt: '2026-12-08T10:24:00+08:00', kind: '补传', note: '与 S15 完全相同的跨工位补传。' },
  { id: 'S24', station: '工位一', rollCode: 'DQ-01', rawReading: '3.35', readingM: 3.35, rulerId: 'JC-07', rulerEpoch: 'old', measuredAt: '2026-12-08T09:24:00+08:00', submittedAt: '2026-12-08T10:02:00+08:00', kind: '补传', note: '工位一补传 S13，内容一致。' },
]

export function formatM(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value) ? '—' : value.toFixed(2)
}

export const REASON_LABEL: Record<ReasonCode, string> = {
  'adopted-signed': '签发冻结 · 采用签发时读数',
  'adopted-ruler-new': '未签换尺 · 采用新尺读数',
  'adopted-first': '唯一正本 · 采用',
  'duplicate-fingerprint': '指纹重复 · 去重',
  'duplicate-consistent': '容差内一致复量 · 合并',
  invalid: '校验失败 · 隔离',
  'ruler-superseded': '旧尺口径被取代 · 隔离',
  'signed-freeze': '已签冻结 · 隔离不回写',
  conflict: '同卷超差 · 待定',
}

export function timeHM(iso: string): string {
  return new Date(iso).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
}

function fingerprint(row: BatchSourceRow): string {
  return [row.rollCode.trim(), formatM(row.readingM), row.rulerId, row.measuredAt].join('|')
}

function invalidReason(row: BatchSourceRow, range: { min: number; max: number }): string {
  if (!row.rollCode.trim()) return '缺少卷号/品名，无法归属到任何卷，隔离待补来源信息。'
  if (row.readingM === null || !Number.isFinite(row.readingM)) return `原始读数「${row.rawReading}」无法解析为数值，隔离退回工位核对。`
  if (row.readingM < range.min || row.readingM > range.max) {
    return `读数 ${formatM(row.readingM)} m 超出有效量程 ${range.min}–${range.max} m（疑似符号或录入错误），隔离。`
  }
  return '未通过来源行校验，隔离。'
}

function buildRulerDecision(roll: RollSchedule, rowsById: Map<string, ClassifiedRow>, change: BatchMeta['rulerChange']): RulerDecision {
  const oldRow = rowsById.get(roll.rulerOldRowId ?? '')!
  const newRow = rowsById.get(roll.rulerNewRowId ?? '')!
  const oldReading = oldRow.readingM as number
  const newReading = newRow.readingM as number
  const delta = Number((newReading - oldReading).toFixed(2))
  const deltaPercent = Number(((delta / oldReading) * 100).toFixed(2))
  const adoptNew = roll.scheduleState === 'unsigned'
  const decision: RulerDecision['decision'] = adoptNew ? 'adopt-new' : 'keep-signed'
  const effectiveM = adoptNew ? newReading : (roll.signedReadingM as number)
  const effectiveSourceRowId = adoptNew ? newRow.id : (roll.signedSourceRowId as string)
  const difference = `新值 ${formatM(newReading)} m 对旧值 ${formatM(oldReading)} m 的差别为 ${delta > 0 ? '+' : ''}${delta.toFixed(2)} m（${deltaPercent > 0 ? '+' : ''}${deltaPercent}%）`
  let explanation: string
  if (adoptNew) {
    explanation = `排程 ${roll.scheduleId} 尚未签发，排程内容仍可随最新有效读数更新。迟到换尺行 ${newRow.id} 使用检定新尺 ${newRow.rulerId}，读数 ${formatM(newReading)} m；原 ${oldRow.id} 为旧尺 ${oldRow.rulerId} 读数 ${formatM(oldReading)} m。${change.memo} ${difference}。裁决：未签排程采用新值 ${formatM(newReading)} m 作为该卷有效卷长（与台账 ${roll.ledgerId ?? ''} 卡尺估长 ${roll.ledgerEstimateM ?? '—'} m 相互印证），旧尺行 ${oldRow.id} 以「旧尺口径被取代」隔离留痕；复核员签发 ${roll.scheduleId} 时按 ${formatM(newReading)} m 入单。`
  } else {
    explanation = `排程 ${roll.scheduleId} 已于 ${new Date(roll.signedAt!).toLocaleString('zh-CN', { hour12: false })} 由${roll.signedBy ?? '复核员'}签发（${roll.credentialId}），签发时读数取自 ${oldRow.id}（旧尺 ${oldRow.rulerId}）= ${formatM(roll.signedReadingM)} m，签发值冻结。迟到换尺行 ${newRow.id}（新尺 ${newRow.rulerId}）读数 ${formatM(newReading)} m，${difference}，与换尺比对偏差一致。裁决：已签排程仍按签发时读数 ${formatM(roll.signedReadingM)} m，${newRow.id} 判「签发冻结」隔离，不得回写已签卷长或凭证；换尺差异 ${delta.toFixed(2)} m 仅登记备查，如需更正须另走签发变更/补签流程。`
  }
  return {
    rollCode: roll.code, rollName: roll.name, scheduleId: roll.scheduleId, scheduleState: roll.scheduleState,
    signedAt: roll.signedAt, credentialId: roll.credentialId,
    oldRowId: oldRow.id, oldReadingM: oldReading, oldRulerId: oldRow.rulerId,
    newRowId: newRow.id, newReadingM: newReading, newRulerId: newRow.rulerId,
    deltaM: delta, deltaPercent: deltaPercent, decision, effectiveM, effectiveSourceRowId, explanation,
  }
}

export function reconcileBatch(source: BatchSourceRow[] = SOURCE_ROWS, rolls: RollSchedule[] = ROLLS, batch: BatchMeta = BATCH): ReconcileResult {
  // 第一遍：硬校验 + 业务指纹去重；通过门禁且非重复的行先作为候选。
  const fingerprintOwner = new Map<string, string>()
  const rows: ClassifiedRow[] = source.map((raw) => {
    const validShape = raw.rollCode.trim() !== ''
      && raw.readingM !== null && Number.isFinite(raw.readingM)
      && raw.readingM >= batch.lengthRange.min && raw.readingM <= batch.lengthRange.max
    if (!validShape) {
      return { ...raw, category: 'quarantined', reasonCode: 'invalid', reason: invalidReason(raw, batch.lengthRange) }
    }
    const fp = fingerprint(raw)
    const owner = fingerprintOwner.get(fp)
    if (owner) {
      return {
        ...raw, category: 'duplicate', reasonCode: 'duplicate-fingerprint', duplicateOf: owner,
        reason: `业务指纹与正本 ${owner} 一致（卷号、读数 ${formatM(raw.readingM)} m、尺号 ${raw.rulerId}、量测时刻 ${timeHM(raw.measuredAt)}），属补传/重发重复行，不新增有效量测。`,
      }
    }
    fingerprintOwner.set(fp, raw.id)
    return { ...raw, category: 'adopted', reasonCode: 'adopted-first', reason: '通过校验与去重，进入逐卷裁决候选。' }
  })

  const rowsById = new Map(rows.map(row => [row.id, row]))
  const rollResults: RollMerge[] = []

  for (const roll of rolls) {
    const members = rows.filter(row => row.rollCode === roll.code)
    const candidates = members.filter(row => row.category === 'adopted')
    let adopted: ClassifiedRow | undefined
    let status: RollMerge['status'] = 'resolved'
    let headline = '已合成有效读数'

    if (roll.scheduleState === 'signed') {
      // 已签排程：签发时来源行锁定为采用读数；其余候选（迟到换尺等）一律隔离。
      adopted = candidates.find(row => row.id === roll.signedSourceRowId)
      if (adopted) {
        adopted.category = 'adopted'
        adopted.reasonCode = 'adopted-signed'
        adopted.reason = `排程 ${roll.scheduleId} 已于 ${new Date(roll.signedAt!).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })} 签发（${roll.credentialId}），本行是签发时读数，冻结为该卷有效量测。`
      }
      for (const candidate of candidates) {
        if (candidate.id === adopted?.id) continue
        candidate.category = 'quarantined'
        candidate.reasonCode = 'signed-freeze'
        candidate.reason = `该卷排程已签发并冻结（${roll.credentialId ?? roll.scheduleId}）；${candidate.id} 是签发后到达的${candidate.kind}，读数 ${formatM(candidate.readingM)} m 与签发值 ${formatM(roll.signedReadingM)} m 不一致，按签发冻结规则隔离，不得改写已签卷长。`
      }
      headline = '已签冻结 · 采用签发时读数'
    } else if (roll.rulerCase === 'unsigned-change') {
      // 未签排程遇到换尺：采当前检定新尺的迟到新值，旧尺行隔离为被取代口径。
      const newOnes = candidates.filter(row => row.rulerEpoch === 'new').sort((a, b) => a.measuredAt.localeCompare(b.measuredAt))
      const oldOnes = candidates.filter(row => row.rulerEpoch === 'old')
      adopted = newOnes[newOnes.length - 1]
      if (adopted) {
        adopted.category = 'adopted'
        adopted.reasonCode = 'adopted-ruler-new'
        adopted.reason = `排程 ${roll.scheduleId} 未签发，按换尺比对单采当前检定尺 ${adopted.rulerId} 的迟到新读数 ${adopted.id} = ${formatM(adopted.readingM)} m。`
      }
      for (const old of oldOnes) {
        old.category = 'quarantined'
        old.reasonCode = 'ruler-superseded'
        old.reason = `旧尺 ${old.rulerId} 已于 10:30 停用（比对偏差 +${batch.rulerChange.offsetM.toFixed(2)} m）；本行 ${formatM(old.readingM)} m 被新尺行 ${roll.rulerNewRowId} 的 ${formatM(rowsById.get(roll.rulerNewRowId!)?.readingM)} m 取代，隔离留痕，不再作为有效读数。`
      }
      headline = '未签 · 换尺后采用新值'
    } else {
      const values = candidates.map(row => row.readingM as number)
      const spread = values.length ? Math.max(...values) - Math.min(...values) : 0
      if (candidates.length >= 2 && spread > batch.toleranceM) {
        status = 'pending'
        headline = `待定 · 同卷极差 ${spread.toFixed(2)} m 超容差`
        for (const candidate of candidates) {
          candidate.category = 'pending'
          candidate.reasonCode = 'conflict'
          const others = candidates.filter(other => other.id !== candidate.id).map(other => `${other.id}(${formatM(other.readingM)} m)`).join('、')
          const riskText = roll.risk === 'loose' ? '卷绕疏松须摊开复量' : roll.risk === 'splice' ? '中途拼接须展开定位接头' : '须工位复核'
          candidate.reason = `与同卷 ${others} 读数极差 ${spread.toFixed(2)} m，超过合批容差 ±${batch.toleranceM.toFixed(2)} m；${riskText}，本行暂挂待定。`
        }
      } else if (candidates.length === 1) {
        adopted = candidates[0]
        adopted.reasonCode = 'adopted-first'
        adopted.reason = `通过校验与指纹去重后唯一正本，作为该卷有效读数；其余到达行均为重复或隔离行。`
      } else if (candidates.length > 1) {
        // 容差内的多站一致复量：取最早量测行，其余按冗余合并（本批数据未出现该分支）。
        const sorted = [...candidates].sort((a, b) => a.measuredAt.localeCompare(b.measuredAt))
        adopted = sorted[0]
        adopted.reasonCode = 'adopted-first'
        adopted.reason = `多站读数在 ±${batch.toleranceM.toFixed(2)} m 容差内一致，取最早量测行 ${adopted.id} 为有效读数。`
        for (const extra of sorted.slice(1)) {
          extra.category = 'duplicate'
          extra.reasonCode = 'duplicate-consistent'
          extra.reason = `与采用行 ${adopted.id} 差值在容差内，按一致复量合并，不另立有效量测。`
        }
      } else {
        headline = '无通过门禁的候选行'
      }
    }

    rollResults.push({
      roll,
      rows: members.sort((a, b) => a.id.localeCompare(b.id)),
      adopted,
      effectiveM: adopted?.readingM ?? undefined,
      status,
      headline,
      note: roll.mergeNote,
    })
  }

  const measurements: BatchMeasurement[] = rollResults
    .filter(result => result.adopted && result.effectiveM !== undefined)
    .map(result => ({
      key: `${batch.batchId}:${result.roll.code}`,
      batchId: batch.batchId,
      rollCode: result.roll.code,
      rollName: result.roll.name,
      lengthM: result.effectiveM as number,
      sourceRowId: result.adopted!.id,
      rulerId: result.adopted!.rulerId,
      rule: result.adopted!.reasonCode,
    }))

  const rulerDecisions = ROLLS.filter(roll => roll.rulerCase).map(roll => buildRulerDecision(roll, rowsById, batch.rulerChange))

  const counts: Record<Category, number> = { adopted: 0, duplicate: 0, quarantined: 0, pending: 0 }
  for (const row of rows) counts[row.category] += 1

  return { batch, rows, rollResults, measurements, rulerDecisions, counts, total: rows.length }
}
