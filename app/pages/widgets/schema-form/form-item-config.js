import demoFormItem from './complex-view/demo-form-item/demo-form-item.vue'
import markdownEditor from './complex-view/markdown-editor/markdown-editor.vue'

const formItemConfig = {
    // 正文编辑器：textarea + 实时预览，comType 与 schema 里写的 markdown 一致
    markdown: {
        component: markdownEditor
    },
    demoFormItem: {
        component: demoFormItem
    }
}

export default formItemConfig