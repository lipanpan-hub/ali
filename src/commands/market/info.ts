import {Args} from '@oclif/core'

import {MarketCommand} from '../../lib/market/command.js'
import {ProductManager} from '../../lib/market/product.js'

export default class MarketInfo extends MarketCommand {
  static args = {
    code: Args.string({description: '商品码', required: true}),
  }
  static description = '查看云市场商品详情与可选规格'
  static examples = ['<%= config.bin %> <%= command.id %> cmapi010401']

  public async run(): Promise<void> {
    const {args} = await this.parse(MarketInfo)
    await new ProductManager().showProduct(args.code)
  }
}
