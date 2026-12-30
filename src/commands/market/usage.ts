import {Args, Flags} from '@oclif/core'

import {MarketCommand} from '../../lib/market/command.js'
import {InstanceManager, METERING_TYPES} from '../../lib/market/instance.js'

export default class MarketUsage extends MarketCommand {
  static args = {
    code: Args.string({description: '商品码 (不提供则查询全部)', required: false}),
  }
  static description = '查询已购 API 商品的总量、已用与余量'
  static examples = ['<%= config.bin %> <%= command.id %>', '<%= config.bin %> <%= command.id %> cmapi010401 --type resource']
  static flags = {
    page: Flags.integer({char: 'p', default: 1, description: '页码', min: 1}),
    type: Flags.string({char: 't', default: 'package', description: '套餐包或资源包', options: Object.keys(METERING_TYPES)}),
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(MarketUsage)
    await new InstanceManager().showApiUsage({
      page: flags.page,
      productCode: args.code,
      type: flags.type as keyof typeof METERING_TYPES,
    })
  }
}
