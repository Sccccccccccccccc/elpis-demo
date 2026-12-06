<template>
    <section class="agent-chat" :aria-busy="loading ? 'true' : 'false'">
        <header class="agent-chat__header">
            <div class="agent-chat__heading">
                <h2 class="agent-chat__title">Agent 对话</h2>
                <p class="agent-chat__subtitle">当前 Agent：{{ agentName || '默认 Agent' }}</p>
            </div>
            <div class="agent-chat__header-actions">
                <button
                    v-if="messages.length && !loading"
                    type="button"
                    class="agent-chat__reset"
                    @click="resetConversation"
                >新会话</button>
                <span v-if="loading" class="agent-chat__status" role="status">
                    <span class="agent-chat__spinner" aria-hidden="true"></span>
                    正在执行…
                </span>
            </div>
        </header>

        <div ref="listRef" class="agent-chat__list" role="log" aria-label="对话记录">
            <p v-if="!messages.length" class="agent-chat__empty">
                输入问题后，执行步骤和助手回答会显示在这里。
            </p>

            <article
                v-for="message in messages"
                :key="message.id"
                class="agent-chat__turn"
                :class="message.role === 'user' ? 'agent-chat__turn--user' : 'agent-chat__turn--assistant'"
            >
                <div class="agent-chat__label">{{ message.role === 'user' ? '用户' : '助手' }}</div>

                <template v-if="message.role === 'user'">
                    <div class="agent-chat__bubble agent-chat__bubble--user">{{ message.text }}</div>
                </template>

                <template v-else>
                    <!-- 时间线必须在正文上方：step 先到、文本还没来时先填住沉默期 -->
                    <ol
                        v-if="message.steps.length"
                        class="agent-chat__timeline"
                        aria-label="执行步骤"
                    >
                        <li
                            v-for="(step, stepIndex) in message.steps"
                            :key="`${message.id}-${stepIndex}-${step.type || 'unknown'}`"
                            class="agent-chat__step-item"
                        >
                            <ToolCallCard v-if="isToolStep(step)" :step="step" />
                            <div v-else class="agent-chat__step agent-chat__step--summary">
                                <span
                                    class="agent-chat__step-type"
                                    :class="`is-${step.type || 'unknown'}`"
                                    :data-step-type="step.type || 'unknown'"
                                >{{ step.type || 'unknown' }}</span>
                                <span class="agent-chat__step-name">{{ step.name || '未命名步骤' }}</span>
                                <span
                                    v-if="stepSummary(step)"
                                    class="agent-chat__step-summary"
                                >{{ stepSummary(step) }}</span>
                                <span class="agent-chat__step-meta">
                                    <template v-if="step.round !== undefined && step.round !== null">
                                        第 {{ step.round }} 轮
                                    </template>
                                    <template v-if="step.status"> · {{ step.status }}</template>
                                </span>
                            </div>
                        </li>
                    </ol>

                    <div class="agent-chat__bubble agent-chat__bubble--assistant">
                        <template v-if="message.text">{{ message.text }}</template>
                        <template v-else-if="message.status === 'streaming'">正在等待模型输出…</template>
                        <template v-else-if="message.status === 'error'">（请求失败，没有文本输出）</template>
                        <template v-else-if="message.status === 'interrupted'">（连接中断，没有完整文本）</template>
                        <template v-else>（空回答）</template>
                        <span
                            v-if="message.status === 'streaming'"
                            class="agent-chat__cursor"
                            aria-hidden="true"
                        ></span>
                    </div>

                    <p
                        v-if="message.status === 'streaming'"
                        class="agent-chat__status"
                        role="status"
                    >
                        <span class="agent-chat__spinner" aria-hidden="true"></span>
                        {{ streamingLabel(message) }}
                    </p>

                    <p
                        v-if="message.error"
                        class="agent-chat__error"
                        :class="{ 'agent-chat__error--interrupted': message.status === 'interrupted' }"
                        role="alert"
                    >
                        {{ message.error }}<span
                            v-if="codeLabel(message.code)"
                            class="agent-chat__code"
                        >{{ codeLabel(message.code) }}</span>
                    </p>

                    <p v-if="message.runId" class="agent-chat__run-id">
                        runId：<code>{{ message.runId }}</code>
                    </p>
                </template>
            </article>
        </div>

        <form class="agent-chat__composer" @submit.prevent="send">
            <label class="agent-chat__composer-label" for="agent-chat-input">输入消息</label>
            <textarea
                id="agent-chat-input"
                ref="inputRef"
                v-model="input"
                class="agent-chat__input"
                rows="2"
                placeholder="输入你的问题…"
                autocomplete="off"
                aria-describedby="agent-chat-hint"
                @input="formError = ''"
                @keydown.enter.exact="onEnter"
            ></textarea>
            <div class="agent-chat__actions">
                <span id="agent-chat-hint" class="agent-chat__hint">Enter 发送，Shift + Enter 换行</span>
                <div class="agent-chat__buttons">
                    <button
                        v-if="loading"
                        type="button"
                        class="agent-chat__stop"
                        @click="stop"
                    >停止</button>
                    <button type="submit" class="agent-chat__send" :disabled="!canSend">
                        {{ loading ? '生成中…' : '发送' }}
                    </button>
                </div>
            </div>
            <p v-if="formError" class="agent-chat__error" role="alert">{{ formError }}</p>
        </form>
    </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue';
