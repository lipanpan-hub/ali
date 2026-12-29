import {Args} from '@oclif/core'

import {BailianCommand, yesFlag} from '../../../lib/bailian/command.js'
import {DatasetNameStore} from '../../../lib/bailian/dataset-store.js'
import {DatasetManager} from '../../../lib/bailian/dataset.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'
import {ToolConfigManager} from '../../../lib/config/index.js'

export default class BailianDatasetDel extends BailianCommand {
  static aliases = ['bld:rm']
  static args = {
    name: Args.string({description: '数据集名称 (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '删除百炼数据集 (仍有非默认类目的数据集无法删除)'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> 产品资料库 --yes',
  ]
  static flags = {
    'workspace-id': workspaceIdFlag,
    yes: yesFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianDatasetDel)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const store = new DatasetNameStore(ToolConfigManager.resolve(), workspaceId)
    const datasetName = await this.resolveDatasetName(store.list(), args.name)
    const manager = new DatasetManager()
    const {connectorId} = await manager.getDataset(workspaceId, datasetName)

    const isConfirmed = await this.confirmDanger(
      `确认要删除数据集 ${datasetName} (${connectorId}) 吗? 此操作不可恢复。`,
      flags.yes,
    )
    if (!isConfirmed) return

    await manager.deleteDataset(workspaceId, connectorId)
    store.remove(datasetName)
    this.log(`数据集已删除: ${datasetName}`)
  }
}
