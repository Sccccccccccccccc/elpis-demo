<template>
    <div class="agent-page">
        <header class="agent-page__header">
            <h1 class="agent-page__title">项目助手</h1>
            <p class="agent-page__desc">
                询问项目配置；执行步骤会先出现在时间线，回答随后到达。
                完成一次对话后可复制 runId，或直接去 Trace 回放。
            </p>
        </header>

        <section v-if="lastRunId" class="agent-page__run" aria-label="最近一次运行">
            <span class="agent-page__run-label">最近 runId</span>
            <code class="agent-page__run-id">{{ lastRunId }}</code>
            <div class="agent-page__run-actions">
                <button type="button" class="agent-page__button" @click="copyRunId">
                    {{ copyState || '复制' }}
                </button>
                <button type="button" class="agent-page__button" @click="goTrace">
                    去 Trace 回放
                </button>
            </div>
        </section>

        <div class="agent-page__chat">
            <agent-chat
                :agent-name="AGENT_NAME"
                :api-base="API_BASE"
                :thread-enabled="threadEnabled"
                @run-complete="onRunComplete"
            />
        </div>
    </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AgentChat from '../../widgets/agent-chat/agent-chat.vue';

const AGENT_NAME = 'project-assistant';
const API_BASE = '/api/ai';

const route = useRoute();
const router = useRouter();

// 多轮记忆开关来自服务端 config（config.default.js + local/beta/prod 覆盖），
// 由 entry.tpl 注入 window.elpisConfig；未注入时按框架默认 true 处理。
function readThreadEnabled() {
    if (typeof window === 'undefined') {
        return true;
    }

    const config = window.elpisConfig;

    if (!config || !config.ai || !config.ai.agent) {
        return true;
    }

    return config.ai.agent.threadEnabled !== false;
}

const threadEnabled = readThreadEnabled();

const lastRunId = ref('');
const copyState = ref('');

function readProjectKey() {
    const candidates = [route.query.proj_key, route.query.project_key];

    for (const candidate of candidates) {
        const value = Array.isArray(candidate) ? candidate[0] : candidate;

        if (typeof value === 'string' && value.trim()) {
            return value.trim();
        }
    }

    if (typeof window !== 'undefined' && typeof window.project_key === 'string') {
        return window.project_key.trim();
    }

    return '';
}

function onRunComplete(payload) {
    const runId = payload && typeof payload.runId === 'string' ? payload.runId.trim() : '';

    if (runId) {
        lastRunId.value = runId;
        copyState.value = '';
    }
}

function fallbackCopy(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();

    try {
        const copied = document.execCommand('copy');

        if (!copied) {
            throw new Error('copy command failed');
        }
    } finally {
        document.body.removeChild(textarea);
    }
}

async function copyRunId() {
    if (!lastRunId.value) {
        return;
    }

    try {
        if (
            typeof navigator !== 'undefined'
            && navigator.clipboard
            && typeof navigator.clipboard.writeText === 'function'
        ) {
            await navigator.clipboard.writeText(lastRunId.value);
        } else {
            fallbackCopy(lastRunId.value);
        }

        copyState.value = '已复制';
    } catch {
        try {
            fallbackCopy(lastRunId.value);
            copyState.value = '已复制';
        } catch {
            copyState.value = '复制失败';
        }
    }
}

function goTrace() {
    if (!lastRunId.value) {
        return;
    }

    const projectKey = readProjectKey();
    const query = {
        key: 'agent-trace',
        runId: lastRunId.value,
    };

    if (projectKey) {
        // proj_key 是 2.0 主参数；project_key 是当前 dashboard 仍在使用的 1.0 别名。
        // 两个都带，Trace 页刷新或切菜单时才不会丢项目上下文。
        query.proj_key = projectKey;
        query.project_key = projectKey;
    }

    router.push({
        path: '/view/dashboard/trace',
        query,
    }).catch(() => {
        // 重复导航或导航被取消时忽略
    });
}
</script>

<style scoped>
.agent-page {
    color-scheme: light;

    min-height: 100%;
    padding: 20px;
    background: #f3f4f6;
    color: #1f2937;
}

.agent-page__header,
.agent-page__run,
.agent-page__chat {
    max-width: 960px;
    margin-left: auto;
    margin-right: auto;
}

.agent-page__title {
    margin: 0;
    color: #111827;
    font-size: 20px;
    font-weight: 700;
    line-height: 1.4;
}

.agent-page__desc {
    margin: 6px 0 0;
    color: #374151;
    font-size: 13px;
    line-height: 1.6;
}

.agent-page__run {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 14px;
    padding: 10px 12px;
    border: 1px solid #bfdbfe;
    border-radius: 10px;
    background: #eff6ff;
    color: #1e3a8a;
}

.agent-page__run-label {
    font-size: 12px;
    font-weight: 700;
}

.agent-page__run-id {
    min-width: 0;
    color: #1f2937;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
    overflow-wrap: anywhere;
}

.agent-page__run-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-left: auto;
}

.agent-page__button {
    padding: 6px 12px;
    border: 1px solid #60a5fa;
    border-radius: 8px;
    background: #dbeafe;
    color: #1e3a8a;
    font: inherit;
    font-size: 13px;
    font-weight: 700;
    line-height: 1.5;
    cursor: pointer;
}

.agent-page__button:hover {
    background: #bfdbfe;
}

.agent-page__button:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
}

.agent-page__chat {
    margin-top: 14px;
}

@media (max-width: 640px) {
    .agent-page {
        padding: 12px;
    }

    .agent-page__run-actions {
        width: 100%;
        margin-left: 0;
        justify-content: flex-end;
    }
}
</style>
