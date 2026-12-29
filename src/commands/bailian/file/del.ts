import {Args, Flags} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand, yesFlag} from '../../../lib/bailian/command.js'
import {BailianError} from '../../../lib/bailian/errors.js'
import {isInteractive} from '../../../lib/bailian/interactive.js'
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
    const file = await this.resolveFile(manager, workspaceId, args.fileId, flags['category-id'])

    const displayName = file.name ? `${file.name} (${file.id})` : file.id
    const isConfirmed = await this.confirmDanger(`确认要从数据中心删除文件 ${displayName} 吗? 此操作不可恢复。`, flags.yes)
    if (!isConfirmed) return

    await manager.deleteFile(workspaceId, file.id)
  }

  private async resolveFile(
    manager: BailianManager,
    workspaceId: string,
    fileIdArg: string | undefined,
    categoryIdArg: string | undefined,
  ): Promise<{id: string; name?: string}> {
    const fileId = fileIdArg?.trim()
    if (fileId) return {id: fileId}
    if (!isInteractive()) throw new BailianError('非交互环境下请通过参数指定文件 ID')

    const categoryId = await this.resolveCategory(manager, workspaceId, categoryIdArg, '请选择要删除文件所在的数据中心类目:')
    const selected = await manager.selectFile(workspaceId, categoryId, '搜索并选择要删除的文件')
    if (!selected.fileId) throw new BailianError('所选文件缺少 ID')
    return {id: selected.fileId, name: selected.fileName}
  }
}
