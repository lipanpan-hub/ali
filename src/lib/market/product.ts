import type {DescribePriceResponseBody, DescribeProductResponseBody, DescribeProductsResponseBody} from '@alicloud/market20151101'

import Table from 'cli-table3'

import {createRuntime} from '../client/runtime.js'
import {MarketApi} from './api.js'
import {MarketError} from './errors.js'
import {formatPriceInfo, stripHtml, truncate} from './format.js'

// 命令行排序名到接口取值的映射
export const SORT_VALUES = {
  newest: 'created_on-desc',
  price: 'price-desc',
  sales: 'user_count-desc',
  score: 'score-desc',
}

export const PRODUCT_TYPES = ['APP', 'SERVICE', 'MIRROR', 'DOWNLOAD', 'API_SERVICE']

export interface SearchOptions {
  categoryId?: string
  keyword?: string
  page: number
  size: number
  sort?: keyof typeof SORT_VALUES
  type?: string
}

export interface PriceOptions {
  components: Record<string, string>
  cycle: string
  duration: number
  instanceId?: string
  productCode: string
  quantity: number
  skuCode: string
}

export class ProductManager extends MarketApi {
  // #region 搜索商品
  async search(options: SearchOptions): Promise<void> {
    const {categoryId, keyword, page, size, sort, type} = options
    const {DescribeProductsRequest, DescribeProductsRequestFilter} = this.sdk
    const filterEntries = [
      ['categoryId', categoryId],
      ['productType', type],
      ['sort', sort && SORT_VALUES[sort]],
    ]
    const filter = filterEntries
      .filter(([, value]) => Boolean(value))
      .map(([key, value]) => new DescribeProductsRequestFilter({key, value}))
    const request = new DescribeProductsRequest({filter, pageNumber: page, pageSize: size, searchTerm: keyword})
    const body = await this.call<DescribeProductsResponseBody>('搜索云市场商品', () =>
      this.client.describeProductsWithOptions(request, createRuntime()),
    )

    const products = body.productItems?.productItem ?? []
    if (products.length === 0) {
      console.log('没有匹配的商品')
      return
    }

    const table = new Table({head: ['商品码', '名称', '服务商', '价格', '评分']})
    for (const product of products) {
      table.push([
        product.code ?? '-',
        truncate(stripHtml(product.name ?? '-'), 30),
        truncate(product.supplierName ?? '-', 16),
        formatPriceInfo(product.priceInfo),
        product.score ?? '-',
      ])
    }

    console.log(table.toString())
    console.log(`第 ${page} 页, 本页 ${products.length} 条, 共 ${body.totalCount ?? 0} 条`)
  }
  // #endregion

  // #region 商品详情与可选规格
  async showProduct(productCode: string): Promise<void> {
    const request = new this.sdk.DescribeProductRequest({code: productCode})
    const body = await this.call<DescribeProductResponseBody>('查询商品详情', () =>
      this.client.describeProductWithOptions(request, createRuntime()),
    )
    // 失败时 HTTP 仍是 200, body 只有 code(此时是错误码, 如 Unauthorized) 和 requestId
    if (!body.name) {
      throw new MarketError(`查询商品详情失败: ${body.code ?? '商品不存在'}\nRequestId: ${body.requestId ?? '-'}`)
    }

    console.log(`商品: ${body.name} (${body.code})`)
    console.log(`类型: ${body.type ?? '-'} | 服务商: ${body.shopInfo?.name ?? '-'} | 评分: ${body.score ?? '-'} | 使用数: ${body.useCount ?? '-'}`)
    if (body.shortDescription) console.log(`简介: ${body.shortDescription}`)

    const table = new Table({head: ['规格(--sku)', '计费方式', '模块属性', '可选值']})
    for (const sku of body.productSkus?.productSku ?? []) {
      const properties = (sku.modules?.module ?? []).flatMap((module) => module.properties?.property ?? [])
      for (const property of properties) {
        const choices = (property.propertyValues?.propertyValue ?? [])
          .map((choice) => `${choice.value ?? `${choice.min}~${choice.max}`}  ${choice.displayName ?? ''}`)
          .join('\n')
        table.push([sku.code ?? '-', sku.chargeType ?? '-', property.key ?? '-', choices])
      }
    }

    if (table.length > 0) console.log(table.toString())
  }
  // #endregion

  // #region 询价
  async showPrice(options: PriceOptions): Promise<void> {
    const {components, cycle, duration, instanceId, productCode, quantity, skuCode} = options
    const orderType = instanceId ? 'INSTANCE_RENEW' : 'INSTANCE_BUY'
    const commodity = JSON.stringify({components, duration, instanceId, pricingCycle: cycle, productCode, quantity, skuCode})
    const request = new this.sdk.DescribePriceRequest({commodity, orderType})
    const body = await this.call<DescribePriceResponseBody>('查询价格', () =>
      this.client.describePriceWithOptions(request, createRuntime()),
    )
    if (body.tradePrice === undefined) {
      const reason = body.expressionMessage ?? '接口未返回价格, 请检查商品码、规格与版本是否正确'
      throw new MarketError(`查询价格失败: ${reason}`)
    }

    const currency = body.currency ?? 'CNY'
    console.log(`${instanceId ? '续费' : '购买'} ${productCode} | ${duration} ${cycle} × ${quantity}`)
    console.log(`原价: ${body.originalPrice ?? '-'} ${currency}`)
    console.log(`优惠: ${body.discountPrice ?? 0} ${currency}`)
    console.log(`实付: ${body.tradePrice} ${currency}`)
    if (body.expressionMessage) console.log(`购买限制: ${body.expressionMessage}`)
  }
  // #endregion
}
