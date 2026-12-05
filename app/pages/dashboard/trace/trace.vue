<template>
    <div class="trace-page">
        <header class="trace-page__header">
            <h1 class="trace-page__title">Trace 回放</h1>
            <p class="trace-page__desc">
                输入 runId 查询一次 Agent 运行的完整步骤记录。
            </p>
        </header>

        <form class="trace-page__query" @submit.prevent="search">
            <div class="trace-page__field">
                <label class="trace-page__label" for="trace-run-id">runId</label>
                <input
                    id="trace-run-id"
                    v-model="runIdInput"
                    class="trace-page__input"
                    type="text"
                    placeholder="输入 runId，或从 Agent 页复制"
                    autocomplete="off"
                    :disabled="loading"
                />
            </div>
            <button type="submit" class="trace-page__button" :disabled="loading">
                {{ loading ? '查询中…' : '查询 Trace' }}
            </button>
        </form>

        <p v-if="errorText" class="trace-page__message trace-page__message--error" role="alert">
            {{ errorText }}
        </p>
        <p v-else-if="notFound" class="trace-page__message trace-page__message--notfound" role="status">
            没有找到这个 runId 的 Trace。
        </p>
        <p v-else-if="!trace && !loading" class="trace-page__message trace-page__message--empty">
            输入 runId 查询 Trace；在 Agent 页完成一次对话后可直接跳转过来。
        </p>

        <p v-if="loading" class="trace-page__loading" role="status">
            <span class="trace-page__spinner" aria-hidden="true"></span>
            正在查询 Trace…
        </p>

        <section v-if="trace" class="trace-page__result" aria-label="Trace 结果">
            <header class="trace-page__summary">
                <div class="trace-page__summary-head">
                    <span class="trace-page__status" :class="statusClass(trace.status)">
                        {{ trace.status || 'unknown' }}
                    </span>
                    <span class="trace-page__run-id">
                        runId：<code>{{ trace.runId }}</code>
                    </span>
                </div>
                <div class="trace-page__meta">
                    <span v-if="trace.agent">agent：{{ trace.agent }}</span>
                    <span v-if="trace.model">model：{{ trace.model }}</span>
                    <span v-if="trace.startedAt">开始：{{ trace.startedAt }}</span>
                    <span v-if="trace.endedAt">结束：{{ trace.endedAt }}</span>
                </div>
                <p v-if="trace.error" class="trace-page__message trace-page__message--error">
                    {{ trace.error }}
                </p>
            </header>

            <h2 class="trace-page__steps-title">Steps</h2>

            <p v-if="!traceSteps.length" class="trace-page__message trace-page__message--empty">
                该 Trace 没有 steps。
            </p>

            <ol v-else class="trace-page__steps">
                <li
                    v-for="(step, index) in traceSteps"
                    :key="`${index}-${step.type || 'unknown'}-${step.name || ''}`"
                    class="trace-page__step"
                >
                    <div class="trace-page__step-head">
                        <span class="trace-page__type" :class="`is-${step.type || 'unknown'}`">
                            {{ step.type || 'unknown' }}
                        </span>
                        <span class="trace-page__name">{{ step.name || '未命名步骤' }}</span>
                        <span class="trace-page__step-meta">
                            <template v-if="step.round !== undefined && step.round !== null">
                                第 {{ step.round }} 轮
                            </template>
                            <template v-if="step.status"> · {{ step.status }}</template>
                        </span>
                    </div>

                    <dl class="trace-page__io">
                        <div class="trace-page__io-row">
                            <dt>输入</dt>
                            <dd>{{ summarize(step.input) || '—' }}</dd>
                        </div>
                        <div class="trace-page__io-row">
                            <dt>输出</dt>
                            <dd>{{ summarize(step.output) || '—' }}</dd>
                        </div>
                    </dl>

                    <div v-if="step.source || formatDuration(step) || step.error" class="trace-page__step-foot">
                        <span
                            v-if="step.source"
                            class="trace-page__source"
                            :class="`is-${String(step.source).toLowerCase()}`"
                        >来源：{{ step.source }}</span>
                        <span v-if="formatDuration(step)">耗时：{{ formatDuration(step) }}</span>
                        <span v-if="step.error" class="trace-page__step-error">错误：{{ summarize(step.error) }}</span>
                    </div>
                </li>
            </ol>
        </section>
    </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import curl from '$elpisCommon/curl';

