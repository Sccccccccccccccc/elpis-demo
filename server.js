const { serverStart } = require('@scccccccc/elpis')

const app = serverStart({
    name: 'elpis-demo',
    homePage: '/view/project-list',
})

// console.log('---demo---app.middlewares---', app.middlewares);
// console.log('---demo---app.routerSchema---', app.routerSchema);
// console.log('---demo---app.controller---', app.controller);
// console.log('---demo---app.service---', app.service);
// console.log('---demo---app.config---', app.config);
console.log('---demo---app.extend.logger---', app.logger, app.demo1121);

