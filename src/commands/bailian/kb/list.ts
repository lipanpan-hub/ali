import {Flags} from '@oclif/core'

import {BaseCommand} from '../../../lib/base-command.js'
import {BailianManager} from '../../../lib/bailian/bailian.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianKbList extends BaseCommand {
  static aliases = ['bailian:kb:ls']
  static description = '列出百炼知识库'
  static examples = ['<%= config.bin %> <%= command.id %>', '<%= config.bin %> <%= command.id %> -n 企业帮助文档库']
  static flags = {
    name: Flags.string({char: 'n', description: '按知识库名称筛选'}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {flags} = await this.parse(BailianKbList)
    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    if (!workspaceId) return

    await new BailianManager().listIndices(workspaceId, {indexName: flags.name})
  }
}