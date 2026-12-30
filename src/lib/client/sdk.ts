import {createRequire} from 'node:module'

// 阿里云 SDK 延迟加载入口:
// 这些 SDK 包体积很大, 在模块顶层 require 会让 CLI 启动时加载全部模型定义
// (实测 @alicloud/ecs20140526 与 @alicloud/vpc20160428 单次加载各需约 10 秒),
// 因此只在真正发起 API 调用时才 require, 命中后由 Node 的模块缓存复用。
const require = createRequire(import.meta.url)

// 百炼 SDK 的类型声明会级联引用 @darabonba/typescript, 其 websocket.d.ts 依赖未安装的 ws 类型,
// 直接写 typeof import(...) 会让 tsc 解析该声明链并报错, 因此只声明运行期用到的构造签名
interface BailianSdkModule {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  default: new (config: any) => any
}

export function getBailianSdk(): BailianSdkModule {
  return require('@alicloud/bailian20231229') as BailianSdkModule
}

export function getBssSdk(): typeof import('@alicloud/bssopenapi20171214') {
  
  return require('@alicloud/bssopenapi20171214')
}

export function getEcsSdk(): typeof import('@alicloud/ecs20140526') {
  
  return require('@alicloud/ecs20140526')
}

export function getMarketSdk(): typeof import('@alicloud/market20151101') {
  return require('@alicloud/market20151101')
}

// NLS SDK 未提供类型声明, 这里只声明实际用到的构造签名
interface NlsFileTransClientCtor {
  new (options: {
    accessKeyId: string
    accessKeySecret: string
    apiVersion: string
    endpoint: string
  }): unknown
}

export function getNlsSdk(): NlsFileTransClientCtor {
  return require('@alicloud/nls-filetrans-2018-08-17') as NlsFileTransClientCtor
}

export function getOpenApiCore(): typeof import('@alicloud/openapi-core') {
  
  return require('@alicloud/openapi-core')
}

export function getTingwuSdk(): typeof import('@alicloud/tingwu20230930') {
  
  return require('@alicloud/tingwu20230930')
}

export function getVpcSdk(): typeof import('@alicloud/vpc20160428') {
  
  return require('@alicloud/vpc20160428')
}

// ali-oss 的类型声明与包内实际导出形态不一致, 保持与原先 require 一致的非严格类型
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getOssSdk(): any {
  return require('ali-oss')
}