const API_BASE = '/api/ai';

const route = useRoute();
const router = useRouter();

const runIdInput = ref('');
const loading = ref(false);
const trace = ref(null);
const errorText = ref('');
const notFound = ref(false);

const traceSteps = computed(() => {
    return trace.value && Array.isArray(trace.value.steps) ? trace.value.steps : [];
});

function readQueryValue(value) {
    const first = Array.isArray(value) ? value[0] : value;

    return typeof first === 'string' ? first.trim() : '';
}

function syncRunIdQuery(runId) {
    if (readQueryValue(route.query.runId) === runId) {
        return;
    }

    router.replace({
        path: route.path,
        query: { ...route.query, runId },
    }).catch(() => {
        // 重复导航或导航被取消时忽略
    });
}

function readableError(payload, fallback) {
    const code = Number(payload && payload.code);

    if (code === 401) {
        return '登录已过期，请重新登录';
    }

    if (code === 442) {
        return '请求参数异常';
    }

    if (code === 445) {
        return '请求不合法（验签失败）';
    }

    const message = payload && typeof payload.message === 'string' ? payload.message : '';

    return message || fallback;
}

async function search() {
    const runId = runIdInput.value.trim();

    if (!runId) {
        trace.value = null;
        notFound.value = false;
        errorText.value = '请输入 runId';
        return;
    }

    syncRunIdQuery(runId);

    loading.value = true;
    trace.value = null;
    notFound.value = false;
    errorText.value = '';

    try {
        const res = await curl({
            url: `${API_BASE}/trace/${encodeURIComponent(runId)}`,
            method: 'GET',
            errorMessage: 'Trace 查询失败',
        });

        if (!res || res.success !== true) {
            const code = Number(res && res.code);
            const status = Number(res && res.response && res.response.status);

            if (code === 40404 || code === 404 || status === 404) {
                notFound.value = true;
                return;
            }

            errorText.value = readableError(res, 'Trace 查询失败');
            return;
        }

        trace.value = res.data || null;

        if (!trace.value) {
            notFound.value = true;
        }
    } catch (error) {
        errorText.value = (error && error.message) || 'Trace 查询失败';
    } finally {
        loading.value = false;
    }
}

function summarize(value, maxLength = 180) {
    if (value === undefined || value === null) {
        return '';
    }

    let text;

    if (typeof value === 'string') {
        text = value.replace(/\s+/g, ' ').trim();
    } else {
        try {
            text = JSON.stringify(value);
        } catch {
            text = String(value);
        }
    }

    if (!text) {
        return '';
    }

    return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;
}

function formatDuration(step) {
    const value = step && (step.duration ?? step.durationMs);

    if (value === undefined || value === null || value === '') {
        return '';
    }

    const duration = Number(value);

    if (!Number.isFinite(duration)) {
        return String(value);
    }

    if (duration >= 1000) {
        return `${(duration / 1000).toFixed(2)} s`;
    }

    return `${duration} ms`;
}

function statusClass(status) {
    return `is-${String(status || 'unknown').toLowerCase()}`;
}

onMounted(() => {
    const runId = readQueryValue(route.query.runId);

    if (!runId) {
        return;
    }

    runIdInput.value = runId;
    search();
});
</script>

<style scoped>
.trace-page {
    color-scheme: light;

    min-height: 100%;
    padding: 20px;
    background: #f3f4f6;
    color: #1f2937;
}

