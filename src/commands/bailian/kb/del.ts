import {Args} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand, yesFlag} from '../../../lib/bailian/command.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianKbDel extends BailianCommand {
  static aliases = ['bl:rm']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '删除百炼知识库 (此操作不可恢复, 数据中心源文件不会被删除)'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx --yes',
  ]
  static flags = {
    'workspace-id': workspaceIdFlag,
    yes: yesFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbDel)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const index = await this.resolveIndex(manager, workspaceId, args.indexId, '搜索并选择要删除的知识库')

    const displayName = index.name ? `${index.name} (${index.id})` : index.id
    const isConfirmed = await this.confirmDanger(
      `确认要删除知识库 ${displayName} 吗? 此操作不可恢复, 数据中心源文件不会被删除。`,
      flags.yes,
    )
    if (!isConfirmed) return

    await manager.deleteIndex(workspaceId, index.id)
  }
}
