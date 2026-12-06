<template>
    <div class="eval-page">
        <header class="eval-page__header">
            <h1 class="eval-page__title">Agent 回归报告</h1>
            <p class="eval-page__hint">
                回归在终端跑 —— <code class="eval-page__code">npm run eval</code>；本页看最近一次报告。
            </p>
        </header>

        <section class="eval-page__toolbar" aria-label="报告操作">
            <el-button
                class="eval-page__button eval-page__button--secondary"
                :loading="ingesting"
                @click="ingest"
            >
                灌库
            </el-button>
            <el-button
                class="eval-page__button eval-page__button--primary"
                :loading="loadingReport"
                @click="refreshReport"
            >
                刷新报告
            </el-button>
            <span v-if="ingestText" class="eval-page__meta">{{ ingestText }}</span>
            <span v-if="report.ranAt" class="eval-page__meta">
                最近报告：{{ report.ranAt }}
            </span>
        </section>

        <p v-if="errorText" class="eval-page__error" role="alert">
            {{ errorText }}
        </p>

        <section class="eval-page__summary" aria-label="汇总">
            <span class="eval-page__summary-label">汇总</span>
            <span class="eval-page__summary-value">
                pass {{ report.passCount }} · fail {{ report.failCount }}
            </span>
            <span v-if="report.suite" class="eval-page__summary-suite">
                suite：{{ report.suite }}
            </span>
        </section>

        <div class="eval-page__filter">
            <span class="eval-page__filter-label">筛选</span>
            <el-select v-model="statusFilter" class="eval-page__select" size="small">
                <el-option label="全部" value="all" />
                <el-option label="通过" value="pass" />
                <el-option label="失败" value="fail" />
            </el-select>
        </div>

        <el-table
            class="eval-page__table"
            :data="filteredResults"
            stripe
            empty-text="还没有报告，先在终端运行 npm run eval"
        >
            <el-table-column label="用例" min-width="180">
                <template #default="{ row }">
                    <span class="eval-page__id">{{ row.id || '-' }}</span>
                </template>
            </el-table-column>
            <el-table-column label="结果" width="100">
                <template #default="{ row }">
                    <span
                        class="eval-page__badge"
                        :class="row.pass ? 'is-pass' : 'is-fail'"
                    >
                        {{ row.pass ? 'pass' : 'fail' }}
                    </span>
                </template>
            </el-table-column>
            <el-table-column label="原因" min-width="360">
                <template #default="{ row }">
                    <span class="eval-page__reason">{{ row.reason || '-' }}</span>
                </template>
            </el-table-column>
        </el-table>
    </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import curl from '$elpisCurl';

const REPORT_API_BASE = '/api';
const INGEST_API_BASE = '/api/ai';

const report = ref(emptyReport());
const ingesting = ref(false);
const loadingReport = ref(false);
const errorText = ref('');
const ingestText = ref('');
const statusFilter = ref('all');

const filteredResults = computed(() => {
    const results = Array.isArray(report.value.results) ? report.value.results : [];

    if (statusFilter.value === 'pass') {
        return results.filter((item) => item && item.pass === true);
    }

    if (statusFilter.value === 'fail') {
        return results.filter((item) => !item || item.pass !== true);
    }

    return results;
});

function emptyReport() {
    return {
        suite: '',
        ranAt: '',
        results: [],
        passCount: 0,
        failCount: 0,
    };
}

function normalizeReport(data) {
    if (!data || typeof data !== 'object') {
        return emptyReport();
    }

    const results = Array.isArray(data.results)
        ? data.results.map((item) => ({
            ...(item && typeof item === 'object' ? item : {}),
            pass: Boolean(item && item.pass === true),
        }))
        : [];
    const passCount = Number.isFinite(Number(data.passCount))
        ? Number(data.passCount)
        : results.filter((item) => item.pass).length;
    const failCount = Number.isFinite(Number(data.failCount))
        ? Number(data.failCount)
        : results.filter((item) => !item.pass).length;

    return {
        suite: typeof data.suite === 'string' ? data.suite : '',
        ranAt: typeof data.ranAt === 'string' ? data.ranAt : '',
        results,
        passCount,
        failCount,
    };
}

async function refreshReport() {
    loadingReport.value = true;
    errorText.value = '';

    try {
        const res = await curl({
            url: `${REPORT_API_BASE}/eval/report`,
            method: 'GET',
            errorMessage: '报告读取失败',
        });

        if (!res || res.success !== true) {
            errorText.value = (res && res.message) || '报告读取失败';
            return;
        }

        report.value = normalizeReport(res.data);
    } catch (error) {
        errorText.value = (error && error.message) || '报告读取失败';
    } finally {
        loadingReport.value = false;
    }
}

