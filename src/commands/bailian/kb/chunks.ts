import {Args, Flags} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {ChunkManager} from '../../../lib/bailian/chunk.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianKbChunks extends BailianCommand {
  static aliases = ['bl:lc']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '列出百炼知识库中的文本切片'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx -d file_xxx',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx -p 2 --page-size 50',
  ]
  static flags = {
    'doc-id': Flags.string({char: 'd', description: '只看该文档 (文件 ID) 的切片'}),
    page: Flags.integer({char: 'p', default: 1, description: '页码', min: 1}),
    'page-size': Flags.integer({default: 20, description: '每页切片数 (1~100)', max: 100, min: 1}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbChunks)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const {id: indexId} = await this.resolveIndex(new BailianManager(), workspaceId, args.indexId, '搜索并选择知识库')
    await new ChunkManager().showChunks(workspaceId, indexId, {
      docId: flags['doc-id'],
      pageNumber: flags.page,
      pageSize: flags['page-size'],
    })
  }
}
