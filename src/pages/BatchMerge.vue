<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  BATCH,
  CATEGORY_META,
  REASON_LABEL,
  reconcileBatch,
  formatM,
  timeHM,
  type Category,
  type ClassifiedRow,
  type ReasonCode,
  type ReconcileResult,
  type RulerDecision,
  type RollMerge,
} from '../domain/batch'
import { exportBatchReport } from '../core/exports'
import { rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const result: ReconcileResult = reconcileBatch()
const filter = ref<Category | 'all'>('all')
const feedback = ref<{ kind: 'ok' | 'error'; text: string } | null>(null)

const counts = result.counts
const total = result.total
const categoryLabel = (key: Category) => CATEGORY_META.find(item => item.key === key)?.label ?? key
const categoryDefinition = (key: Category) => CATEGORY_META.find(item => item.key === key)?.summary ?? ''

const tabs = computed(() => [
  { key: 'all' as const, label: '全部来源行', count: total },
  ...CATEGORY_META.map(item => ({ key: item.key as Category | 'all', label: item.label, count: counts[item.key] })),
])
const visibleRows = computed<ClassifiedRow[]>(() =>
  filter.value === 'all' ? result.rows : result.rows.filter(row => row.category === filter.value),
)
const isOperator = computed(() => app.state.role === 'operator')
const measurementCount = computed(() => app.state.measurements.length)
const imported = computed(() => measurementCount.value > 0)
const sumCheck = computed(() => counts.adopted + counts.duplicate + counts.quarantined + counts.pending)

const timeline = [
  { at: '09:06', text: '工位一首测松影灰等卷（旧尺 JC-07）' },
  { at: '09:22', text: '松影灰二号卷 H-042 凭 S04 = 7.86 m 签发' },
  { at: '10:12', text: '工位二补传文件到达，含多条重复行' },
  { at: '10:30', text: '换尺：JC-07 停用，启用检定新尺 JC-12（偏差 +0.06 m）' },
  { at: '11:28', text: '两条迟到换尺记录到达：松影灰未签/已签各一条' },
  { at: '11:40', text: '两工位 24 行收齐，执行合批裁决' },
]

function doImport() {
  const outcome = workspace.importBatch()
  if (outcome.error) {
    feedback.value = { kind: 'error', text: outcome.error }
    return
  }
  feedback.value = outcome.rerun
    ? {
        kind: 'ok',
        text: `同批重跑完成：批次 ${BATCH.batchId} 的 ${outcome.total} 条有效量测均已在库，本次新增 ${outcome.added} 条。稳定键「批次号:卷号」与来源指纹去重生效，重跑没有新增任何有效量测。`,
      }
    : {
        kind: 'ok',
        text: `首次导入完成：24 条来源行归入采用 ${counts.adopted}、重复 ${counts.duplicate}、隔离 ${counts.quarantined}、待定 ${counts.pending}，合成 ${outcome.total} 条有效量测并入库，本次新增 ${outcome.added} 条。`,
      }
}

function doExport() {
  exportBatchReport(result, app.state.measurements, app.state.batchEvents)
}

function decisionClass(decision: RulerDecision['decision']) {
  return decision === 'adopt-new' ? 'decision-adopt' : 'decision-keep'
}

function rollCardStateClass(roll: RollMerge) {
  return roll.status === 'resolved' ? 'roll-resolved' : 'roll-pending'
}
</script>

<template>
  <main class="batch-page">
    <SectionHead title="合批对账" hint="两工位交来的 24 条量测来源行在此合成有效量测：逐卷看清采用哪条读数，重复行去重，无效与签发冲突行隔离，超差行待定；同批重跑不新增量测。">
      <div class="actions">
        <AppButton secondary @click="doExport">导出合批 JSON</AppButton>
        <AppButton primary :disabled="!isOperator" data-testid="batch-import" @click="doImport">
          {{ imported ? '重新导入同批（幂等重跑）' : '导入两工位批次（24 行）' }}
        </AppButton>
      </div>
    </SectionHead>

    <p v-if="!isOperator" class="feedback" role="note">当前身份为{{ app.state.role === 'reviewer' ? '复核员' : '访客' }}，可查看全部合批结论；执行导入请切换到「录入员」。</p>
    <div v-if="feedback" class="batch-banner" :class="feedback.kind" role="status">{{ feedback.text }}</div>

    <!-- 批次与四类计数核对 -->
    <section class="panel batch-overview" aria-label="批次概况与四类计数">
      <div class="batch-meta-row">
        <div><span class="hero-kicker">BATCH {{ BATCH.batchId }}</span><h2>{{ BATCH.title }}</h2></div>
        <ul class="station-files">
          <li v-for="station in BATCH.stations" :key="station.station">
            <strong>{{ station.station }} · {{ station.rows }} 行</strong>
            <code>{{ station.file }}</code>
            <small>{{ station.scope }}</small>
          </li>
        </ul>
      </div>
      <div class="batch-kpis" role="group" aria-label="来源行四类计数">
        <button type="button" class="batch-kpi kpi-all" :aria-pressed="filter === 'all'" @click="filter = 'all'">
          <span class="kpi-num" data-count="total">{{ total }}</span><span class="kpi-label">来源记录</span><small>工位一 13 · 工位二 11</small>
        </button>
        <button
          v-for="metaItem in CATEGORY_META"
          :key="metaItem.key"
          type="button"
          class="batch-kpi"
          :data-cat="metaItem.key"
          :aria-pressed="filter === metaItem.key"
          @click="filter = metaItem.key"
        >
          <span class="kpi-num" :data-count="metaItem.key">{{ counts[metaItem.key] }}</span>
          <span class="kpi-label">{{ metaItem.label }}</span>
          <small>{{ metaItem.summary }}</small>
        </button>
      </div>
      <p class="count-reconcile" data-testid="count-reconcile">
        四类计数核对：采用 {{ counts.adopted }} + 重复 {{ counts.duplicate }} + 隔离 {{ counts.quarantined }} + 待定 {{ counts.pending }} =
        <strong>{{ sumCheck }}</strong> 条，与来源批次 <strong>{{ total }}</strong> 条完全对得上；其中 {{ counts.adopted }} 条采用行合成
        <strong>{{ result.measurements.length }}</strong> 条有效量测（每卷至多一条）。
      </p>
    </section>

    <!-- 迟到换尺：松影灰未签 / 已签 -->
    <section class="panel ruler-panel" aria-label="松影灰迟到换尺裁决">
      <div class="actions ruler-head">
        <h2>迟到换尺裁决 · 松影灰两条排程</h2>
        <StatusPill tone="warn">换尺偏差 {{ BATCH.rulerChange.offsetM.toFixed(2) }} m</StatusPill>
      </div>
      <p class="ruler-memo">{{ BATCH.rulerChange.memo }}</p>
      <ol class="batch-timeline" aria-label="当日时间线">
        <li v-for="step in timeline" :key="step.at"><time>{{ step.at }}</time><span>{{ step.text }}</span></li>
      </ol>
      <div class="ruler-cards">
        <article v-for="decision in result.rulerDecisions" :key="decision.rollCode" class="ruler-card" :class="decisionClass(decision.decision)" :data-roll="decision.rollCode">
          <header class="ruler-card-head">
            <div><h3>{{ decision.rollName }} <code>{{ decision.rollCode }}</code></h3><small>{{ decision.scheduleId }}</small></div>
            <StatusPill :tone="decision.scheduleState === 'signed' ? 'good' : 'warn'">
              {{ decision.scheduleState === 'signed' ? '已签排程' : '未签排程' }}
            </StatusPill>
          </header>
          <div class="reading-flow">
            <div class="reading-node old">
              <span class="node-tag">旧尺 {{ decision.oldRulerId }} · {{ decision.oldRowId }}</span>
              <strong>{{ formatM(decision.oldReadingM) }}<em>m</em></strong>
              <small v-if="decision.scheduleState === 'signed'">签发时读数（{{ rowTime(decision.signedAt ?? '') }}）</small>
              <small v-else>换尺前首测</small>
            </div>
            <div class="reading-arrow" aria-hidden="true">→<span>差别 {{ decision.deltaM > 0 ? '+' : '' }}{{ decision.deltaM.toFixed(2) }} m</span></div>
            <div class="reading-node new">
              <span class="node-tag">新尺 {{ decision.newRulerId }} · {{ decision.newRowId }} · 迟到</span>
              <strong>{{ formatM(decision.newReadingM) }}<em>m</em></strong>
              <small>换尺补测读数</small>
            </div>
          </div>
          <div class="decision-banner" :class="decisionClass(decision.decision)">
            <strong>{{ decision.decision === 'adopt-new' ? '裁决：未签排程采用新值' : '裁决：已签排程维持签发时读数' }}</strong>
            <span>有效卷长 <b>{{ formatM(decision.effectiveM) }} m</b>，取自 <code>{{ decision.effectiveSourceRowId }}</code>；新旧差别 {{ decision.deltaM.toFixed(2) }} m（{{ decision.deltaPercent > 0 ? '+' : '' }}{{ decision.deltaPercent }}%）。</span>
          </div>
          <p class="decision-explanation">{{ decision.explanation }}</p>
        </article>
      </div>
    </section>

    <!-- 逐卷合批 -->
    <section class="panel" aria-label="逐卷合批结果">
      <h2>逐卷合批：每卷用哪条读数</h2>
      <p>每张卷卡列出该卷全部来源行与归类标签；绿色读数块即该卷合成有效量测所采用的唯一来源行。</p>
      <div class="roll-grid">
        <article v-for="rollResult in result.rollResults" :key="rollResult.roll.code" class="roll-card" :class="rollCardStateClass(rollResult)" :data-roll="rollResult.roll.code">
          <header class="roll-card-head">
            <div>
              <h3>{{ rollResult.roll.name }} <code>{{ rollResult.roll.code }}</code></h3>
              <small>{{ rollResult.roll.shelf }}<template v-if="rollResult.roll.ledgerId"> · <RouterLink class="roll-ledger-link" to="/records">台账 {{ rollResult.roll.ledgerId }}</RouterLink><template v-if="rollResult.roll.ledgerEstimateM !== undefined">（卡尺估 {{ formatM(rollResult.roll.ledgerEstimateM) }} m）</template></template></small>
            </div>
            <span class="cat-tag" :data-cat="rollResult.status === 'resolved' ? 'adopted' : 'pending'">{{ rollResult.headline }}</span>
          </header>
          <div class="effective-readout" :class="{ empty: !rollResult.adopted }">
            <template v-if="rollResult.adopted">
              <span class="eff-value" data-effective-m>{{ formatM(rollResult.effectiveM) }}<em>m</em></span>
              <span class="eff-source">采用来源行 <code>{{ rollResult.adopted.id }}</code> · {{ rollResult.adopted.station }} · 尺号 {{ rollResult.adopted.rulerId }} · {{ rollResult.adopted.kind }}</span>
            </template>
            <template v-else>
              <span class="eff-value pending-value">无有效读数<em></em></span>
              <span class="eff-source">相关行全部待定，展开复核前不合成量测</span>
            </template>
          </div>
          <ul class="roll-row-list">
            <li v-for="row in rollResult.rows" :key="row.id" class="roll-row" :data-category="row.category">
              <div class="roll-row-main">
                <code class="row-id">{{ row.id }}</code>
                <span class="row-reading">{{ formatM(row.readingM) }} m</span>
                <span class="row-meta">{{ row.station }} · {{ row.kind }} · {{ row.rulerId }} · {{ timeHM(row.measuredAt) }}</span>
                <span class="cat-tag cat-sm" :data-cat="row.category">{{ categoryLabel(row.category) }}</span>
              </div>
              <p class="roll-row-reason">{{ row.reason }}</p>
            </li>
          </ul>
          <p class="roll-note">{{ rollResult.note }}</p>
        </article>
      </div>
    </section>

    <!-- 24 行明细 -->
    <section class="panel" aria-label="来源行归类明细">
      <div class="actions table-head-actions">
        <h2 style="margin:0">24 条来源行归类明细</h2>
        <div class="filter-tabs" role="group" aria-label="按归类筛选">
          <button
            v-for="tab in tabs"
            :key="tab.key"
            type="button"
            class="filter-tab"
            :class="{ active: filter === tab.key }"
            :aria-pressed="filter === tab.key"
            @click="filter = tab.key"
          >{{ tab.label }} <b>{{ tab.count }}</b></button>
        </div>
      </div>
      <p class="filter-hint">当前显示 {{ visibleRows.length }} / {{ total }} 行；点击上方计数卡或标签可切换筛选。{{ filter !== 'all' ? categoryDefinition(filter) : '' }}</p>
      <div class="table-scroll">
        <table aria-label="24 条来源记录归类">
          <thead>
            <tr>
              <th scope="col">来源行</th>
              <th scope="col">工位 / 到达</th>
              <th scope="col">卷号 / 品名</th>
              <th scope="col">原始读数</th>
              <th scope="col">量测时刻 / 尺号</th>
              <th scope="col">类型</th>
              <th scope="col">归类</th>
              <th scope="col">裁决说明</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in visibleRows" :key="row.id" :data-source-id="row.id" :data-category="row.category">
              <th scope="row"><code>{{ row.id }}</code></th>
              <td>{{ row.station }}<br /><small>提交 {{ rowTime(row.submittedAt) }}</small></td>
              <td>
                <strong>{{ row.rollCode || '（未填卷号）' }}</strong>
                <br /><small>{{ result.rollResults.find(item => item.roll.code === row.rollCode)?.roll.name ?? '无法归属' }}</small>
              </td>
              <td class="num-cell">
                <span :class="{ 'raw-invalid': row.readingM === null || row.readingM < BATCH.lengthRange.min || row.readingM > BATCH.lengthRange.max }">{{ row.rawReading }}</span>
                <small v-if="row.readingM !== null"> m</small>
              </td>
              <td><span class="num-cell">{{ timeHM(row.measuredAt) }}</span><br /><small>{{ row.rulerId }}（{{ row.rulerEpoch === 'new' ? '新尺' : row.rulerEpoch === 'old' ? '旧尺' : '尺号未知' }}）</small></td>
              <td>{{ row.kind }}</td>
              <td><span class="cat-tag" :data-cat="row.category">{{ categoryLabel(row.category) }}</span><small v-if="row.duplicateOf"> → 正本 {{ row.duplicateOf }}</small></td>
              <td class="reason-cell">{{ row.reason }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- 导入台账与运行记录 -->
    <section class="panel" aria-label="有效量测入库台账">
      <h2>有效量测入库台账（导入产物）</h2>
      <p>导入把采用行按稳定键 <code>批次号:卷号</code> 写入本站浏览器存储；重复导入同一批次只做幂等校验，键已存在则不新增。</p>
      <div v-if="measurementCount" class="table-scroll">
        <table aria-label="已入库有效量测">
          <thead><tr><th scope="col">量测键</th><th scope="col">卷</th><th scope="col">有效卷长</th><th scope="col">采用来源行</th><th scope="col">尺号</th><th scope="col">裁决规则</th><th scope="col">入库时间</th></tr></thead>
          <tbody>
            <tr v-for="measurement in app.state.measurements" :key="measurement.key" data-testid="measurement-row" :data-measurement-key="measurement.key">
              <td><code>{{ measurement.key }}</code></td>
              <td><strong>{{ measurement.rollCode }}</strong><br /><small>{{ measurement.rollName }}</small></td>
              <td class="num-cell"><strong>{{ formatM(measurement.lengthM) }} m</strong></td>
              <td><code>{{ measurement.sourceRowId }}</code></td>
              <td>{{ measurement.rulerId }}</td>
              <td>{{ REASON_LABEL[measurement.rule as ReasonCode] ?? measurement.rule }}</td>
              <td><small>{{ rowTime(measurement.importedAt) }}</small></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="empty" data-testid="ledger-empty">
        尚未导入：合批裁决已在本页实时完成（上方 6 条采用读数即为合成结果）。点击右上角「导入两工位批次（24 行）」写入台账；随后再次点击「重新导入同批」可验证新增为 0。
      </div>
      <h3 class="log-title">导入运行记录</h3>
      <ul class="import-log">
        <li v-for="eventItem in app.state.batchEvents" :key="eventItem.id" data-testid="import-event">
          <time>{{ rowTime(eventItem.at) }}</time>
          <code>{{ eventItem.batchId }}</code>
          <span>本次新增有效量测 <b :class="{ zero: eventItem.added === 0 }">{{ eventItem.added }}</b> 条 · 已存在 {{ eventItem.existing }} 条</span>
        </li>
        <li v-if="!app.state.batchEvents.length" class="log-empty">暂无导入运行；执行一次导入后，每次重跑都会在此留下「新增 0」的幂等记录。</li>
      </ul>
    </section>

    <!-- 规则说明 -->
    <section class="panel rules-panel" aria-label="合批规则">
      <h2>合批归类规则（可复核）</h2>
      <ol class="rule-list">
        <li><strong>硬校验 → 隔离：</strong>缺卷号无法归属（S20）、读数无法解析（S21「1.12a」）、数值越界（S22 为 −2.40 m）共 3 行先隔离。</li>
        <li><strong>指纹去重 → 重复：</strong>卷号 + 读数 + 尺号 + 量测时刻完全一致的补传/重发行判为重复，只保留首条正本；本批 9 行重复（S02、S05、S06、S09、S11、S12、S14、S23、S24），旧流程把它们当成新读数追加正是事故来源之一。</li>
        <li><strong>签发冻结 → 采用与隔离：</strong>已签排程的签发时读数锁定为有效量测（SYH-02 采用 S04 = 7.86 m）；签发后到达的不同读数（迟到换尺 S07 = 7.80 m）判隔离，绝不回写已签卷长。</li>
        <li><strong>换尺裁决 → 未签采新：</strong>未签排程不受冻结约束，换尺比对确认旧尺偏大 0.06 m 后，采用当前新尺读数（SYH-01 采用 S03 = 8.36 m，对旧值 S01 = 8.42 m 差别 −0.06 m）；旧尺行 S01 以「口径被取代」隔离。</li>
        <li><strong>超差与松卷/拼接 → 待定：</strong>同卷两站读数极差超过 0.50 m 容差的相关行全部挂起：LB-01（S16/S17，差 0.76 m，松卷）、TZ-01（S18/S19，差 0.66 m，有拼接），须展开复核后再合批。</li>
        <li><strong>入库幂等：</strong>有效量测以 <code>批次号:卷号</code> 为稳定键 upsert；同批重跑时 6 个键均已存在，新增恒为 0，来源行四类计数始终合计 24。</li>
      </ol>
      <div class="category-legend">
        <div v-for="metaItem in CATEGORY_META" :key="metaItem.key" class="legend-item">
          <span class="cat-tag" :data-cat="metaItem.key">{{ metaItem.label }} {{ counts[metaItem.key] }}</span>
          <p>{{ metaItem.rule }}</p>
        </div>
      </div>
    </section>
  </main>
</template>
