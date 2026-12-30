import {Args, Flags} from '@oclif/core'

import {MarketCommand} from '../../../lib/market/command.js'
import {InstanceManager} from '../../../lib/market/instance.js'

export default class MarketInstanceInfo extends MarketCommand {
  static args = {
    instanceId: Args.string({description: '实例 ID', required: true}),
  }
  static description = '查看云市场实例详情 (账号密码默认脱敏)'
  static examples = [
    '<%= config.bin %> <%= command.id %> 123456',
    '<%= config.bin %> <%= command.id %> 123456 --show-secret',
  ]
  static flags = {
    'show-secret': Flags.boolean({default: false, description: '显示密码等敏感字段原文'}),
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(MarketInstanceInfo)
    await new InstanceManager().showInstance(args.instanceId, flags['show-secret'])
  }
}
