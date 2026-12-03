<template>
    <!--
      渲染框架原有的搜索项组件，保持样式 / 行为不变。
      BASE-03：框架 schema-search-bar.vue 用 :ref="searchComList"（非函数 ref）在
      v-for 里收集子组件，Vue 3 下拿到的是 ref([]) 解包后的空数组，子组件永远注册不进去，
      导致搜索 / 重置拿不到值。业务侧在 setup 里补一次注册，不改框架源码。
    -->
    <component
        :is="baseComponent"
        ref="innerRef"
        :schemaKey="schemaKey"
        :schema="schema"
        @loaded="onLoaded"
    />
</template>

<script setup>
import { computed, getCurrentInstance, onBeforeUnmount, ref } from 'vue'
import elpisInput from '$elpisPages/widget/schema-search-bar/complex-view/input/input.vue'
import elpisSelect from '$elpisPages/widget/schema-search-bar/complex-view/select/select.vue'
import elpisDateRange from '$elpisPages/widget/schema-search-bar/complex-view/date-range/date-range.vue'

const props = defineProps({
    schemaKey: {
        type: String,
        default: '',
    },
    schema: {
        type: Object,
        default: () => ({}),
    },
})

const emit = defineEmits(['loaded'])

// 按 schema.option.comType 复用框架原组件，本组件只做「注册」这一件事
const baseMap = {
    input: elpisInput,
    select: elpisSelect,
    dateRange: elpisDateRange,
}

const baseComponent = computed(
    () => baseMap[props.schema?.option?.comType] ?? elpisInput,
)

const innerRef = ref(null)

const getValue = () => innerRef.value?.getValue?.() ?? {}

const reset = () => {
    innerRef.value?.reset?.()
}

// 本组件挂在 el-form-item 下，真正的 schema-search-bar 在更上层：
// 沿 parent 链找持有 searchComList 的那个组件实例。
// searchComList 在 dev 下是解包后的数组，也兼容仍然拿到 Ref 的情况。
const resolveParentList = () => {
    let parent = getCurrentInstance()?.parent

    while (parent) {
        const rawList = parent.setupState?.searchComList
        const list = Array.isArray(rawList) ? rawList : rawList?.value

        if (Array.isArray(list)) {
            return list
        }

        parent = parent.parent
    }

    return undefined
}

const parentList = resolveParentList()

const entry = { getValue, reset }

if (Array.isArray(parentList)) {
    parentList.push(entry)
}

onBeforeUnmount(() => {
    const index = Array.isArray(parentList) ? parentList.indexOf(entry) : -1

    if (index > -1) {
        parentList.splice(index, 1)
    }
})

const onLoaded = () => {
    emit('loaded')
}
</script>
