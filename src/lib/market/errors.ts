// 可预期的业务错误: 命令层只打印信息并以非零码退出, 不输出调用栈
export class MarketError extends Error {
  name = 'MarketError'
}
