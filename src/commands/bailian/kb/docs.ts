import {Args, Flags} from '@oclif/core'

import {BaseCommand} from '../../../lib/base-command.js'
import {BailianManager} from '../../../lib/bailian/bailian.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianKbDocs extends BaseCommand {
  static aliases = ['bailian:kb:ld']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '列出百炼知识库中的文档'
  static examples = ['<%= config.bin %> <%= command.id %>', '<%= config.bin %> <%= command.id %> jkurxhxxxx --status FINISH']
  static flags = {
    name: Flags.string({char: 'n', description: '按文档名称筛选 (支持模糊匹配, 不含扩展名)'}),
    status: Flags.string({
      char: 's',
      description: '按文档状态筛选',
      options: ['DOC_PARSING', 'RUNNING', 'FINISH', 'INSERT_ERROR', 'PARSE_FAILED', 'DELETED'],
    }),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbDocs)
    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    if (!workspaceId) return

    const manager = new BailianManager()
    let indexId = args.indexId?.trim()
    if (!indexId) {
      const selected = await manager.selectIndex(workspaceId, '搜索并选择知识库')
      if (!selected?.id) return
      indexId = selected.id
    }

    if (!indexId) return

    await manager.listIndexDocuments(workspaceId, indexId, {
      documentName: flags.name,
      documentStatus: flags.status,
    })
  }
}