.trace-page__header,
.trace-page__query,
.trace-page__message,
.trace-page__loading,
.trace-page__result {
    max-width: 1100px;
    margin-left: auto;
    margin-right: auto;
}

.trace-page__title {
    margin: 0;
    color: #111827;
    font-size: 20px;
    font-weight: 700;
    line-height: 1.4;
}

.trace-page__desc {
    margin: 6px 0 0;
    color: #374151;
    font-size: 13px;
    line-height: 1.6;
}

.trace-page__query {
    display: flex;
    align-items: flex-end;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 14px;
    padding: 12px;
    border: 1px solid #d1d5db;
    border-radius: 10px;
    background: #ffffff;
}

.trace-page__field {
    flex: 1 1 320px;
    min-width: 0;
}

.trace-page__label {
    display: block;
    margin-bottom: 4px;
    color: #374151;
    font-size: 12px;
    font-weight: 700;
}

.trace-page__input {
    width: 100%;
    padding: 9px 11px;
    border: 1px solid #9ca3af;
    border-radius: 8px;
    background: #ffffff;
    color: #1f2937;
    caret-color: #1f2937;
    font: inherit;
    line-height: 1.5;
    outline: none;
}

.trace-page__input::placeholder {
    color: #9ca3af;
    opacity: 1;
}

.trace-page__input:focus {
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.18);
}

.trace-page__button {
    padding: 9px 16px;
    border: 1px solid #60a5fa;
    border-radius: 8px;
    background: #dbeafe;
    color: #1e3a8a;
    font: inherit;
    font-size: 14px;
    font-weight: 700;
    line-height: 1.5;
    cursor: pointer;
}

.trace-page__button:hover:not(:disabled) {
    background: #bfdbfe;
}

.trace-page__button:disabled {
    border-color: #d1d5db;
    background: #e5e7eb;
    color: #4b5563;
    cursor: not-allowed;
}

.trace-page__button:focus-visible,
.trace-page__input:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
}

.trace-page__message {
    margin-top: 12px;
    padding: 10px 12px;
    border-radius: 8px;
    font-size: 13px;
    line-height: 1.6;
    overflow-wrap: anywhere;
}

.trace-page__message--error {
    border: 1px solid #fecaca;
    background: #fef2f2;
    color: #991b1b;
}

.trace-page__message--notfound {
    border: 1px solid #fde68a;
    background: #fffbeb;
    color: #92400e;
}

.trace-page__message--empty {
    border: 1px dashed #d1d5db;
    background: #f9fafb;
    color: #4b5563;
}

.trace-page__loading {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 12px;
    color: #4b5563;
    font-size: 13px;
    line-height: 1.5;
}

.trace-page__spinner {
    display: inline-block;
    flex: 0 0 auto;
    width: 12px;
    height: 12px;
    border: 2px solid #bfdbfe;
    border-top-color: #1d4ed8;
    border-radius: 50%;
    animation: trace-page-spin 0.8s linear infinite;
}

@keyframes trace-page-spin {
    to {
        transform: rotate(360deg);
    }
}

.trace-page__result {
    margin-top: 14px;
}

.trace-page__summary {
    padding: 12px;
    border: 1px solid #d1d5db;
    border-radius: 10px;
    background: #ffffff;
    color: #1f2937;
}

