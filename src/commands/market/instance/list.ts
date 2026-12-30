import {Flags} from '@oclif/core'

import {MarketCommand} from '../../../lib/market/command.js'
import {InstanceManager} from '../../../lib/market/instance.js'
import {PRODUCT_TYPES} from '../../../lib/market/product.js'

export default class MarketInstanceList extends MarketCommand {
  static aliases = ['market:instance:ls']
  static description = '列出已购买的云市场实例及到期时间'
  static examples = ['<%= config.bin %> <%= command.id %>', '<%= config.bin %> <%= command.id %> --type MIRROR']
  static flags = {
    page: Flags.integer({char: 'p', default: 1, description: '页码', min: 1}),
    size: Flags.integer({char: 's', default: 20, description: '每页条数', min: 1}),
    type: Flags.string({char: 't', description: '商品类型', options: PRODUCT_TYPES}),
  }

  public async run(): Promise<void> {
    const {flags} = await this.parse(MarketInstanceList)
    await new InstanceManager().listInstances({page: flags.page, size: flags.size, type: flags.type})
  }
}
