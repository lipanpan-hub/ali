import * as inquirer from '@inquirer/prompts'
import {Args} from '@oclif/core'

import {BaseCommand} from '../../../lib/base-command.js'
import {BailianManager} from '../../../lib/bailian/bailian.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianKbDel extends BaseCommand {
  static aliases = ['bailian:kb:rm']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '删除百炼知识库 (此操作不可恢复, 数据中心源文件不会被删除)'
  static examples = ['<%= config.bin %> <%= command.id %>', '<%= config.bin %> <%= command.id %> jkurxhxxxx']
  static flags = {
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbDel)
    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    if (!workspaceId) return

    const manager = new BailianManager()
    let indexId = args.indexId?.trim()
    let indexName: string | undefined
    if (!indexId) {
      const selected = await manager.selectIndex(workspaceId, '搜索并选择要删除的知识库')
      if (!selected?.id) return
      indexId = selected.id
      indexName = selected.name
    }

    if (!indexId) return

    const yes = await inquirer.confirm({
      default: false,
      message: `确认要删除知识库 ${indexName ? `${indexName} (${indexId})` : indexId} 吗? 此操作不可恢复, 数据中心源文件不会被删除。`,
    })
    if (!yes) {
      this.log('取消删除操作')
      return
    }

    await manager.deleteIndex(workspaceId, indexId)
  }
}