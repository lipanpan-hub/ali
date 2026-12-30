import {createMarketClient} from '../client/client.js'
import {getMarketSdk} from '../client/sdk.js'
import {MarketError} from './errors.js'

// SDK 抛出的异常结构
interface SdkError {
  data?: {Recommend?: string}
  message?: string
}

/**
 * 云市场服务类基类 (层超类型 + 外观模式): 统一持有客户端并处理接口异常。
 * 各接口的业务失败结构互不相同, 由子类在拿到 body 后自行判断。
 */
export abstract class MarketApi {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected client: any
  protected sdk: ReturnType<typeof getMarketSdk>

  constructor() {
    const connection = createMarketClient()
    if (!connection) throw new MarketError('无法创建云市场客户端')
    this.client = connection.client
    this.sdk = getMarketSdk()
  }

  protected async call<T>(action: string, request: () => Promise<{body?: unknown}>): Promise<T> {
    let response: {body?: unknown}
    try {
      response = await request()
    } catch (error) {
      const {data, message = '未知错误'} = error as SdkError
      const recommend = data?.Recommend ? `\n诊断建议: ${data.Recommend}` : ''
      throw new MarketError(`${action}失败: ${message}${recommend}`)
    }

    if (!response.body) throw new MarketError(`${action}失败: 接口返回为空`)
    return response.body as T
  }
}
