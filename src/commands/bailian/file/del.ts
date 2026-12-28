import * as inquirer from '@inquirer/prompts'
import {Args, Flags} from '@oclif/core'

import {BaseCommand} from '../../../lib/base-command.js'
import {BailianManager} from '../../../lib/bailian/bailian.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianFileDel extends BaseCommand {
  static aliases = ['bailian:file:rm']
  static args = {
    fileId: Args.string({description: '数据文件 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '从百炼数据中心删除文件 (已导入知识库的索引不会自动清除)'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> file_xxx',
    '<%= config.bin %> <%= command.id %> -c cate_xxx',
  ]
  static flags = {
    'category-id': Flags.string({char: 'c', default: 'default', description: '交互式选择文件时查询的类目 ID'}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianFileDel)
    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    if (!workspaceId) return

    const manager = new BailianManager()
    let fileId = args.fileId?.trim()
    let fileName: string | undefined
    if (!fileId) {
      const selected = await manager.selectFile(workspaceId, flags['category-id'], '搜索并选择要删除的文件')
      if (!selected?.fileId) return
      fileId = selected.fileId
      fileName = selected.fileName
    }

    if (!fileId) return

    const yes = await inquirer.confirm({
      default: false,
      message: `确认要从数据中心删除文件 ${fileName ? `${fileName} (${fileId})` : fileId} 吗? 此操作不可恢复。`,
    })
    if (!yes) {
      this.log('取消删除操作')
      return
    }

    await manager.deleteFile(workspaceId, fileId)
  }
}