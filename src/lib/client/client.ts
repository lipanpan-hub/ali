import {ToolConfigManager} from '../config/index.js'
import {getBailianSdk, getBssSdk, getEcsSdk, getMarketSdk, getNlsSdk, getOpenApiCore, getTingwuSdk, getVpcSdk} from './sdk.js'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SdkClient = any

let cached: null | {config: {accessKeyId: string; accessKeySecret: string}; region: string; site: string} = null

function getConfig() {
  if (cached) return cached

  const profile = ToolConfigManager.resolve().getCurrentProfile()
  if (!profile || !profile.access_key_id) {
    console.log('配置文件不存在或缺少 AccessKey, 请使用 ali config set 命令生成配置文件。')
    return null
  }

  cached = {
    config: {accessKeyId: profile.access_key_id, accessKeySecret: profile.access_key_secret},
    region: profile.region_id,
    site: profile.site,
  }
  return cached
}

export function resetAliClient(): void {
  cached = null
}

export interface ClientWithRegion {
  client: SdkClient
  region: string
}

export function createBailianClient(): ClientWithRegion | null {
  const c = getConfig()
  if (!c) return null
  const {$OpenApiUtil} = getOpenApiCore()
  const BailianClient = getBailianSdk().default
  // 百炼知识库 API 仅部署在华北2(北京), endpoint 与 regionId 固定, 不读取配置地域
  const config = new $OpenApiUtil.Config({...c.config, endpoint: 'bailian.cn-beijing.aliyuncs.com'})
  return {client: new BailianClient(config), region: 'cn-beijing'}
}

export function createEcsClient(): ClientWithRegion | null {
  const c = getConfig()
  if (!c) return null
  const {$OpenApiUtil} = getOpenApiCore()
  const EcsClient = getEcsSdk().default
  const config = new $OpenApiUtil.Config({...c.config, endpoint: `ecs.${c.region}.aliyuncs.com`})
  return {client: new EcsClient(config), region: c.region}
}

export function createVpcClient(): ClientWithRegion | null {
  const c = getConfig()
  if (!c) return null
  const {$OpenApiUtil} = getOpenApiCore()
  const VpcClient = getVpcSdk().default
  const config = new $OpenApiUtil.Config({...c.config, endpoint: `vpc.${c.region}.aliyuncs.com`})
  return {client: new VpcClient(config), region: c.region}
}

export function createBssClient(): ClientWithRegion | null {
  const c = getConfig()
  if (!c) return null
  const {$OpenApiUtil} = getOpenApiCore()
  const BssClient = getBssSdk().default
  // BSS 账单为账号级全局服务, 国内站与国际站使用不同的中心化 endpoint
  const endpoint = c.site === 'intl' ? 'business.ap-southeast-1.aliyuncs.com' : 'business.aliyuncs.com'
  const config = new $OpenApiUtil.Config({...c.config, endpoint})
  return {client: new BssClient(config), region: c.region}
}

export function createTingwuClient(): ClientWithRegion | null {
  const c = getConfig()
  if (!c) return null
  const {$OpenApiUtil} = getOpenApiCore()
  const TingwuClient = getTingwuSdk().default
  // 通义听悟仅部署在华北2(北京), endpoint 与 regionId 固定, 不读取配置地域
  const config = new $OpenApiUtil.Config({...c.config, endpoint: 'tingwu.cn-beijing.aliyuncs.com', regionId: 'cn-beijing'})
  return {client: new TingwuClient(config), region: 'cn-beijing'}
}

export function createMarketClient(): ClientWithRegion | null {
  const c = getConfig()
  if (!c) return null

  const {$OpenApiUtil} = getOpenApiCore()
  const MarketClient = getMarketSdk().default
  // 云市场为账号级中心化服务, 国内站与国际站使用不同的 endpoint
  const endpoint = c.site === 'intl' ? 'market.ap-southeast-1.aliyuncs.com' : 'market.aliyuncs.com'
  const config = new $OpenApiUtil.Config({...c.config, endpoint})
  return {client: new MarketClient(config), region: c.region}
}

export function createNlsClient(): ClientWithRegion | null {
  const c = getConfig()
  if (!c) return null
  // 录音文件识别为中心化服务, endpoint 固定上海, 基于 pop-core RPCClient 而非 OpenApi
  const NlsFileTransClient = getNlsSdk()
  const client = new NlsFileTransClient({
    accessKeyId: c.config.accessKeyId,
    accessKeySecret: c.config.accessKeySecret,
    apiVersion: '2018-08-17',
    endpoint: 'http://filetrans.cn-shanghai.aliyuncs.com',
  })
  return {client, region: 'cn-shanghai'}
}