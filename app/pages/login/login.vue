<!-- 登录页：深色背景 + 居中卡片 -->
<template>
    <div class="login-page">
        <div class="login-card">

            <!-- 品牌区 -->
            <div class="login-brand">
                <!--
                    用 :src 绑定而不是静态 src：
                    静态 src="/static/icon.png" 会被 Vite 当成模块 import 去解析，
                    而 /static 是 koa-static 在运行时提供的目录（app/public/static），
                    Vite 的项目根下没有这个路径，会直接编译报错。
                -->
                <img class="login-brand__logo" :src="logoUrl" alt="Elpis" />
                <h1 class="login-brand__title">Elpis 管理平台</h1>
                <p class="login-brand__subtitle">请使用账号登录</p>
            </div>

            <!-- 表单区 -->
            <el-form
                ref="formRef"
                class="login-form"
                :model="formModel"
                :rules="rules"
                label-position="top"
                @submit.prevent
            >
                <el-form-item label="邮箱" prop="email">
                    <el-input
                        v-model="formModel.email"
                        size="large"
                        placeholder="请输入邮箱"
                        autocomplete="username"
                        clearable
                        @keyup.enter="onSubmit"
                    />
                </el-form-item>

                <el-form-item label="密码" prop="password">
                    <el-input
                        v-model="formModel.password"
                        type="password"
                        size="large"
                        placeholder="请输入密码"
                        autocomplete="current-password"
                        show-password
                        @keyup.enter="onSubmit"
                    />
                </el-form-item>

                <!-- 错误提示：可读文本 + role="alert"，方便读屏软件播报 -->
                <div v-if="errorText" class="login-error" role="alert">
                    {{ errorText }}
                </div>

                <el-button
                    class="login-submit"
                    type="primary"
                    size="large"
                    :loading="loading"
                    :disabled="loading"
                    @click="onSubmit"
                >
                    {{ loading ? '登录中…' : '登录' }}
                </el-button>
            </el-form>

        </div>
    </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import curl from '$elpisCommon/curl';

// 登录成功后的默认落地页
const DEFAULT_REDIRECT = '/view/project-list';
// 登录页自身，不能作为 redirect 目标，否则会自己跳自己
const LOGIN_PATH = '/view/login';
// 简单邮箱格式：本地部分 @ 域名，域名里带点
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// 项目 icon 由 koa-static 从 app/public/static 提供（运行时路径，交给浏览器解析）
const logoUrl = '/static/icon.png';

const formRef = ref(null);
const loading = ref(false);
const errorText = ref('');

const formModel = reactive({
    email: 'admin@blog.local',
    password: 'admin123',
});

/**
 * 邮箱校验：required 交给 rules，这里只管长度和格式
 * 长度区间与后端 schema 保持一致（5–254）
 */
function validateEmail(rule, value, callback) {
    if (!value) {
        return callback();
    }

    const email = String(value);

    if (email.length < 5 || email.length > 254) {
        return callback(new Error('邮箱长度需为 5–254 位'));
    }

    if (!EMAIL_PATTERN.test(email)) {
        return callback(new Error('请输入正确的邮箱格式'));
    }

    return callback();
}

const rules = {
    email: [
        { required: true, message: '请输入邮箱', trigger: 'blur' },
        { validator: validateEmail, trigger: ['blur', 'change'] },
    ],
    // 密码不 trim：首尾空格是密码的一部分
    password: [
        { required: true, message: '请输入密码', trigger: 'blur' },
        { min: 8, max: 128, message: '密码长度需为 8–128 位', trigger: 'blur' },
    ],
};

/**
 * 解析并校验 redirect 参数
 *
 * 只允许站内 /view/ 路径：拒绝 //evil.example、带协议名的绝对地址、
 * 反斜杠（浏览器会把 \ 当成 /）以及登录页自身。
 *
 * @returns {string} 安全的跳转目标
 */
function resolveRedirect() {
    let raw = '';

    try {
        raw = new URLSearchParams(window.location.search).get('redirect') || '';
    } catch (e) {
        raw = '';
    }

    if (!raw) {
        return DEFAULT_REDIRECT;
    }

    const unsafe = !raw.startsWith('/view/')
        || raw.startsWith('//')
        || raw.includes('\\')
        || /^[a-z][a-z0-9+.-]*:/i.test(raw)
        || raw === LOGIN_PATH
        || raw.startsWith(`${LOGIN_PATH}/`)
        || raw.startsWith(`${LOGIN_PATH}?`);

    return unsafe ? DEFAULT_REDIRECT : raw;
}

