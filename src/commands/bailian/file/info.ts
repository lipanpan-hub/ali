import {Args, Flags} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianFileInfo extends BailianCommand {
  static aliases = ['blf:info']
  static args = {
    fileId: Args.string({description: '数据文件 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '查看百炼数据中心文件的详情与解析状态'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> file_xxx',
  ]
  static flags = {
    'category-id': Flags.string({char: 'c', description: '交互式选择文件时查询的类目 ID (未指定时交互式选择类目)'}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianFileInfo)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const file = await this.resolveFile(manager, workspaceId, {
      action: '查看',
      categoryId: flags['category-id'],
      fileId: args.fileId,
    })
    await manager.showFile(workspaceId, file.id)
  }
}
