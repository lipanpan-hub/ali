import * as inquirer from '@inquirer/prompts'
import {Args, Flags} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {DatasetNameStore} from '../../../lib/bailian/dataset-store.js'
import {isInteractive} from '../../../lib/bailian/interactive.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'
import {ToolConfigManager} from '../../../lib/config/index.js'

export default class BailianCategoryAdd extends BailianCommand {
  static aliases = ['blc:add']
  static args = {
    name: Args.string({description: '类目名称 (1~20 个字符)', required: false}),
  }
  static description = '新建百炼数据中心类目'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> 产品介绍',
    '<%= config.bin %> <%= command.id %> 产品介绍 -d 产品资料库 -p cate_xxx',
  ]
  static flags = {
    dataset: Flags.string({char: 'd', description: '所属数据集名称 (未指定时交互式选择, 非交互创建在默认数据集)'}),
    'parent-id': Flags.string({char: 'p', description: '父类目 ID (父类目属于某数据集时请同时指定 -d)'}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianCategoryAdd)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const categoryName = await this.resolveRequiredText(args.name, '类目名称', '位置参数')
    const store = new DatasetNameStore(ToolConfigManager.resolve(), workspaceId)
    const datasetName = await this.resolveTargetDataset(store.list(), flags.dataset)

    const manager = new BailianManager()
    const connectorId = datasetName ? await manager.getConnectorId(workspaceId, datasetName) : undefined
    const categoryId = await manager.addCategory(workspaceId, {
      categoryName,
      connectorId,
      parentCategoryId: flags['parent-id'],
    })
    if (datasetName) store.add(datasetName)
    this.log(`类目已创建: ${categoryName} -> ${categoryId}`)
  }

  // 返回 undefined 表示创建在默认数据集
  private async resolveTargetDataset(savedNames: string[], datasetFlag?: string): Promise<string | undefined> {
    const fromFlag = datasetFlag?.trim()
    if (fromFlag) return fromFlag
    if (!isInteractive() || savedNames.length === 0) return undefined

    const selected = await inquirer.select({
      choices: [{name: '默认数据集', value: ''}, ...savedNames.map((name) => ({name, value: name}))],
      message: '请选择类目所属的数据集:',
    })
    return selected || undefined
  }
}
