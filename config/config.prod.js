module.exports = {
    name: 'elpis-demo-prod',
    desc: 'production',
    // 数据库配置：连接串只来自部署环境变量，不把线上密码写进仓库
    db: {
        connectionString:
            process.env.POSTGRES_URL
            || process.env.PRISMA_DATABASE_URL
            || process.env.DATABASE_URL
            || '',
    },
}
