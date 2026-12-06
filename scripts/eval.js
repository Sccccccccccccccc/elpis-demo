#!/usr/bin/env node
/**
 * Agent 回归跑批脚本
 *
 * 纯 Node：不 import 框架 runtime，走真实 HTTP 端点，
 * 验签、登录 Cookie、DTO 校验与浏览器链路一致。
 *
 * 用法：npm run build:modules && npm run eval
 */
const { createHash, randomUUID } = require('crypto');
const fs = require('fs');
const path = require('path');

// 与框架 app/common/guards/api-sign.guard.ts、浏览器 curl.js 保持同一口径
const SIGN_KEY = 'klx05hb3n1c9ujp8uhxbs2ikkiowp212';
// 演示账号；CI / 其它环境可用环境变量覆盖
const LOGIN_EMAIL = process.env.ELPIS_EVAL_EMAIL || 'admin@blog.local';
const LOGIN_PASSWORD = process.env.ELPIS_EVAL_PASSWORD || 'admin123';
const LOGIN_TIMEOUT_MS = 15000;
const REQUEST_TIMEOUT_MS = 90000;
const INGEST_TIMEOUT_MS = 180000;

function errorMessage(error) {
    return error instanceof Error && error.message ? error.message : String(error);
}

/**
 * 读 demo 自己的 ai.eval 配置
 *
 * config.default.js 依赖 dist/llm-providers，所以 eval 之前必须先 build:modules；
 * 失败时给出明确提示，不吞错误。
 */
function readEvalConfig() {
    let config;

    try {
        config = require('../config/config.default.js');
    } catch (error) {
        throw new Error(
            `无法读取 config/config.default.js（先执行 npm run build:modules）：${errorMessage(error)}`,
        );
    }

    const evalConfig = config && config.ai && config.ai.eval;

    if (!evalConfig || typeof evalConfig !== 'object') {
        throw new Error('config/config.default.js 缺少 ai.eval');
    }

    return evalConfig;
}

function signHeaders() {
    const st = Date.now();

    return {
        s_t: String(st),
        s_sign: createHash('md5').update(`${SIGN_KEY}_${st}`).digest('hex'),
    };
}

async function readJson(response) {
    const text = await response.text();
    let json;

    try {
        json = JSON.parse(text);
    } catch {
        json = undefined;
    }

    return { status: response.status, json, text };
}

async function requestJson(url, options = {}) {
    const {
        method = 'POST',
        cookie = '',
        body,
        timeoutMs = REQUEST_TIMEOUT_MS,
    } = options;
    const headers = { ...signHeaders() };

    if (cookie) {
        headers.cookie = cookie;
    }

    if (body !== undefined) {
        headers['content-type'] = 'application/json';
    }

    const response = await fetch(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
    });
    const parsed = await readJson(response);

    return { response, ...parsed };
}

function requireSuccess(result, label) {
    if (!result.json || result.json.success !== true) {
        const code =
            result.json && result.json.code !== undefined
                ? result.json.code
                : result.status;
        const message =
            (result.json && result.json.message) ||
            result.text.slice(0, 300) ||
            '无响应内容';

        throw new Error(
            `${label}失败（HTTP ${result.status}, code ${code}）：${message}`,
        );
    }

    return result.json.data;
}

/** 登录拿 elpis_auth Cookie；登录接口也走 /api 验签 */
async function login(apiOrigin) {
    const result = await requestJson(`${apiOrigin}/api/auth/login`, {
        method: 'POST',
        body: { email: LOGIN_EMAIL, password: LOGIN_PASSWORD },
        timeoutMs: LOGIN_TIMEOUT_MS,
    });

    requireSuccess(result, '登录');

    const setCookies =
        typeof result.response.headers.getSetCookie === 'function'
            ? result.response.headers.getSetCookie()
            : [];
    const raw = setCookies.length
        ? setCookies.join('\n')
        : String(result.response.headers.get('set-cookie') || '');
    const match = raw.match(/elpis_auth=[^;,\n]+/);

    if (!match) {
        throw new Error('登录成功但响应没有 elpis_auth Cookie');
    }

    return match[0];
}

