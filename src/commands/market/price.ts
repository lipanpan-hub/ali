import {Args, Flags} from '@oclif/core'

import {MarketCommand} from '../../lib/market/command.js'
import {MarketError} from '../../lib/market/errors.js'
import {ProductManager} from '../../lib/market/product.js'

export default class MarketPrice extends MarketCommand {
  static args = {
    code: Args.string({description: '商品码', required: true}),
  }
  static description = '查询云市场商品的购买或续费价格 (只询价, 不下单)'
  static examples = [
    '<%= config.bin %> <%= command.id %> cmgj000001 --package-version yuncode000001 --duration 1 --cycle Year',
    '<%= config.bin %> <%= command.id %> cmgj000001 --package-version yuncode000001 --instance-id 123456',
  ]
  static flags = {
    component: Flags.string({description: '其他规格模块 key=value, 可重复指定', multiple: true, multipleNonGreedy: true}),
    cycle: Flags.string({default: 'Month', description: '周期单位', options: ['Day', 'Month', 'Year']}),
    duration: Flags.integer({char: 'd', default: 1, description: '周期数', min: 1}),
    'instance-id': Flags.string({char: 'i', description: '实例 ID, 指定后查询续费价格'}),
    'package-version': Flags.string({description: '版本码 package_version (用 market info 查看)', required: true}),
    quantity: Flags.integer({char: 'q', default: 1, description: '购买数量', min: 1}),
    sku: Flags.string({default: 'prepay', description: '商品规格码 (用 market info 查看)'}),
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(MarketPrice)
    // package_version 是接口规定的模块 key, 用引号避免被当作变量命名
    const components: Record<string, string> = {'package_version': flags['package-version']}
    for (const pair of flags.component ?? []) {
      // 只按第一个等号拆分, 值里允许再出现等号
      const separatorIndex = pair.indexOf('=')
      if (separatorIndex <= 0) throw new MarketError(`--component 格式应为 key=value: ${pair}`)
      components[pair.slice(0, separatorIndex)] = pair.slice(separatorIndex + 1)
    }

    await new ProductManager().showPrice({
      components,
      cycle: flags.cycle,
      duration: flags.duration,
      instanceId: flags['instance-id'],
      productCode: args.code,
      quantity: flags.quantity,
      skuCode: flags.sku,
    })
  }
}
