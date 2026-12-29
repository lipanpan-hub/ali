import {Args} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand, yesFlag} from '../../../lib/bailian/command.js'
import {BailianError} from '../../../lib/bailian/errors.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianCategoryDel extends BailianCommand {
  static aliases = ['blc:rm']
  static args = {
    categoryId: Args.string({description: '类目 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '删除百炼数据中心类目 (默认类目、含文件或子类目的类目无法删除)'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> cate_xxx --yes',
  ]
  static flags = {
    'workspace-id': workspaceIdFlag,
    yes: yesFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianCategoryDel)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const categoryId = await this.resolveCategory(manager, workspaceId, args.categoryId, '请选择要删除的类目:')
    if (!categoryId) throw new BailianError('非交互环境下请通过参数指定类目 ID')

    const isConfirmed = await this.confirmDanger(`确认要删除类目 ${categoryId} 吗? 此操作不可恢复。`, flags.yes)
    if (!isConfirmed) return

    await manager.deleteCategory(workspaceId, categoryId)
    this.log(`类目已删除: ${categoryId}`)
  }
}
