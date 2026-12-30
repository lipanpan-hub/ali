import type {
  DescribeApiMeteringResponseBody,
  DescribeInstanceResponseBody,
  DescribeInstancesResponseBody,
  DescribeOrderResponseBody,
} from '@alicloud/market20151101'

import Table from 'cli-table3'

import {createRuntime} from '../client/runtime.js'
import {MarketApi} from './api.js'
import {MarketError} from './errors.js'
import {formatRemainingDays, formatSensitiveJson, formatTime, truncate} from './format.js'

// 接口取值: 1 套餐包, 2 资源包
export const METERING_TYPES = {package: 1, resource: 2}

export interface InstanceListOptions {
  page: number
  size: number
  type?: string
}

export class InstanceManager extends MarketApi {
  // #region 已购实例列表
  async listInstances({page, size, type}: InstanceListOptions): Promise<void> {
    const request = new this.sdk.DescribeInstancesRequest({pageNumber: page, pageSize: size, productType: type})
    const body = await this.call<DescribeInstancesResponseBody>('查询已购实例', () =>
      this.client.describeInstancesWithOptions(request, createRuntime()),
    )
    const instances = body.instanceItems?.instanceItem ?? []
    if (instances.length === 0) {
      console.log('没有已购买的云市场实例')
      return
    }

    const table = new Table({head: ['实例ID', '商品', '类型', '状态', '到期时间', '剩余', '订单ID']})
    for (const instance of instances) {
      table.push([
        String(instance.instanceId ?? '-'),
        truncate(instance.productName ?? '-', 24),
        instance.productType ?? '-',
        instance.status ?? '-',
        formatTime(instance.endOn),
        formatRemainingDays(instance.endOn),
        String(instance.orderId ?? '-'),
      ])
    }

    console.log(table.toString())
    console.log(`第 ${page} 页, 本页 ${instances.length} 条, 共 ${body.totalCount ?? 0} 条`)
  }
  // #endregion

  // #region 实例详情
  async showInstance(instanceId: string, isSecretVisible: boolean): Promise<void> {
    const request = new this.sdk.DescribeInstanceRequest({instanceId})
    const body = await this.call<DescribeInstanceResponseBody>('查询实例详情', () =>
      this.client.describeInstanceWithOptions(request, createRuntime()),
    )
    // 实测: 实例不存在时返回空对象而不是错误
    if (!body.instanceId) throw new MarketError(`未找到实例 ${instanceId}`)

    console.log(`实例: ${body.instanceId} | 状态: ${body.status ?? '-'}${body.isTrial ? ' (试用)' : ''}`)
    console.log(`商品: ${body.productName ?? '-'} (${body.productCode ?? '-'}) | 类型: ${body.productType ?? '-'}`)
    console.log(`服务商: ${body.supplierName ?? '-'} | 订单ID: ${body.orderId ?? '-'}`)
    console.log(`创建: ${formatTime(body.createdOn)} | 开通: ${formatTime(body.beganOn)}`)
    console.log(`到期: ${formatTime(body.endOn)} | 剩余: ${formatRemainingDays(body.endOn)}`)
    if (body.componentJson) console.log(`规格: ${body.componentJson}`)

    const sensitiveFields = [
      ['应用信息', body.appJson],
      ['主机信息', body.hostJson],
      ['扩展信息', body.extendJson],
    ]
    for (const [label, jsonText] of sensitiveFields) {
      if (jsonText) console.log(`${label}: ${formatSensitiveJson(jsonText, isSecretVisible)}`)
    }
  }
  // #endregion

  // #region 订单详情
  async showOrder(orderId: string): Promise<void> {
    const request = new this.sdk.DescribeOrderRequest({orderId})
    const body = await this.call<DescribeOrderResponseBody>('查询订单', () =>
      this.client.describeOrderWithOptions(request, createRuntime()),
    )
    // 实测: 订单不存在时只返回 requestId
    if (!body.orderId) throw new MarketError(`未找到订单 ${orderId}`)

    console.log(`订单: ${body.orderId} | ${body.orderType ?? '-'} | 订单状态: ${body.orderStatus ?? '-'} | 支付状态: ${body.payStatus ?? '-'}`)
    console.log(`商品: ${body.productName ?? '-'} (${body.productCode ?? '-'}) × ${body.quantity ?? '-'}`)
    console.log(`原价: ${body.originalPrice ?? '-'} | 应付: ${body.totalPrice ?? '-'} | 实付: ${body.paymentPrice ?? '-'} | 代金券: ${body.couponPrice ?? '-'}`)
    console.log(`下单: ${formatTime(body.createdOn)} | 支付: ${formatTime(body.paidOn)}`)
    console.log(`服务商: ${body.supplierCompanyName ?? '-'}`)
    console.log(`关联实例: ${body.instanceIds?.instanceId?.join(', ') || '-'}`)
  }
  // #endregion

  // #region API 商品用量与余量
  async showApiUsage(options: {page: number; productCode?: string; type: keyof typeof METERING_TYPES}): Promise<void> {
    const {page, productCode, type} = options
    const request = new this.sdk.DescribeApiMeteringRequest({pageNum: page, productCode, type: METERING_TYPES[type]})
    const body = await this.call<DescribeApiMeteringResponseBody>('查询 API 用量', () =>
      this.client.describeApiMeteringWithOptions(request, createRuntime()),
    )
    // 实测: 无权限时 HTTP 200, body.code 为 3002, message 是很长的鉴权诊断 JSON
    const isDenied = String(body.message).includes('NoPermissionType')
    if (isDenied) {
      throw new MarketError(`查询 API 用量失败: 当前 AccessKey 缺少 RAM 权限 acm:DescribeApiMetering\nRequestId: ${body.requestId ?? '-'}`)
    }

    const isFailed = (body.success === false) || (Boolean(body.code) && (body.code !== '200'))
    if (isFailed) throw new MarketError(`查询 API 用量失败: ${body.message ?? '未知错误'} (${body.code ?? '-'})`)

    const usages = body.result ?? []
    if (usages.length === 0) {
      console.log('没有 API 用量记录')
      return
    }

    const table = new Table({head: ['商品码', '商品', '总量', '已用', '余量', '单位']})
    for (const usage of usages) {
      table.push([
        usage.productCode ?? '-',
        truncate(usage.productName ?? '-', 30),
        String(usage.totalCapacity ?? '-'),
        String(usage.totalUsage ?? '-'),
        String(usage.totalQuota ?? '-'),
        usage.unit ?? '-',
      ])
    }

    console.log(table.toString())
    console.log(`第 ${page} 页, 本页 ${usages.length} 条, 共 ${body.count ?? usages.length} 条`)
  }
  // #endregion
}
