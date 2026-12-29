import {Flags} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {DatasetNameStore} from '../../../lib/bailian/dataset-store.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'
import {ToolConfigManager} from '../../../lib/config/index.js'

export default class BailianCategoryList extends BailianCommand {
  static aliases = ['blc:ls']
  static description = '列出百炼指定数据集下的类目及类目 ID (查询过的数据集名称会保存到配置)'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> -d 产品资料库',
    '<%= config.bin %> <%= command.id %> -d 产品资料库 -n 产品介绍',
  ]
  static flags = {
    dataset: Flags.string({char: 'd', description: '数据集名称 (精确匹配, 不提供则从查询过的名称中选择)'}),
    name: Flags.string({char: 'n', description: '按类目名称筛选 (精确匹配)'}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {flags} = await this.parse(BailianCategoryList)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const store = new DatasetNameStore(ToolConfigManager.resolve(), workspaceId)
    const datasetName = await this.resolveDatasetName(store.list(), flags.dataset)
    await new BailianManager().listCategories(workspaceId, {categoryName: flags.name, datasetName})
    // 查询成功才保存, 避免记下拼错的名称
    store.add(datasetName)
  }
}
