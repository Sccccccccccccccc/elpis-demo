module.exports = (app) =>  class DemoController{
  async index() {
    this.ctx.body = 'Hello Elpis!';
  }
}