import ToolCallCard from '../tool-call-card/tool-call-card.vue';
import { streamAgentRun } from './sse-client.js';

const props = defineProps({
    agentName: {
        type: String,
        default: 'project-assistant',
    },
    apiBase: {
        type: String,
        default: '/api/ai',
    },
    // 服务端 config 的 ai.agent.threadEnabled：true 维护多轮记忆，false 关闭
    threadEnabled: {
        type: Boolean,
        default: false,
    },
});

const emit = defineEmits(['run-complete']);

const input = ref('');
const messages = ref([]);
const formError = ref('');
const loading = ref(false);
const stopRequested = ref(false);
const listRef = ref(null);
const inputRef = ref(null);
const threadId = ref('');

let abortController = null;
let messageSeq = 0;

const canSend = computed(() => !loading.value && input.value.trim().length > 0);
const threadStorageKey = computed(() => `elpis-agent-thread:${props.agentName}`);

function readStoredThreadId(key) {
    if (typeof window === 'undefined') {
        return '';
    }

    try {
        return window.sessionStorage.getItem(key) || '';
    } catch {
        return '';
    }
}

function writeStoredThreadId(key, value) {
    if (typeof window === 'undefined') {
        return;
    }

    try {
        window.sessionStorage.setItem(key, value);
    } catch {
        // 隐私模式等场景 sessionStorage 不可用，只保留内存态
    }
}

function removeStoredThreadId(key) {
    if (typeof window === 'undefined') {
        return;
    }

    try {
        window.sessionStorage.removeItem(key);
    } catch {
        // 忽略：清不掉也不影响本次会话
    }
}

/**
 * threadId 跟着 agentName 走：同一 agent 复用同一个 thread。
 * threadEnabled=false 时不维护，sessionStorage 只作多轮会话的恢复点。
 */
function loadThreadId() {
    if (!props.threadEnabled) {
        threadId.value = '';
        return threadId.value;
    }

    threadId.value = readStoredThreadId(threadStorageKey.value);

    return threadId.value;
}

function saveThreadId(value) {
    const nextThreadId = typeof value === 'string' ? value.trim() : '';

    if (!nextThreadId || !props.threadEnabled) {
        return;
    }

    threadId.value = nextThreadId;
    writeStoredThreadId(threadStorageKey.value, nextThreadId);
}

/** submit 前调用：等一帧让 props / watch 稳定，再补读一次 storage */
async function ensureThreadIdLoaded() {
    await nextTick();

    if (!props.threadEnabled) {
        return '';
    }

    if (!threadId.value) {
        loadThreadId();
    }

    return threadId.value;
}

/** 清空当前会话；开了多轮记忆时连 threadId 一起清掉，下一条消息开新 thread */
function resetConversation() {
    messages.value = [];
    threadId.value = '';
    formError.value = '';

    if (props.threadEnabled) {
        removeStoredThreadId(threadStorageKey.value);
    }
}

