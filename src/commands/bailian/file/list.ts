import {Flags} from '@oclif/core'

import {BaseCommand} from '../../../lib/base-command.js'
import {BailianManager} from '../../../lib/bailian/bailian.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianFileList extends BaseCommand {
  static aliases = ['bailian:file:ls']
  static description = '列出百炼数据中心指定类目下的文件'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> -c cate_xxx -n 产品介绍',
  ]
  static flags = {
    'category-id': Flags.string({char: 'c', default: 'default', description: '数据中心类目 ID (默认 default)'}),
    name: Flags.string({char: 'n', description: '按文件名筛选 (不含扩展名, 精确匹配)'}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {flags} = await this.parse(BailianFileList)
    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    if (!workspaceId) return

    await new BailianManager().listFiles(workspaceId, {
      categoryId: flags['category-id'],
      fileName: flags.name,
    })
  }
}