async function ingest() {
    ingesting.value = true;
    errorText.value = '';
    ingestText.value = '';

    try {
        const res = await curl({
            url: `${INGEST_API_BASE}/rag/ingest`,
            method: 'POST',
            data: { path: './data/fixtures' },
            timeout: 180000,
            errorMessage: '灌库失败',
        });

        if (!res || res.success !== true) {
            errorText.value = (res && res.message) || '灌库失败';
            return;
        }

        const ingested = Number(res.data && res.data.ingested);
        const chunks = Number(res.data && res.data.chunks);

        ingestText.value = `已灌库：${Number.isFinite(ingested) ? ingested : 0} 个文档 / ${Number.isFinite(chunks) ? chunks : 0} 个片段`;
    } catch (error) {
        errorText.value = (error && error.message) || '灌库失败';
    } finally {
        ingesting.value = false;
    }
}

onMounted(() => {
    refreshReport();
});
</script>

<style scoped>
.eval-page {
    color-scheme: light;
    --el-text-color-primary: #111827;
    --el-text-color-regular: #374151;
    --el-bg-color: #fff;
    --el-fill-color-lighter: #f3f4f6;

    min-height: 100%;
    padding: 20px;
    background: #f3f4f6;
    color: #1f2937;
}

.eval-page__header,
.eval-page__toolbar {
    max-width: 1100px;
    margin-left: auto;
    margin-right: auto;
}

.eval-page__title {
    margin: 0;
    color: #111827;
    font-size: 20px;
    font-weight: 700;
    line-height: 1.4;
}

.eval-page__hint {
    margin: 6px 0 0;
    color: #374151;
    font-size: 13px;
    line-height: 1.6;
}

.eval-page__code {
    padding: 1px 5px;
    border-radius: 4px;
    background: #e5e7eb;
    color: #111827;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
}

.eval-page__toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    margin-top: 14px;
}

.eval-page__button {
    border-radius: 8px;
    font-weight: 500;
}

.eval-page__button--secondary {
    background: #fff !important;
    border: 1px solid #d1d5db !important;
    color: #111827 !important;
    font-weight: 500;
}

.eval-page__button--secondary:hover {
    background: #f9fafb !important;
    border-color: #9ca3af !important;
    color: #111827 !important;
}

.eval-page__button--primary {
    background: #2563eb !important;
    border: 1px solid #2563eb !important;
    color: #fff !important;
}

.eval-page__button--primary:hover {
    background: #1d4ed8 !important;
    border-color: #1d4ed8 !important;
    color: #fff !important;
}

.eval-page__meta {
    color: #374151;
    font-size: 13px;
}

.eval-page__error {
    max-width: 1100px;
    margin: 10px auto 0;
    color: #991b1b;
    font-size: 13px;
}

.eval-page__summary {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    max-width: 1100px;
    margin: 14px auto 0;
    padding: 10px 12px;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    background: #fff;
    font-size: 14px;
}

.eval-page__summary-label {
    color: #374151;
    font-weight: 600;
}

.eval-page__summary-value {
    color: #111827;
    font-weight: 600;
}

.eval-page__summary-suite {
    color: #374151;
    font-size: 13px;
}

.eval-page__filter {
    display: flex;
    align-items: center;
    gap: 10px;
    max-width: 1100px;
    margin: 14px auto 0;
}

.eval-page__filter-label {
    color: #374151;
    font-size: 13px;
    font-weight: 500;
}

.eval-page__select {
    width: 120px;
}

.eval-page :deep(.el-select__wrapper) {
    background: #fff !important;
    box-shadow: 0 0 0 1px #d1d5db inset !important;
}

.eval-page :deep(.el-select__selected-item) {
    color: #111827 !important;
    font-size: 14px;
    font-weight: 500;
}

.eval-page :deep(.el-select__placeholder) {
    color: #374151 !important;
}

.eval-page__table {
    max-width: 1100px;
    margin: 14px auto 0;
    overflow: hidden;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    background: #fff;

    --el-table-bg-color: #fff;
    --el-table-tr-bg-color: #fff;
    --el-table-header-bg-color: #f3f4f6;
    --el-table-text-color: #374151;
    --el-table-header-text-color: #111827;
    --el-fill-color-lighter: #f9fafb;
}

.eval-page__table :deep(tr.el-table__row) {
    background: #fff !important;
}

.eval-page__table :deep(tr.el-table__row--striped) {
    background: #f9fafb !important;
}

.eval-page__table :deep(td.el-table__cell) {
    color: #374151 !important;
    background: inherit !important;
    font-size: 14px;
}

.eval-page__table :deep(th.el-table__cell) {
    background: #f3f4f6 !important;
    color: #111827 !important;
    font-weight: 600;
}

.eval-page__table :deep(.el-table__empty-text) {
    color: #374151 !important;
}

.eval-page__id {
    color: #111827 !important;
    font-weight: 500;
}

.eval-page__reason {
    color: #374151 !important;
}

.eval-page__badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 52px;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.5;
}

.eval-page__badge.is-pass {
    background: #d1fae5;
    color: #065f46;
}

.eval-page__badge.is-fail {
    background: #fee2e2;
    color: #991b1b;
}
</style>