/**
 * 提交登录
 * 校验不通过直接返回，不发请求；提交中禁止重复提交
 */
async function onSubmit() {
    if (loading.value) {
        return;
    }

    errorText.value = '';

    const form = formRef.value;
    if (!form) {
        return;
    }

    try {
        await form.validate();
    } catch (e) {
        // 表单校验失败，Element Plus 会在字段下方显示原因
        return;
    }

    loading.value = true;

    try {
        const res = await curl({
            url: '/api/auth/login',
            method: 'POST',
            data: {
                email: formModel.email,
                password: formModel.password,
            },
            errorMessage: '登录失败，请稍后重试',
            // 登录接口自己的 40101 只在这里提示，不触发全局 401 跳转
            skipAuthRedirect: true,
        });

        if (!res || !res.success) {
            errorText.value = (res && res.message) || '登录失败，请稍后重试';
            return;
        }

        // 用 replace，避免登录页留在历史里被“后退”回来
        window.location.replace(resolveRedirect());
    } finally {
        loading.value = false;
    }
}

onMounted(() => {
    errorText.value = '';
});
</script>

<style lang="less" scoped>
/**
 * 登录页样式
 *
 * 深色背景 + 居中卡片，颜色走 Element Plus 的 CSS 变量，
 * 这样 entry.tpl 的 html.dark 生效时不用再写一套暗色样式。
 */

/* entry.tpl 给页面留了 24px padding，登录页要通栏，这里清掉 */
:global(html body) {
    padding: 0;
    margin: 0;
}

.login-page {
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-height: 100vh;
    padding: 24px 16px;
    background:
        radial-gradient(circle at 20% 20%, rgba(64, 158, 255, 0.18), transparent 55%),
        radial-gradient(circle at 80% 80%, rgba(103, 194, 58, 0.12), transparent 55%),
        var(--el-bg-color-page, #141414);
}

.login-card {
    box-sizing: border-box;
    width: 420px;
    /* 窄屏下不横向滚动：最多撑满可视宽度 */
    max-width: 100%;
    padding: 32px 32px 28px;
    border: 1px solid var(--el-border-color-light, #e4e7ed);
    border-radius: 14px;
    background: var(--el-bg-color, #ffffff);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.28);
}

/* ---------- 品牌区 ---------- */
.login-brand {
    margin-bottom: 22px;
    text-align: center;

    &__logo {
        width: 56px;
        height: 56px;
        padding: 6px;
        border-radius: 16px;
        object-fit: contain;
        background: var(--el-fill-color-light, #f5f7fa);
    }

    &__title {
        margin: 12px 0 4px;
        color: var(--el-text-color-primary, #303133);
        font-size: 20px;
        font-weight: 600;
        line-height: 1.4;
        letter-spacing: 0.5px;
    }

    &__subtitle {
        margin: 0;
        color: var(--el-text-color-secondary, #909399);
        font-size: 13px;
        line-height: 1.5;
    }
}

/* ---------- 表单区 ---------- */
.login-form {
    :deep(.el-form-item__label) {
        padding-bottom: 4px;
        color: var(--el-text-color-regular, #606266);
        font-size: 13px;
        line-height: 1.4;
    }

    :deep(.el-form-item) {
        margin-bottom: 18px;
    }
}

/* 错误提示条 */
.login-error {
    margin-bottom: 14px;
    padding: 8px 12px;
    border: 1px solid var(--el-color-danger-light-5, #fab6b6);
    border-radius: 8px;
    background: var(--el-color-danger-light-9, #fef0f0);
    color: var(--el-color-danger, #f56c6c);
    font-size: 13px;
    line-height: 1.5;
    word-break: break-word;
}

/* 登录按钮 */
.login-submit {
    width: 100%;
    margin-top: 2px;
}

/* ---------- 窄屏适配 ---------- */
@media (max-width: 480px) {
    .login-page {
        padding: 16px 12px;
    }

    .login-card {
        padding: 24px 18px 22px;
        border-radius: 12px;
    }

    .login-brand__logo {
        width: 48px;
        height: 48px;
    }

    .login-brand__title {
        font-size: 18px;
    }
}

/* ---------- 动效降级 ---------- */
@media (prefers-reduced-motion: reduce) {
    .login-card {
        transition: none;
    }
}
</style>