/** 跑用例前全量重灌一次，保证 rag-fixture 有索引 */
async function ingest(apiBase, cookie) {
    const result = await requestJson(`${apiBase}/rag/ingest`, {
        method: 'POST',
        cookie,
        body: { path: './data/fixtures' },
        timeoutMs: INGEST_TIMEOUT_MS,
    });

    return requireSuccess(result, 'RAG 灌库');
}

async function agentRun(apiBase, cookie, { agent, input, threadId }) {
    const result = await requestJson(`${apiBase}/agent/run`, {
        method: 'POST',
        cookie,
        body: {
            input,
            threadId,
            ...(agent ? { agent } : {}),
        },
    });

    return requireSuccess(result, 'agent/run');
}

/** 断言库来自框架，不在 demo 复制一份 */
function loadAssertions() {
    // 本仓实际包名是 @scccccccc/elpis；保留施工单里的旧包名做兼容兜底
    const candidates = ['@scccccccc/elpis/ai', '@fsiaonma/elpis'];

    for (const name of candidates) {
        try {
            const assertions = require(name);

            if (typeof assertions.runAssertions === 'function') {
                return assertions;
            }
        } catch {
            // 试下一个入口
        }
    }

    throw new Error(
        '无法加载框架断言库（@scccccccc/elpis/ai），请先在 elpis 仓执行 npm run build',
    );
}

function findCaseFiles(casesGlob) {
    if (typeof fs.globSync !== 'function') {
        throw new Error('当前 Node 不支持 fs.globSync，请使用 Node 22+');
    }

    const files = fs
        .globSync(casesGlob)
        .map((file) => path.resolve(process.cwd(), file))
        .sort();

    if (!files.length) {
        throw new Error(
            `没有匹配到用例：${casesGlob}（先执行 npm run build:modules）`,
        );
    }

    return files;
}

function loadSuites(caseFiles) {
    return caseFiles.map((file) => {
        const loaded = require(file);
        const suite = loaded && loaded.default ? loaded.default : loaded;

        if (!suite || !Array.isArray(suite.cases)) {
            throw new Error(`用例文件缺少 cases 数组：${file}`);
        }

        return {
            name:
                typeof suite.name === 'string' && suite.name
                    ? suite.name
                    : path.basename(file),
            cases: suite.cases,
        };
    });
}

/**
 * 跑一个 case
 *
 * turns[] 用同一个 threadId 连跑，最后一轮的 assert 生效；
 * 单轮 case 等价于 turns 只有一轮。
 */
async function runCase(testCase, index, cookie, apiBase, runAssertions) {
    const id =
        typeof testCase.id === 'string' && testCase.id
            ? testCase.id
            : `case-${index + 1}`;
    const turns =
        Array.isArray(testCase.turns) && testCase.turns.length
            ? testCase.turns
            : [{ input: testCase.input, assert: testCase.assert }];
    const threadId = randomUUID();
    let lastData;
    let lastInput = '';

    for (let turnIndex = 0; turnIndex < turns.length; turnIndex += 1) {
        const turn = turns[turnIndex] || {};
        const input = typeof turn.input === 'string' ? turn.input : '';

        if (!input.trim()) {
            return {
                id,
                input: lastInput,
                pass: false,
                reason: `第 ${turnIndex + 1} 轮缺少 input`,
                runId: '',
            };
        }

        lastInput = input;

        try {
            lastData = await agentRun(apiBase, cookie, {
                agent: testCase.agent,
                input,
                threadId,
            });
        } catch (error) {
            return {
                id,
                input,
                pass: false,
                reason: `第 ${turnIndex + 1} 轮请求失败：${errorMessage(error)}`,
                runId: '',
            };
        }
    }

    const lastTurn = turns[turns.length - 1] || {};
    const spec = lastTurn.assert || testCase.assert || {};
    const runId =
        lastData && typeof lastData.runId === 'string' ? lastData.runId : '';

    if (!spec || typeof spec !== 'object' || Object.keys(spec).length === 0) {
        return {
            id,
            input: lastInput,
            pass: false,
            reason: '缺少 assert',
            runId,
        };
    }

    const outcome = runAssertions(lastData, spec);

    return {
        id,
        input: lastInput,
        pass: outcome.pass === true,
        reason: outcome.reason || '',
        runId,
    };
}

