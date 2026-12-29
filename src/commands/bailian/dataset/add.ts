import {Args, Flags} from '@oclif/core'

import {BailianCommand} from '../../../lib/bailian/command.js'
import {DatasetNameStore} from '../../../lib/bailian/dataset-store.js'
import {DatasetManager} from '../../../lib/bailian/dataset.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'
import {ToolConfigManager} from '../../../lib/config/index.js'

export default class BailianDatasetAdd extends BailianCommand {
  static aliases = ['bld:add']
  static args = {
    name: Args.string({description: '数据集名称', required: false}),
  }
  static description = '新建百炼文件类数据集 (使用平台存储)'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> 产品资料库 --desc 产品文档',
  ]
  static flags = {
    desc: Flags.string({description: '数据集描述 (必填)'}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianDatasetAdd)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const name = await this.resolveRequiredText(args.name, '数据集名称', '位置参数')
    const description = await this.resolveRequiredText(flags.desc, '数据集描述', '--desc')

    const connectorId = await new DatasetManager().addDataset(workspaceId, {description, name})
    // 接口无法列出全部数据集, 记下名称供其他命令选择
    new DatasetNameStore(ToolConfigManager.resolve(), workspaceId).add(name)
    this.log(`数据集已创建: ${name} -> ${connectorId}`)
  }
}
