<template>
    <article class="tool-call-card" :aria-label="`${typeLabel} ${nameLabel}`">
        <header class="tool-call-card__header">
            <span
                class="tool-call-card__type"
                :class="`is-${typeLabel}`"
                :data-step-type="typeLabel"
            >{{ typeLabel }}</span>
            <span class="tool-call-card__name">{{ nameLabel }}</span>
            <span
                class="tool-call-card__source"
                :class="`is-${sourceLabel}`"
                :data-source="sourceLabel"
            >{{ sourceLabel }}</span>
        </header>

        <dl class="tool-call-card__io">
            <div class="tool-call-card__row">
                <dt>输入</dt>
                <dd>{{ inputSummary || '—' }}</dd>
            </div>
            <div class="tool-call-card__row">
                <dt>输出</dt>
                <dd>{{ outputSummary || '—' }}</dd>
            </div>
            <div v-if="errorSummary" class="tool-call-card__row tool-call-card__row--error">
                <dt>错误</dt>
                <dd>{{ errorSummary }}</dd>
            </div>
        </dl>

        <footer
            v-if="(step.round !== undefined && step.round !== null) || step.status"
            class="tool-call-card__meta"
        >
            <span v-if="step.round !== undefined && step.round !== null">第 {{ step.round }} 轮</span>
            <span v-if="step.status">· {{ step.status }}</span>
        </footer>
    </article>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
    step: {
        type: Object,
        required: true,
    },
});

const typeLabel = computed(() => {
    const type = props.step?.type;

    return typeof type === 'string' && type ? type : 'tool';
});

const nameLabel = computed(() => {
    const name = props.step?.name;

    return typeof name === 'string' && name.trim() ? name.trim() : '未命名工具';
});

// 当前 runtime 的 skill / builtin tool 步骤还没有 source 字段；
// 先按 builtin 展示，MCP 步骤带 source=mcp 时会自动显示 mcp。
const sourceLabel = computed(() => {
    const source = props.step?.source;

    if (typeof source === 'string' && source.trim()) {
        return source.trim().toLowerCase();
    }

    return 'builtin';
});

function summarize(value, maxLength = 140) {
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

const inputSummary = computed(() => summarize(props.step?.input));
const outputSummary = computed(() => summarize(props.step?.output));
const errorSummary = computed(() => summarize(props.step?.error));
</script>

<style scoped>
.tool-call-card {
    color-scheme: light;

    min-width: 0;
    padding: 10px 12px;
    border: 1px solid #d1d5db;
    border-radius: 10px;
    background: #ffffff;
    color: #1f2937;
    font-size: 13px;
    line-height: 1.5;
}

.tool-call-card__header {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
}

.tool-call-card__type {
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

.tool-call-card__type.is-skill {
    border-color: #bbf7d0;
    background: #dcfce7;
    color: #166534;
}

.tool-call-card__type.is-tool {
    border-color: #bfdbfe;
    background: #dbeafe;
    color: #1e40af;
}

.tool-call-card__name {
    min-width: 0;
    color: #111827;
    font-weight: 700;
    overflow-wrap: anywhere;
}

.tool-call-card__source {
    display: inline-block;
    margin-left: auto;
    padding: 1px 7px;
    border: 1px solid #bae6fd;
    border-radius: 999px;
    background: #e0f2fe;
    color: #075985;
    font-size: 12px;
    font-weight: 700;
    line-height: 1.5;
}

.tool-call-card__source.is-builtin {
    border-color: #bae6fd;
    background: #e0f2fe;
    color: #075985;
}

.tool-call-card__source.is-mcp {
    border-color: #ddd6fe;
    background: #ede9fe;
    color: #5b21b6;
}

.tool-call-card__io {
    display: flex;
    flex-direction: column;
    gap: 5px;
    margin: 8px 0 0;
}

.tool-call-card__row {
    display: grid;
    grid-template-columns: 36px minmax(0, 1fr);
    align-items: baseline;
    gap: 8px;
}

.tool-call-card__row dt {
    color: #374151;
    font-size: 12px;
    font-weight: 700;
}

.tool-call-card__row dd {
    min-width: 0;
    margin: 0;
    color: #1f2937;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
}

.tool-call-card__row--error dt,
.tool-call-card__row--error dd {
    color: #991b1b;
}

.tool-call-card__meta {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 8px;
    color: #4b5563;
    font-size: 12px;
    line-height: 1.5;
}
</style>
