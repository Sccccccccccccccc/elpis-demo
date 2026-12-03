/**
 * 文章管理项目
 *
 * projKey = article 由目录名生成（model/content/project/article.js）。
 * homePage 写相对路径，项目列表拼 /view/dashboard 打开，见 sdd/article/spec.md §3.1。
 */

module.exports = {
    name: '编程知识文章',
    desc: '编程知识文章管理，列表与增删改查全部走 PostgreSQL',
    homePage: '/schema?project_key=article&key=article',
}