watch(
    [() => props.threadEnabled, () => props.agentName],
    () => {
        loadThreadId();
    },
    { immediate: true },
);

function nextMessageId() {
    messageSeq += 1;
    return `${Date.now()}-${messageSeq}`;
}

async function scrollToBottom() {
    await nextTick();

    const list = listRef.value;

    if (list) {
        list.scrollTop = list.scrollHeight;
    }
}

function normalizeStep(step) {
    if (step && typeof step === 'object' && !Array.isArray(step)) {
        return step;
    }

    return {
        type: 'unknown',
        name: typeof step === 'string' ? step : '',
    };
}

function canonicalize(value) {
    if (Array.isArray(value)) {
        return value.map(canonicalize);
    }

    if (value && typeof value === 'object') {
        return Object.keys(value).sort().reduce((result, key) => {
            result[key] = canonicalize(value[key]);
            return result;
        }, {});
    }

    return value;
}

function stepKey(step) {
    try {
        return JSON.stringify(canonicalize(step));
    } catch {
        return String(step);
    }
}

/**
 * done.steps 是终态完整时间线；以它为顺序基准，
 * 但把只在 step 事件里出现过的步骤补回去，且不按 type 过滤，
 * 所以 plan / observe / final 不会丢。
 */
function mergeSteps(localSteps, doneSteps) {
    const local = Array.isArray(localSteps) ? localSteps : [];
    const done = Array.isArray(doneSteps) ? doneSteps : [];

    if (!done.length) {
        return local.slice();
    }

    if (!local.length) {
        return done.slice();
    }

    const localByKey = new Map();

    local.forEach((step) => {
        const key = stepKey(step);

        if (!localByKey.has(key)) {
            localByKey.set(key, step);
        }
    });

    const doneKeys = new Set(done.map(stepKey));
    const merged = done.map((step) => localByKey.get(stepKey(step)) || step);

    local.forEach((step) => {
        if (!doneKeys.has(stepKey(step))) {
            merged.push(step);
        }
    });

    return merged;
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

function codeLabel(code) {
    const value = Number(code);

    return Number.isFinite(value) && value >= 4000 ? `（${value}）` : '';
}

function streamingLabel(message) {
    if (message.text) {
        return '正在生成回答…';
    }

    if (message.steps.length) {
        return '步骤已返回，等待助手文本…';
    }

    return '正在连接模型…';
}

function isToolStep(step) {
    return !!step && (step.type === 'skill' || step.type === 'tool');
}

function summarizeValue(value, maxLength = 80) {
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

// plan / observe / final 用一行摘要：type 由模板里的 badge 展示，这里只补关键字段
function stepSummary(step) {
    if (!step || typeof step !== 'object') {
        return '';
    }

    if (step.type === 'plan') {
        const parts = [];

        if (typeof step.action === 'string' && step.action) {
            parts.push(`action: ${step.action}`);
        }

        if (typeof step.toolCallId === 'string' && step.toolCallId) {
            parts.push(`call: ${step.toolCallId.slice(0, 8)}…`);
        }

        return parts.join(' · ');
    }

    if (step.type === 'final') {
        const output = summarizeValue(step.output);

        return output ? `output: ${output}` : '';
    }

    const error = summarizeValue(step.error);

    if (error) {
        return `error: ${error}`;
    }

    const output = summarizeValue(step.output);

    return output ? `output: ${output}` : '';
}

function applyDone(message, payload) {
    if (message.status === 'done' || message.status === 'error') {
        return;
    }

    const done = payload && typeof payload === 'object' ? payload : {};
    const data = done.success === true && done.data && typeof done.data === 'object'
        ? done.data
        : done;

    if (typeof data.runId === 'string') {
        message.runId = data.runId;
    }

    // 服务端缺省创建 thread 时把 id 回传，写进 sessionStorage 供下一轮复用
    if (typeof data.threadId === 'string' && data.threadId) {
        saveThreadId(data.threadId);
    }

    // 合同：正文以 done.output 为准，不用 delta 拼接结果覆盖它
    if (typeof data.output === 'string') {
        message.text = data.output;
    }

    if (Array.isArray(data.steps)) {
        message.steps = mergeSteps(message.steps, data.steps.map(normalizeStep));
    }

    message.status = 'done';
    message.error = '';
    message.code = undefined;

    emit('run-complete', {
        runId: message.runId,
        steps: message.steps.slice(),
    });

    scrollToBottom();
}

function applyError(message, payload) {
    if (message.status === 'done') {
        return;
    }

    const data = payload && typeof payload === 'object' ? payload : {};

    message.status = 'error';
    message.error = readableError(data, typeof payload === 'string' ? payload : '流式执行失败');
    message.code = data.code;

    scrollToBottom();
}

async function send() {
    if (loading.value) {
        return;
    }

    const text = input.value.trim();

    if (!text) {
        formError.value = '请输入内容后再发送';
        return;
    }

    formError.value = '';
    input.value = '';
    stopRequested.value = false;

    const userMessage = {
        id: nextMessageId(),
        role: 'user',
        text,
        steps: [],
        status: 'done',
        runId: '',
        error: '',
    };

    // 必须是响应式对象：后续 delta / step / done 都直接改它，
    // 推入数组后继续持有原始对象不会触发视图更新。
    const assistantMessage = reactive({
        id: nextMessageId(),
        role: 'assistant',
        text: '',
        steps: [],
        status: 'streaming',
        runId: '',
        error: '',
        code: undefined,
    });

    messages.value.push(userMessage, assistantMessage);
    loading.value = true;
    scrollToBottom();

    const controller = new AbortController();
    abortController = controller;

    try {
        // submit 前确保 threadId 已经读出来；threadEnabled=false 时返回空
        const runThreadId = await ensureThreadIdLoaded();

        await streamAgentRun({
            apiBase: props.apiBase,
            agent: props.agentName,
            input: text,
            threadId: runThreadId,
            signal: controller.signal,
            onEvent(event, data) {
                if (event === 'delta') {
                    if (assistantMessage.status !== 'streaming') {
                        return;
                    }

                    const chunk = data && typeof data === 'object' ? data.text : data;

                    if (typeof chunk === 'string' && chunk) {
                        assistantMessage.text += chunk;
                        scrollToBottom();
                    }

                    return;
                }

                if (event === 'step') {
                    if (assistantMessage.status !== 'streaming') {
                        return;
                    }

                    assistantMessage.steps.push(normalizeStep(data));
                    scrollToBottom();
                    return;
                }

                if (event === 'done') {
                    applyDone(assistantMessage, data);
                    return;
                }

                if (event === 'error') {
                    applyError(assistantMessage, data);
                }
            },
        });

        if (assistantMessage.status === 'streaming') {
            assistantMessage.status = 'interrupted';
            assistantMessage.error = stopRequested.value
                ? '已停止生成。'
                : '连接已结束，但没有收到 done，可能发生了断流。已保留收到的内容。';
            scrollToBottom();
        }
    } catch (error) {
        if (assistantMessage.status === 'streaming') {
            if (stopRequested.value || (error && error.name === 'AbortError')) {
                assistantMessage.status = 'interrupted';
                assistantMessage.error = '已停止生成。';
            } else if (error && error.code === 1000) {
                assistantMessage.status = 'interrupted';
                assistantMessage.error = '连接中断，已保留收到的内容。';
                assistantMessage.code = 1000;
            } else {
                assistantMessage.status = 'error';
                assistantMessage.error = readableError(error, '网络异常，流式请求失败。');
                assistantMessage.code = error && error.code;
            }

            scrollToBottom();
        }
    } finally {
        loading.value = false;

        if (abortController === controller) {
            abortController = null;
        }

        await nextTick();
        inputRef.value?.focus?.();
    }
}

function onEnter(event) {
    // 中文输入法候选框里的回车不能当成发送
    if (event.isComposing || event.keyCode === 229) {
        return;
    }

    event.preventDefault();
    send();
}

function stop() {
    if (!abortController) {
        return;
    }

    stopRequested.value = true;
    abortController.abort();
}

onBeforeUnmount(() => {
    if (abortController) {
        stopRequested.value = true;
        abortController.abort();
    }
});
</script>

<style scoped>
.agent-chat {
    --ac-text: #1f2937;
    --ac-muted: #4b5563;
    --ac-border: #d1d5db;
    --ac-surface: #ffffff;

    color-scheme: light;

    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
    padding: 16px;
    border: 1px solid var(--ac-border);
    border-radius: 12px;
    background: var(--ac-surface);
    color: var(--ac-text);
    font-size: 14px;
    line-height: 1.6;
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
}

.agent-chat *,
.agent-chat *::before,
.agent-chat *::after {
    box-sizing: border-box;
}

.agent-chat__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    min-width: 0;
}

.agent-chat__heading {
    min-width: 0;
}

.agent-chat__header-actions {
    display: flex;
    align-items: center;
    flex: 0 0 auto;
    gap: 8px;
}

.agent-chat__reset {
    padding: 4px 10px;
    border: 1px solid var(--ac-border);
    border-radius: 8px;
    background: #ffffff;
    color: var(--ac-muted);
    font: inherit;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.5;
    cursor: pointer;
}

.agent-chat__reset:hover {
    border-color: #9ca3af;
    color: #1f2937;
}

.agent-chat__title {
    margin: 0;
    color: #111827;
    font-size: 16px;
    font-weight: 700;
    line-height: 1.4;
}

.agent-chat__subtitle {
    margin: 2px 0 0;
    color: var(--ac-muted);
    font-size: 12px;
    line-height: 1.5;
    overflow-wrap: anywhere;
}

.agent-chat__list {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
    min-height: 180px;
    max-height: 60vh;
    padding: 4px 2px 8px;
    overflow-y: auto;
    overscroll-behavior: contain;
}

.agent-chat__empty {
    margin: 0;
    padding: 28px 16px;
    border: 1px dashed var(--ac-border);
    border-radius: 10px;
    background: #f9fafb;
    color: var(--ac-muted);
    font-size: 13px;
    text-align: center;
}

.agent-chat__turn {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
}

.agent-chat__turn--user {
    align-items: flex-end;
}

.agent-chat__turn--assistant {
    align-items: stretch;
}

.agent-chat__label {
    color: #374151;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.02em;
    line-height: 1.4;
}

.agent-chat__bubble {
    max-width: 85%;
    padding: 10px 12px;
    border-radius: 10px;
    color: var(--ac-text);
    overflow-wrap: anywhere;
    white-space: pre-wrap;
    word-break: break-word;
}

.agent-chat__bubble--user {
    align-self: flex-end;
    border: 1px solid #bfdbfe;
    background: #dbeafe;
    color: #1e3a8a;
}

.agent-chat__bubble--assistant {
    align-self: flex-start;
    border: 1px solid #e5e7eb;
    background: #f9fafb;
    color: #1f2937;
}

.agent-chat__timeline {
    width: 100%;
    margin: 0;
    padding: 8px 10px;
    border: 1px solid var(--ac-border);
    border-radius: 10px;
    background: #f3f4f6;
    color: var(--ac-text);
    list-style: none;
}

.agent-chat__step-item {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    padding: 5px 0;
    border-bottom: 1px dashed #d1d5db;
}

.agent-chat__step-item:last-child {
    border-bottom: 0;
}

.agent-chat__step {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
    color: var(--ac-text);
    font-size: 13px;
    line-height: 1.5;
}

.agent-chat__step-summary {
    min-width: 0;
    color: #374151;
    font-size: 12px;
    font-weight: 600;
    overflow-wrap: anywhere;
}

.agent-chat__step-type {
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

.agent-chat__step-type.is-plan {
    border-color: #ddd6fe;
    background: #ede9fe;
    color: #5b21b6;
}

.agent-chat__step-type.is-skill {
    border-color: #bbf7d0;
    background: #dcfce7;
    color: #166534;
}

.agent-chat__step-type.is-tool {
    border-color: #bfdbfe;
    background: #dbeafe;
    color: #1e40af;
}

.agent-chat__step-type.is-observe {
    border-color: #fde68a;
    background: #fef3c7;
    color: #92400e;
}

.agent-chat__step-type.is-final {
    border-color: #fbcfe8;
    background: #fce7f3;
    color: #9d174d;
}

.agent-chat__step-name {
    min-width: 0;
    color: #111827;
    font-weight: 600;
    overflow-wrap: anywhere;
}

.agent-chat__step-meta {
    color: var(--ac-muted);
    font-size: 12px;
}

.agent-chat__status {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    margin: 0;
    color: var(--ac-muted);
    font-size: 12px;
    line-height: 1.5;
}

.agent-chat__spinner {
    display: inline-block;
    flex: 0 0 auto;
    width: 12px;
    height: 12px;
    border: 2px solid #bfdbfe;
    border-top-color: #1d4ed8;
    border-radius: 50%;
    animation: agent-chat-spin 0.8s linear infinite;
}

@keyframes agent-chat-spin {
    to {
        transform: rotate(360deg);
    }
}

.agent-chat__cursor {
    display: inline-block;
    width: 2px;
    height: 1em;
    margin-left: 2px;
    vertical-align: -0.15em;
    background: #1f2937;
    animation: agent-chat-blink 1s steps(1, end) infinite;
}

@keyframes agent-chat-blink {
    50% {
        background-color: transparent;
    }
}

.agent-chat__error {
    margin: 0;
    padding: 8px 10px;
    border: 1px solid #fecaca;
    border-radius: 8px;
    background: #fef2f2;
    color: #991b1b;
    font-size: 13px;
    line-height: 1.5;
    overflow-wrap: anywhere;
}

.agent-chat__error--interrupted {
    border-color: #fde68a;
    background: #fffbeb;
    color: #92400e;
}

.agent-chat__code {
    color: inherit;
    font-weight: 600;
}

.agent-chat__run-id {
    margin: 0;
    color: var(--ac-muted);
    font-size: 12px;
    line-height: 1.5;
    overflow-wrap: anywhere;
}

.agent-chat__run-id code {
    color: #374151;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
}

.agent-chat__composer {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-top: 12px;
    border-top: 1px solid #e5e7eb;
}

.agent-chat__composer-label {
    color: #374151;
    font-size: 12px;
    font-weight: 700;
}

.agent-chat__input {
    width: 100%;
    min-height: 64px;
    padding: 9px 11px;
    border: 1px solid #9ca3af;
    border-radius: 8px;
    background: #ffffff;
    color: #1f2937;
    caret-color: #1f2937;
    font: inherit;
    line-height: 1.5;
    outline: none;
    resize: vertical;
}

.agent-chat__input::placeholder {
    color: #9ca3af;
    opacity: 1;
}

.agent-chat__input:focus {
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.18);
}

.agent-chat__actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
}