.trace-page__summary-head {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.trace-page__status {
    display: inline-block;
    padding: 1px 8px;
    border: 1px solid #d1d5db;
    border-radius: 999px;
    background: #e5e7eb;
    color: #1f2937;
    font-size: 12px;
    font-weight: 700;
    line-height: 1.5;
}

.trace-page__status.is-succeeded {
    border-color: #bbf7d0;
    background: #dcfce7;
    color: #166534;
}

.trace-page__status.is-failed {
    border-color: #fecaca;
    background: #fee2e2;
    color: #991b1b;
}

.trace-page__status.is-blocked {
    border-color: #fde68a;
    background: #fef3c7;
    color: #92400e;
}

.trace-page__status.is-cancelled {
    border-color: #d1d5db;
    background: #e5e7eb;
    color: #374151;
}

.trace-page__status.is-running {
    border-color: #bfdbfe;
    background: #dbeafe;
    color: #1e40af;
}

.trace-page__run-id {
    min-width: 0;
    color: #1f2937;
    font-size: 13px;
    line-height: 1.5;
    overflow-wrap: anywhere;
}

.trace-page__run-id code {
    color: #111827;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
}

.trace-page__meta {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 8px;
    color: #4b5563;
    font-size: 12px;
    line-height: 1.5;
}

.trace-page__steps-title {
    margin: 16px 0 0;
    color: #111827;
    font-size: 16px;
    font-weight: 700;
    line-height: 1.4;
}

.trace-page__steps {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin: 8px 0 0;
    padding: 0;
    list-style: none;
}

.trace-page__step {
    padding: 12px;
    border: 1px solid #d1d5db;
    border-radius: 10px;
    background: #ffffff;
    color: #1f2937;
}

.trace-page__step-head {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
}

.trace-page__type {
    display: inline-block;
    padding: 1px 7px;
    border: 1px solid #d1d5db;
    border-radius: 999px;
    background: #e5e7eb;
    color: #1f2937;
    font-size: 12px;
    font-weight: 700;
    line-height: 1.5;
}

.trace-page__type.is-plan {
    border-color: #ddd6fe;
    background: #ede9fe;
    color: #5b21b6;
}

.trace-page__type.is-skill {
    border-color: #bbf7d0;
    background: #dcfce7;
    color: #166534;
}

.trace-page__type.is-tool {
    border-color: #bfdbfe;
    background: #dbeafe;
    color: #1e40af;
}

.trace-page__type.is-observe {
    border-color: #fde68a;
    background: #fef3c7;
    color: #92400e;
}

.trace-page__type.is-final {
    border-color: #fbcfe8;
    background: #fce7f3;
    color: #9d174d;
}

.trace-page__type.is-guardrail {
    border-color: #fecaca;
    background: #fee2e2;
    color: #991b1b;
}

.trace-page__type.is-retrieval {
    border-color: #bae6fd;
    background: #e0f2fe;
    color: #075985;
}

.trace-page__type.is-agent {
    border-color: #ddd6fe;
    background: #ede9fe;
    color: #5b21b6;
}

.trace-page__name {
    min-width: 0;
    color: #111827;
    font-weight: 700;
    overflow-wrap: anywhere;
}

.trace-page__step-meta {
    color: #4b5563;
    font-size: 12px;
}

.trace-page__io {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 8px 0 0;
}

.trace-page__io-row {
    display: grid;
    grid-template-columns: 44px minmax(0, 1fr);
    align-items: baseline;
    gap: 8px;
}

.trace-page__io-row dt {
    color: #374151;
    font-size: 12px;
    font-weight: 700;
}

.trace-page__io-row dd {
    min-width: 0;
    margin: 0;
    color: #1f2937;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
}

.trace-page__step-foot {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 8px;
    color: #4b5563;
    font-size: 12px;
    line-height: 1.5;
}

.trace-page__source {
    display: inline-block;
    padding: 1px 7px;
    border: 1px solid #bae6fd;
    border-radius: 999px;
    background: #e0f2fe;
    color: #075985;
    font-weight: 700;
}

.trace-page__source.is-mcp {
    border-color: #ddd6fe;
    background: #ede9fe;
    color: #5b21b6;
}

.trace-page__step-error {
    color: #991b1b;
}

@media (max-width: 640px) {
    .trace-page {
        padding: 12px;
    }

    .trace-page__button {
        width: 100%;
    }
}

@media (prefers-reduced-motion: reduce) {
    .trace-page__spinner {
        animation: none;
    }
}
</style>
