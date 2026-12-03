/**
 * 内容管理板块
 *
 * 结构详情查看 docs/dashboard-model.js。
 * modelKey = content 由目录名生成；project/article.js 与本文件必须同时存在，
 * 项目列表才会出现「内容管理 → 编程知识文章」卡片（见 sdd/article/spec.md §3.1）。
 */

// article.status 的三态；searchOption 多一个「全部」，沿用商品 -1 的约定
const STATUS_ENUM = [
    {
        label: '草稿',
        value: 'draft',
    },
    {
        label: '已发布',
        value: 'published',
    },
    {
        label: '已归档',
        value: 'archived',
    },
]

const STATUS_SEARCH_ENUM = [
    {
        label: '全部',
        value: '-1',
    },
    ...STATUS_ENUM,
]

module.exports = {
    model: 'dashboard',
    name: '内容管理',
    desc: '含编程知识文章的内容后台',
    menu: [
        {
            key: 'article',
            name: '文章管理',
            menuType: 'module',
            moduleType: 'schema',
            schemaConfig: {
                api: '/api/project/article',
                schema: {
                    type: 'object',
                    properties: {
                        id: {
                            type: 'string',
                            title: '文章ID',
                            tableOption: {
                                width: 300,
                                'show-overflow-tooltip': true,
                            },
                            detailPannelOption: {
                                comType: 'input',
                            },
                        },
                        title: {
                            type: 'string',
                            title: '标题',
                            maxLength: 200,
                            tableOption: {
                                width: 260,
                                'show-overflow-tooltip': true,
                            },
                            searchOption: {
                                comType: 'input',
                            },
                            createFormOption: {
                                comType: 'input',
                                placeholder: '请输入文章标题',
                            },
                            editFormOption: {
                                comType: 'input',
                            },
                            detailPannelOption: {
                                comType: 'input',
                            },
                        },
                        content: {
                            type: 'string',
                            title: '正文',
                            // 正文只给新建 / 编辑 / 详情，不给 tableOption（表格不显示正文列）
                            createFormOption: {
                                comType: 'markdown',
                                placeholder: '支持 Markdown：标题、粗体、列表、代码块、链接',
                            },
                            editFormOption: {
                                comType: 'markdown',
                            },
                            detailPannelOption: {
                                comType: 'markdown',
                            },
                        },
                        status: {
                            type: 'string',
                            title: '状态',
                            tableOption: {
                                width: 110,
                            },
                            searchOption: {
                                comType: 'select',
                                enumList: STATUS_SEARCH_ENUM,
                            },
                            // 新建表单不放状态：框架 select 的 model 默认值是 {}（BASE-04），
                            // 新建时会把状态初始化成非法值；状态由后端默认 draft，建好后再在编辑里改
                            editFormOption: {
                                comType: 'select',
                                enumList: STATUS_ENUM,
                            },
                            detailPannelOption: {
                                comType: 'select',
                                enumList: STATUS_ENUM,
                            },
                        },
                        author_id: {
                            type: 'string',
                            title: '作者',
                            tableOption: {
                                width: 300,
                                'show-overflow-tooltip': true,
                            },
                            detailPannelOption: {
                                comType: 'input',
                            },
                        },
                        created_at: {
                            type: 'string',
                            title: '创建时间',
                            tableOption: {
                                width: 210,
                            },
                            searchOption: {
                                comType: 'dateRange',
                            },
                            detailPannelOption: {
                                comType: 'input',
                            },
                        },
                        updated_at: {
                            type: 'string',
                            title: '更新时间',
                            tableOption: {
                                width: 210,
                            },
                            detailPannelOption: {
                                comType: 'input',
                            },
                        },
                    },
                    required: ['title'],
                },
                tableConfig: {
                    headerButtons: [
                        {
                            label: '新增文章',
                            eventKey: 'showComponent',
                            eventOption: {
                                comName: 'createForm',
                            },
                            type: 'primary',
                            plain: true,
                        },
                    ],
                    rowButtons: [
                        {
                            label: '查看',
                            eventKey: 'showComponent',
                            type: 'primary',
                            eventOption: {
                                comName: 'detailPannel',
                            },
                        },
                        {
                            label: '修改',
                            eventKey: 'showComponent',
                            type: 'warning',
                            eventOption: {
                                comName: 'editForm',
                            },
                        },
                        {
                            label: '删除',
                            eventKey: 'remove',
                            type: 'danger',
                            eventOption: {
                                // table-panel 只发一个主键参数，DELETE DTO 只校验 id
                                params: {
                                    id: 'schema::id',
                                },
                            },
                        },
                    ],
                },
                // 动态组件
                componentConfig: {
                    createForm: {
                        mainKey: 'id',
                        title: '新增文章',
                        saveBtnText: '新增文章',
                    },
                    editForm: {
                        mainKey: 'id',
                        title: '编辑文章',
                        saveBtnText: '保存文章',
                    },
                    detailPannel: {
                        mainKey: 'id',
                        title: '文章详情',
                    },
                },
            },
        },
    ],
}
