import {Args, Flags} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

// 接口限制查询时间跨度最多 30 天
const MAX_MONITOR_HOURS = 720

export default class BailianKbMonitor extends BailianCommand {
  static aliases = ['bl:mon']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '查看百炼知识库的存储用量与检索请求监控'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx --hours 168',
  ]
  static flags = {
    hours: Flags.integer({default: 24, description: '查询最近多少小时 (最多 720)', max: MAX_MONITOR_HOURS, min: 1}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbMonitor)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const {id: indexId} = await this.resolveIndex(manager, workspaceId, args.indexId, '搜索并选择知识库')
    await manager.showIndexMonitor(workspaceId, indexId, flags.hours)
  }
}
