import {createBailianClient} from '../client/client.js'
import {BailianError} from './errors.js'

export const MAX_LIST_PAGES = 100

// 百炼 OpenAPI 通用响应外层
export interface BodyBase {
  code?: string
  message?: string
  requestId?: string
  status?: string
  success?: boolean | string
}

// SDK 抛出的异常结构
interface SdkError {
  code?: string
  data?: {Recommend?: string}
  message?: string
}

/**
 * 百炼服务类基类 (层超类型模式): 统一持有客户端并处理接口错误。
 */
export abstract class BailianApi {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected client: any

  constructor() {
    const connection = createBailianClient()
    if (!connection) throw new BailianError('无法创建百炼客户端')
    this.client = connection.client
  }

  protected async call<T extends BodyBase>(action: string, request: () => Promise<{body?: unknown}>): Promise<T> {
    let response: {body?: unknown}
    try {
      response = await request()
    } catch (error) {
      const {code, data, message} = error as SdkError
      throw BailianError.fromApiFailure(action, {code, message, recommend: data?.Recommend})
    }

    const body = response.body as T | undefined
    if (!body) throw BailianError.fromApiFailure(action, {message: '接口返回为空'})

    // 无权限等失败响应的 HTTP 状态是 200 且可能不带 success 字段, 需同时检查 body.status
    const isFailed = (String(body.success) === 'false') || (Number(body.status) >= 400)
    if (isFailed) throw BailianError.fromApiFailure(action, body)
    return body
  }
}