.agent-chat__hint {
    color: var(--ac-muted);
    font-size: 12px;
    line-height: 1.5;
}

.agent-chat__buttons {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-left: auto;
}

.agent-chat__send {
    padding: 8px 18px;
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

.agent-chat__send:hover:not(:disabled) {
    border-color: #3b82f6;
    background: #bfdbfe;
}

.agent-chat__send:disabled {
    border-color: #d1d5db;
    background: #e5e7eb;
    color: #4b5563;
    cursor: not-allowed;
}

.agent-chat__stop {
    padding: 7px 12px;
    border: 1px solid #9ca3af;
    border-radius: 8px;
    background: #ffffff;
    color: #1f2937;
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    line-height: 1.5;
    cursor: pointer;
}

.agent-chat__stop:hover {
    background: #f3f4f6;
}

.agent-chat__send:focus-visible,
.agent-chat__stop:focus-visible,
.agent-chat__reset:focus-visible,
.agent-chat__input:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
}

@media (max-width: 640px) {
    .agent-chat {
        padding: 12px;
    }

    .agent-chat__bubble {
        max-width: 100%;
    }

    .agent-chat__buttons {
        width: 100%;
        justify-content: flex-end;
    }
}

@media (prefers-reduced-motion: reduce) {
    .agent-chat__spinner,
    .agent-chat__cursor {
        animation: none;
    }
}
</style>
