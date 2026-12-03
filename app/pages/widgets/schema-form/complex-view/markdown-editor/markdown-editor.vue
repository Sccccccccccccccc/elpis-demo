<template>
    <div class="schema-form-item markdown-editor">
        <div class="markdown-editor__panes">
            <el-input
                v-model="dtoValue"
                type="textarea"
                class="markdown-editor__input"
                :autosize="{ minRows: 8, maxRows: 20 }"
                :placeholder="placeholder"
                @blur="validate"
            ></el-input>

            <!-- 预览：先转义再套 Markdown 语法，避免 v-html 执行原样 HTML -->
            <div class="markdown-editor__preview" v-html="previewHtml"></div>
        </div>

        <!-- 错误信息 -->
        <div v-if="validTip" class="schema-form-item__error">
            {{ schema.errorMsg || validTip }}
        </div>
    </div>
</template>

<script setup>
import { computed, ref, toRefs, watch, onMounted } from 'vue'

const props = defineProps({
    schemaKey: {
        type: String,
        default: ''
    },
    schema: {
        type: Object,
        default: () => ({})
    },
    model: {
        type: String,
        default: undefined
    },
})

const { schemaKey, schema, model } = toRefs(props)

const validTip = ref(null)
const dtoValue = ref('')
const placeholder = computed(
    () => schema.value?.option?.placeholder ?? '支持 Markdown，右侧实时预览',
)

const initData = () => {
    dtoValue.value = model.value ?? schema.value?.option?.default ?? ''
    validTip.value = null
}

onMounted(() => {
    initData()
})

watch([model, schema], () => {
    initData()
})

const validate = () => {
    validTip.value = null

    if (schema.value?.option?.required && !String(dtoValue.value).trim()) {
        validTip.value = '不能为空'
        return false
    }

    const maxLength = Number(schema.value?.maxLength)

    if (Number.isInteger(maxLength) && maxLength > 0 && String(dtoValue.value).length > maxLength) {
        validTip.value = `长度不能超过${maxLength}位`
        return false
    }

    return true
}

const getValue = () => {
    return dtoValue.value !== undefined ? {
        [schemaKey.value]: dtoValue.value
    } : {}
}

const escapeHtml = (value) => String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

// 只认 http(s) / 站内绝对路径，其他链接退化成纯文本
const safeHref = (href) => (
    /^https?:\/\//i.test(href) || href.startsWith('/') ? href : ''
)

const renderInline = (text) => text
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (matched, label, href) => {
        const safe = safeHref(href)
        return safe
            ? `<a href="${safe}" target="_blank" rel="noopener noreferrer">${label}</a>`
            : label
    })

/**
 * 极简 Markdown 渲染：标题 / 粗斜体 / 行内代码 / 代码块 / 列表 / 引用 / 链接。
 * 输入先 escapeHtml，再套标签，保证内容里的 HTML 不会被执行。
 */
const renderMarkdown = (source) => {
    const lines = String(source ?? '').replace(/\r\n/g, '\n').split('\n')
    const html = []
    let inCode = false
    let listType = ''
    let paragraph = []

    const flushParagraph = () => {
        if (paragraph.length) {
            html.push(`<p>${renderInline(paragraph.join('<br>'))}</p>`)
            paragraph = []
        }
    }

    const closeList = () => {
        if (listType) {
            html.push(`</${listType}>`)
            listType = ''
        }
    }

    const openList = (type) => {
        if (listType !== type) {
            closeList()
            html.push(`<${type}>`)
            listType = type
        }
    }

    for (const rawLine of lines) {
        if (/^```/.test(rawLine.trim())) {
            flushParagraph()
            closeList()

            if (inCode) {
                html.push('</code></pre>')
                inCode = false
            } else {
                html.push('<pre class="markdown-editor__code"><code>')
                inCode = true
            }

            continue
        }

        if (inCode) {
            html.push(`${escapeHtml(rawLine)}\n`)
            continue
        }

        const line = rawLine.trim()

        if (!line) {
            flushParagraph()
            closeList()
            continue
        }

        const heading = line.match(/^(#{1,6})\s+(.*)$/)

        if (heading) {
            flushParagraph()
            closeList()
            const level = heading[1].length
            html.push(`<h${level}>${renderInline(escapeHtml(heading[2]))}</h${level}>`)
            continue
        }

        if (/^(-{3,}|\*{3,})$/.test(line)) {
            flushParagraph()
            closeList()
            html.push('<hr>')
            continue
        }

        const quote = line.match(/^>\s?(.*)$/)

        if (quote) {
            flushParagraph()
            closeList()
            html.push(`<blockquote>${renderInline(escapeHtml(quote[1]))}</blockquote>`)
            continue
        }

        const unordered = line.match(/^[-*+]\s+(.*)$/)

        if (unordered) {
            flushParagraph()
            openList('ul')
            html.push(`<li>${renderInline(escapeHtml(unordered[1]))}</li>`)
            continue
        }

        const ordered = line.match(/^\d+\.\s+(.*)$/)

        if (ordered) {
            flushParagraph()
            openList('ol')
            html.push(`<li>${renderInline(escapeHtml(ordered[1]))}</li>`)
            continue
        }

        closeList()
        paragraph.push(escapeHtml(line))
    }

    flushParagraph()
    closeList()

    if (inCode) {
        html.push('</code></pre>')
    }

    return html.join('') || '<p class="markdown-editor__empty">（暂无内容）</p>'
}

const previewHtml = computed(() => renderMarkdown(dtoValue.value))

const name = ref('markdown')

defineExpose({
    validate,
    getValue,
    name,
})
</script>

<style lang="less" scoped>
.markdown-editor {
    width: 100%;

    &__panes {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        gap: 12px;
    }

    &__preview {
        min-height: 180px;
        max-height: 420px;
        padding: 10px 12px;
        overflow: auto;
        border: 1px solid var(--el-border-color);
        border-radius: 6px;
        background: var(--el-fill-color-blank);
        color: var(--el-text-color-regular);
        font-size: 13px;
        line-height: 1.7;
        word-break: break-word;

        :deep(h1),
        :deep(h2),
        :deep(h3),
        :deep(h4) {
            margin: 0.6em 0 0.4em;
            color: var(--el-text-color-primary);
            font-weight: 600;
        }

        :deep(h1) { font-size: 20px; }
        :deep(h2) { font-size: 17px; }
        :deep(h3) { font-size: 15px; }

        :deep(p) {
            margin: 0.4em 0;
        }

        :deep(ul),
        :deep(ol) {
            margin: 0.4em 0;
            padding-left: 1.4em;
        }

        :deep(blockquote) {
            margin: 0.4em 0;
            padding: 4px 10px;
            border-left: 3px solid var(--el-color-primary-light-5);
            background: var(--el-fill-color-light);
            color: var(--el-text-color-secondary);
        }

        :deep(code) {
            padding: 1px 4px;
            border-radius: 4px;
            background: var(--el-fill-color);
            font-family: Consolas, Monaco, monospace;
        }

        :deep(.markdown-editor__code) {
            margin: 0.5em 0;
            padding: 10px;
            overflow: auto;
            border-radius: 6px;
            background: var(--el-fill-color);
            white-space: pre-wrap;
        }

        :deep(a) {
            color: var(--el-color-primary);
        }

        :deep(hr) {
            border: none;
            border-top: 1px solid var(--el-border-color);
        }
    }

    &__empty {
        color: var(--el-text-color-placeholder);
    }
}

/* 窄屏时上下排，避免两栏挤在一起 */
@media (max-width: 900px) {
    .markdown-editor__panes {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
