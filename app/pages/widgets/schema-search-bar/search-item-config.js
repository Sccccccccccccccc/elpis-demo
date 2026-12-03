import frameworkSearchItem from './complex-view/framework-search-item/framework-search-item.vue'
import searchItem from './complex-view/demo-search-item/demo-search-item.vue'

// 业务扩展搜索项：与框架 SearchItemConfig 合并，同名 key 覆盖框架实现。
// input / select / dateRange 用包装组件包一层，补上框架 searchComList 的注册
// （BASE-03，见 sdd/article/plan.md §5），否则搜索 / 重置拿不到值。
const SearchItemConfig = {
    input: {
        component: frameworkSearchItem
    },
    select: {
        component: frameworkSearchItem
    },
    dateRange: {
        component: frameworkSearchItem
    },
    demoSearchItem: {
        component: searchItem
    }
}

export default SearchItemConfig;
