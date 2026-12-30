import {Args} from '@oclif/core'

import {MarketCommand} from '../../lib/market/command.js'
import {InstanceManager} from '../../lib/market/instance.js'

export default class MarketOrder extends MarketCommand {
  static args = {
    orderId: Args.string({description: '订单 ID', required: true}),
  }
  static description = '查看云市场订单详情'
  static examples = ['<%= config.bin %> <%= command.id %> 204211111111111']

  public async run(): Promise<void> {
    const {args} = await this.parse(MarketOrder)
    await new InstanceManager().showOrder(args.orderId)
  }
}
