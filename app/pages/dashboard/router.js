module.exports = ({ routes, siderRoutes }) => {
    // 头部路由
    routes.push({
        path: '/view/dashboard/todo',
        component: () => import('./todo-view/todo-view.vue')
    })

    // 侧边栏路由
    siderRoutes.push({
        path: 'todo',
        component: () => import('./todo-view/todo-view.vue')
    })
}
