import * as inquirer from '@inquirer/prompts'
import {Flags} from '@oclif/core'
import Fuse from 'fuse.js'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {DatasetNameStore} from '../../../lib/bailian/dataset-store.js'
import {BailianError} from '../../../lib/bailian/errors.js'
import {MANUAL_CHOICE} from '../../../lib/bailian/interactive.js'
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

  private async resolveDatasetName(savedNames: string[], datasetFlag?: string): Promise<string> {
    const fromFlag = datasetFlag?.trim()
    if (fromFlag) return fromFlag
    if (!process.stdin.isTTY) throw new BailianError('非交互环境下请通过 --dataset 指定数据集名称')

    if (savedNames.length === 0) {
      const input = await inquirer.input({
        message: '请输入数据集名称:',
        validate: (value) => value.trim().length > 0 || '数据集名称不能为空',
      })
      return input.trim()
    }

    const fuse = new Fuse(savedNames, {threshold: 0.4})
    const selected = await inquirer.search<string>({
      message: '请选择或输入数据集名称:',
      source(term) {
        const keyword = term?.trim() ?? ''
        const matchedNames = keyword ? fuse.search(keyword).map((result) => result.item) : savedNames
        const choices = matchedNames.map((name) => ({name, value: name}))
        if (keyword && !savedNames.includes(keyword)) choices.unshift({name: `使用新名称: ${keyword}`, value: keyword})
        choices.push({name: '手动输入新数据集名称...', value: MANUAL_CHOICE})
        return choices
      },
    })
    if (selected !== MANUAL_CHOICE) return selected

    const input = await inquirer.input({
      message: '请输入数据集名称:',
      validate: (value) => value.trim().length > 0 || '数据集名称不能为空',
    })
    return input.trim()
  }
}
