import {Flags} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianFileList extends BailianCommand {
  static aliases = ['blf:ls']
  static description = '列出百炼数据中心指定类目下的文件'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> -c cate_xxx -n 产品介绍',
  ]
  static flags = {
    'category-id': Flags.string({char: 'c', description: '数据中心类目 ID (默认查询默认类目)'}),
    name: Flags.string({char: 'n', description: '按文件名筛选 (不含扩展名, 精确匹配)'}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {flags} = await this.parse(BailianFileList)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    await new BailianManager().listFiles(workspaceId, {
      categoryId: flags['category-id'],
      fileName: flags.name,
    })
  }
}