function printCase(result) {
    const detail = result.reason ? ` - ${result.reason}` : '';

    console.log(`${result.pass ? 'PASS' : 'FAIL'} ${result.id}${detail}`);
}

function writeReport(reportPath, report) {
    fs.mkdirSync(path.dirname(reportPath), { recursive: true });
    fs.writeFileSync(
        reportPath,
        `${JSON.stringify(report, null, 2)}\n`,
        'utf8',
    );
}

async function main() {
    const evalConfig = readEvalConfig();
    const casesGlob =
        typeof evalConfig.casesGlob === 'string' ? evalConfig.casesGlob : '';
    const reportPathConfig =
        typeof evalConfig.reportPath === 'string'
            ? evalConfig.reportPath
            : '';
    const apiBase = String(
        process.env.ELPIS_EVAL_API_BASE || evalConfig.apiBase || '',
    ).replace(/\/+$/, '');

    if (!casesGlob) {
        throw new Error('ai.eval.casesGlob 未配置');
    }

    if (!reportPathConfig) {
        throw new Error('ai.eval.reportPath 未配置');
    }

    if (!apiBase) {
        throw new Error('ai.eval.apiBase 未配置');
    }

    const apiOrigin = new URL(apiBase).origin;
    const reportPath = path.resolve(process.cwd(), reportPathConfig);
    const { runAssertions } = loadAssertions();
    const suites = loadSuites(findCaseFiles(casesGlob));
    const cases = suites.flatMap((suite) => suite.cases);
    const suiteName =
        suites
            .map((suite) => suite.name)
            .filter(Boolean)
            .join(', ') || 'default';

    if (!cases.length) {
        throw new Error('用例文件里没有 cases');
    }

    console.log(`[eval] suite: ${suiteName}`);
    console.log(`[eval] api: ${apiBase}`);
    console.log(`[eval] login: ${LOGIN_EMAIL}`);

    const cookie = await login(apiOrigin);

    try {
        const ingestResult = (await ingest(apiBase, cookie)) || {};

        console.log(
            `[eval] ingest: ${ingestResult.ingested ?? 0} 个文档 / ${ingestResult.chunks ?? 0} 个片段`,
        );
    } catch (error) {
        // 灌库失败时不阻断其它用例；rag-fixture 会因为没索引而失败，原因会进报告
        console.warn(`[eval] 灌库失败，继续跑用例：${errorMessage(error)}`);
    }

    const results = [];

    for (let index = 0; index < cases.length; index += 1) {
        const testCase = cases[index] || {};
        let result;

        try {
            result = await runCase(
                testCase,
                index,
                cookie,
                apiBase,
                runAssertions,
            );
        } catch (error) {
            result = {
                id:
                    typeof testCase.id === 'string' && testCase.id
                        ? testCase.id
                        : `case-${index + 1}`,
                input: typeof testCase.input === 'string' ? testCase.input : '',
                pass: false,
                reason: `用例执行异常：${errorMessage(error)}`,
                runId: '',
            };
        }

        results.push(result);
        printCase(result);
    }

    const passCount = results.filter((item) => item.pass).length;
    const failCount = results.length - passCount;
    const report = {
        suite: suiteName,
        ranAt: new Date().toISOString(),
        results,
        passCount,
        failCount,
    };

    writeReport(reportPath, report);

    console.log(
        `[eval] ${results.length} cases, ${passCount} passed, ${failCount} failed`,
    );
    console.log(
        `[eval] report: ${path.relative(process.cwd(), reportPath)}`,
    );

    process.exitCode = failCount > 0 ? 1 : 0;
}

main().catch((error) => {
    console.error(`[eval] ${errorMessage(error)}`);
    process.exitCode = 1;
});
