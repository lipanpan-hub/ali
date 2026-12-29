import {Args, Flags} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand, yesFlag} from '../../../lib/bailian/command.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianFileDel extends BailianCommand {
  static aliases = ['blf:rm']
  static args = {
    fileId: Args.string({description: '数据文件 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '从百炼数据中心删除文件 (已导入知识库的索引不会自动清除)'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> file_xxx',
    '<%= config.bin %> <%= command.id %> file_xxx --yes',
    '<%= config.bin %> <%= command.id %> -c cate_xxx',
  ]
  static flags = {
    'category-id': Flags.string({char: 'c', description: '交互式选择文件时查询的类目 ID (未指定时交互式选择类目)'}),
    'workspace-id': workspaceIdFlag,
    yes: yesFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianFileDel)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const file = await this.resolveFile(manager, workspaceId, {
      action: '删除',
      categoryId: flags['category-id'],
      fileId: args.fileId,
    })

    const displayName = file.name ? `${file.name} (${file.id})` : file.id
    const isConfirmed = await this.confirmDanger(`确认要从数据中心删除文件 ${displayName} 吗? 此操作不可恢复。`, flags.yes)
    if (!isConfirmed) return

    await manager.deleteFile(workspaceId, file.id)
  }
}
