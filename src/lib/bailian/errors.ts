// 百炼返回的无权限错误码 (实测: 知识库接口与数据中心接口返回的错误码不同)
const PERMISSION_ERROR_CODES = new Set(['Index.NoWorkspacePermissions', 'NOT AUTHORIZED'])
const PERMISSION_HINT =
  '当前 AccessKey 无权访问该业务空间: RAM 用户需授予 AliyunBailianDataFullAccess 权限并加入该业务空间, 或用 --workspace-id 指定其他业务空间。'

export interface ApiFailure {
  code?: string
  message?: string
  recommend?: string
  requestId?: string
}

// 可预期的业务错误: 命令层只打印信息并以非零码退出, 不输出调用栈
export class BailianError extends Error {
  name = 'BailianError'

  static fromApiFailure(action: string, failure: ApiFailure): BailianError {
    const {code, message = '未知错误', recommend, requestId} = failure
    const hasCodeInMessage = Boolean(code) && message.includes(code as string)
    const lines = [`${action}失败: ${message}${code && !hasCodeInMessage ? ` (${code})` : ''}`]
    if (requestId) lines.push(`RequestId: ${requestId}`)
    if (recommend) lines.push(`诊断建议: ${recommend}`)
    if (code && PERMISSION_ERROR_CODES.has(code)) lines.push(PERMISSION_HINT)
    return new BailianError(lines.join('\n'))
  }
}
