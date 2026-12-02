'use strict'
const path = require('path')

function resolve(dir) {
  return path.join(__dirname, dir)
}

const name = 'Quản lý đánh giá 1 sao của khách hàng | dienmaycholon' // page title

// If your port is set to 80,
// use administrator privileges to execute the command line.
// For example, Mac: sudo npm run
// You can change the port by the following method:
// port = 9527 npm run dev OR npm run dev --port = 9527
const port = process.env.port || process.env.npm_config_port || 9527 // dev port

// All configuration item explanations can be find in https://cli.vuejs.org/config/
module.exports = {
  /**
   * You will need to set publicPath if you plan to deploy your site under a sub path,
   * for example GitHub Pages. If you plan to deploy your site to https://foo.github.io/bar/,
   * then publicPath should be set to "/bar/".
   * In most cases please use '/' !!!
   * Detail: https://cli.vuejs.org/config/#publicpath
   */
  publicPath: '/',
  outputDir: 'dist',
  assetsDir: 'static',
  lintOnSave: process.env.NODE_ENV === 'development',
  productionSourceMap: false,
  filenameHashing: false,
  configureWebpack: {
    // provide the app's title in webpack's name field, so that
    // it can be accessed in index.html to inject the correct title.
    name: name,
    resolve: {
      alias: {
        '@': resolve('src')
      }
    }
  },
  chainWebpack(config) {
    // when there are many pages, it will cause too many meaningless requests
    config.plugins.delete('prefetch')

    // Chọn API theo port của trang lúc chạy (runtime):
    // trang mở ở port 11443 (https) -> https://apitk.stdmcl.com:11443
    // các port khác                 -> http://apitk.stdmcl.com:8099
    // Chỉ áp dụng cho biến env đang trỏ tới apitk.stdmcl.com.
    const API_TK_RUNTIME =
      '(typeof window !== "undefined" && window.location.port === "11443"' +
      ' ? "https://apitk.stdmcl.com:11443"' +
      ' : "http://apitk.stdmcl.com:8099")'
    config.plugin('define').tap(args => {
      const env = args[0]['process.env']
      ;['VUE_APP_BASE_API', 'VUE_APP_BASE_API_DEV'].forEach(key => {
        if (env[key] && env[key].includes('apitk.stdmcl.com')) {
          env[key] = API_TK_RUNTIME
        }
      })
      return args
    })

    // set svg-sprite-loader
    config.module
      .rule('svg')
      .exclude.add(resolve('src/icons'))
      .end()
    config.module
      .rule('icons')
      .test(/\.svg$/)
      .include.add(resolve('src/icons'))
      .end()
      .use('svg-sprite-loader')
      .loader('svg-sprite-loader')
      .options({
        symbolId: 'icon-[name]'
      })
      .end()

    config
      .when(process.env.NODE_ENV !== 'development',
        config => {

          config
            .optimization.splitChunks({
              cacheGroups: {
                default: false
              }
            })
        }
      )
  }
}
