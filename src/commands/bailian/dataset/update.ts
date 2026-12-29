import * as inquirer from '@inquirer/prompts'
import {Args, Flags} from '@oclif/core'

import {BailianCommand} from '../../../lib/bailian/command.js'
import {DatasetNameStore} from '../../../lib/bailian/dataset-store.js'
import {type BailianDataset, DatasetManager} from '../../../lib/bailian/dataset.js'
import {BailianError} from '../../../lib/bailian/errors.js'
import {isInteractive} from '../../../lib/bailian/interactive.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'
import {ToolConfigManager} from '../../../lib/config/index.js'

interface DatasetChanges {
  description?: string
  name?: string
}

export default class BailianDatasetUpdate extends BailianCommand {
  static aliases = ['bld:up']
  static args = {
    name: Args.string({description: '数据集当前名称 (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '修改百炼数据集的名称或描述'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> 产品资料库 -n 产品文档库 --desc 新的描述',
  ]
  static flags = {
    desc: Flags.string({description: '新的描述'}),
    name: Flags.string({char: 'n', description: '新的名称'}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianDatasetUpdate)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const store = new DatasetNameStore(ToolConfigManager.resolve(), workspaceId)
    const datasetName = await this.resolveDatasetName(store.list(), args.name)
    const manager = new DatasetManager()
    const dataset = await manager.getDataset(workspaceId, datasetName)
    const changes = await this.resolveChanges(dataset, {description: flags.desc, name: flags.name})

    await manager.updateDataset(workspaceId, dataset, changes)
    if (changes.name) store.remove(datasetName)
    store.add(changes.name ?? datasetName)
    this.log(`数据集已修改: ${changes.name ?? datasetName}`)
  }

  private async resolveChanges(dataset: BailianDataset, fromFlags: DatasetChanges): Promise<DatasetChanges> {
    if (fromFlags.name || fromFlags.description) return fromFlags
    if (!isInteractive()) throw new BailianError('非交互环境下请通过 --name 或 --desc 指定要修改的内容')

    const name = (await inquirer.input({message: `新的名称 (当前: ${dataset.connectorName}, 留空保持不变):`})).trim()
    const description = (await inquirer.input({message: `新的描述 (当前: ${dataset.description}, 留空保持不变):`})).trim()
    if (!name && !description) throw new BailianError('没有需要修改的内容')
    return {description: description || undefined, name: name || undefined}
  }
}
