import {Args, Flags} from '@oclif/core'

import {MarketCommand} from '../../lib/market/command.js'
import {PRODUCT_TYPES, ProductManager, type SearchOptions, SORT_VALUES} from '../../lib/market/product.js'

export default class MarketSearch extends MarketCommand {
  static args = {
    keyword: Args.string({description: '搜索关键词', required: false}),
  }
  static description = '搜索云市场商品'
  static examples = [
    '<%= config.bin %> <%= command.id %> ocr',
    '<%= config.bin %> <%= command.id %> ocr --type API_SERVICE --sort sales',
  ]
  static flags = {
    category: Flags.string({char: 'c', description: '类目 ID (如 API 市场 56956004)'}),
    page: Flags.integer({char: 'p', default: 1, description: '页码', min: 1}),
    size: Flags.integer({char: 's', default: 10, description: '每页条数', min: 1}),
    sort: Flags.string({description: '排序: 成交量/上架时间/价格/评分 (均为降序)', options: Object.keys(SORT_VALUES)}),
    type: Flags.string({char: 't', description: '商品类型', options: PRODUCT_TYPES}),
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(MarketSearch)
    await new ProductManager().search({
      categoryId: flags.category,
      keyword: args.keyword,
      page: flags.page,
      size: flags.size,
      sort: flags.sort as SearchOptions['sort'],
      type: flags.type,
    })
  }
}
