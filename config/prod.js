module.exports = {
  env: {
    NODE_ENV: '"production"'
  },
  defineConstants: {},
  mini: {
    // 生产构建移除所有 console.* 调用
    terser: {
      enable: true,
      config: {
        compress: {
          drop_console: true,
        },
      },
    },
  },
  h5: {}
}
