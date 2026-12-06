/**
 * Agent SSE 客户端。
 *
 * 浏览器不能用 EventSource：它只支持 GET，也带不上 s_t / s_sign。
 * 这里用 fetch + ReadableStream，按 SSE 的 event / data 帧解析。
 *
 * 签名与 elpis/app/pages/common/curl.js、ApiSignGuard 保持同一算法：
 *   s_t = Date.now()
 *   s_sign = md5(`${signKey}_${s_t}`)
 *
 * 说明：框架没有导出 curl 的签名函数，SSE 又必须走 raw fetch；
 * 在不改 elpis 的前提下，这里只能按同一算法、同一密钥重算一次，
 * 没有新增不同的签名密钥。
 */

const SIGN_KEY = 'klx05hb3n1c9ujp8uhxbs2ikkiowp212';
const DEFAULT_API_BASE = '/api/ai';
const DEFAULT_ERROR_MESSAGE = '网络异常，请稍后重试';

export class AgentStreamError extends Error {
    constructor(message, code) {
        super(message);
        this.name = 'AgentStreamError';
        this.code = code;
    }
}

function buildSignedHeaders() {
    const md5 = typeof window !== 'undefined' ? window.md5 : null;

    if (typeof md5 !== 'function') {
        throw new AgentStreamError('md5 未加载，无法生成接口签名', 1001);
    }

    const st = Date.now();

    return {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        s_t: String(st),
        s_sign: md5(`${SIGN_KEY}_${st}`),
    };
}

function normalizeApiBase(apiBase) {
    const base = String(apiBase || DEFAULT_API_BASE).replace(/\/+$/, '');

    return base || DEFAULT_API_BASE;
}

async function readErrorPayload(response) {
    let payload = null;

    try {
        const text = await response.text();

        if (text) {
            try {
                payload = JSON.parse(text);
            } catch {
                payload = null;
            }
        }
    } catch {
        payload = null;
    }

    const message = payload && typeof payload.message === 'string' && payload.message
        ? payload.message
        : `请求失败（HTTP ${response.status}）`;

    return {
        message,
        code: payload ? payload.code : undefined,
    };
}

/**
 * 逐行消费 SSE，把完整事件交给 onEvent。
 *
 * TextDecoder 使用 stream: true，网络层把一个 UTF-8 多字节字符切成两个
 * Uint8Array chunk 时也能正确拼回来；EOF 时再 flush 一次。
 */
async function consumeEventStream(body, onEvent) {
    const reader = body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    const dispatch = (rawEvent) => {
        let eventName = 'message';
        const dataLines = [];

        for (const line of rawEvent.split('\n')) {
            if (!line || line.startsWith(':')) {
                continue;
            }

            const colonIndex = line.indexOf(':');
            const field = colonIndex === -1 ? line : line.slice(0, colonIndex);
            let value = colonIndex === -1 ? '' : line.slice(colonIndex + 1);

            // SSE 规定 field 后面的一个空格属于分隔符，不属于值
            if (value.startsWith(' ')) {
                value = value.slice(1);
            }

            if (field === 'event') {
                eventName = value;
            } else if (field === 'data') {
                dataLines.push(value);
            }
        }

        if (!dataLines.length) {
            return;
        }

        const dataText = dataLines.join('\n');
        let data = dataText;

        try {
            data = JSON.parse(dataText);
        } catch {
            data = dataText;
        }

        onEvent(eventName, data);
    };

    const drain = (flush = false) => {
        // 兼容 CRLF；事件之间以空行分隔
        buffer = buffer.replace(/\r\n/g, '\n');

        let boundary = buffer.indexOf('\n\n');

        while (boundary !== -1) {
            const rawEvent = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);

            if (rawEvent.trim()) {
                dispatch(rawEvent);
            }

            boundary = buffer.indexOf('\n\n');
        }

        if (flush && buffer.trim()) {
            dispatch(buffer);
            buffer = '';
        }
    };

    try {
        while (true) {
            const { value, done } = await reader.read();

            if (done) {
                break;
            }

            if (value) {
                buffer += decoder.decode(value, { stream: true });
                drain();
            }
        }

        buffer += decoder.decode();
        drain(true);
    } finally {
        reader.releaseLock();
    }
}

/**
 * 发起一次 agent run 的 SSE 请求。
 *
 * @param {object} options
 * @param {string} options.apiBase   默认 /api/ai
 * @param {string} options.agent     agent 名（由组件 prop 传入）
 * @param {string} options.input     用户输入
 * @param {string} [options.threadId] 多轮记忆的 threadId；有则带上，缺省由服务端新建
 * @param {AbortSignal} [options.signal]
 * @param {(event: string, data: any) => void} options.onEvent
 * @returns {Promise<void>}
 */
export async function streamAgentRun({ apiBase, agent, input, threadId, signal, onEvent }) {
    const headers = buildSignedHeaders();
    const url = `${normalizeApiBase(apiBase)}/agent/run/stream`;
    const body = { agent, input };
    const normalizedThreadId = typeof threadId === 'string' ? threadId.trim() : '';

    if (normalizedThreadId) {
        body.threadId = normalizedThreadId;
    }

    let response;

    try {
        response = await fetch(url, {
            method: 'POST',
            headers,
            body: JSON.stringify(body),
            credentials: 'include',
            signal,
        });
    } catch (error) {
        if (error && error.name === 'AbortError') {
            throw error;
        }

        throw new AgentStreamError(DEFAULT_ERROR_MESSAGE, 1000);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();

    // 鉴权 / 验签失败时，Guard 会在进入 Controller 前返回 JSON 信封，
    // 不是 SSE；这里按普通错误体解析。
    if (!response.ok || !contentType.includes('text/event-stream')) {
        const { message, code } = await readErrorPayload(response);

        throw new AgentStreamError(message || DEFAULT_ERROR_MESSAGE, code);
    }

    if (!response.body) {
        throw new AgentStreamError('当前浏览器不支持流式响应', 1002);
    }

    try {
        await consumeEventStream(response.body, onEvent);
    } catch (error) {
        if (error && error.name === 'AbortError') {
            throw error;
        }

        throw new AgentStreamError('连接中断，已保留收到的内容。', 1000);
    }
}
