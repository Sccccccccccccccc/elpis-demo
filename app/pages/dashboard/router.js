function readQueryValue(value) {
    const first = Array.isArray(value) ? value[0] : value;

    return typeof first === 'string' ? first.trim() : '';
}

// 1/2 的 model homePage 用 2.0 主参数 proj_key；dashboard 仍读 project_key。
// 进入 agent / trace 时补齐别名，避免 /api/project 442 和菜单切项目丢上下文。
function withProjectAlias(to, from, next) {
    const query = { ...to.query };
    const projKey = readQueryValue(query.proj_key);
    const projectKey = readQueryValue(query.project_key);
    let changed = false;

    if (!projectKey && projKey) {
        query.project_key = projKey;
        changed = true;
    }

    if (!projKey && projectKey) {
        query.proj_key = projectKey;
        changed = true;
    }

    if (!changed) {
        next();
        return;
    }

    next({
        path: to.path,
        query,
        hash: to.hash,
        replace: true
    });
}

export default ({ routes, siderRoutes }) => {
    // 头部路由
    routes.push({
        path: '/view/dashboard/todo',
        component: () => import('./todo-view/todo-view.vue')
    })

    routes.push({
        path: '/view/dashboard/agent',
        component: () => import('./agent/agent.vue'),
        beforeEnter: withProjectAlias
    })

    routes.push({
        path: '/view/dashboard/trace',
        component: () => import('./trace/trace.vue'),
        beforeEnter: withProjectAlias
    })

    routes.push({
        path: '/view/dashboard/eval',
        component: () => import('./eval/eval.vue')
    })

    // 侧边栏路由
    siderRoutes.push({
        path: 'todo',
        component: () => import('./todo-view/todo-view.vue')
    })
}
