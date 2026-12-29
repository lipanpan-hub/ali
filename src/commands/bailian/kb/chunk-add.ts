import * as inquirer from '@inquirer/prompts'
import {Args, Flags} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {ChunkManager} from '../../../lib/bailian/chunk.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {isInteractive} from '../../../lib/bailian/interactive.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianKbChunkAdd extends BailianCommand {
  static aliases = ['bl:ac']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '向百炼知识库的文档添加文本切片 (仅支持文档搜索类知识库)'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx -d file_xxx --content "至少 10 个字符的切片内容" --title 标题',
  ]
  static flags = {
    content: Flags.string({description: '切片内容 (10~6000 个字符)'}),
    'doc-id': Flags.string({char: 'd', description: '切片归属的文档 (文件 ID)'}),
    title: Flags.string({description: '切片标题'}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbChunkAdd)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const {id: indexId} = await this.resolveIndex(manager, workspaceId, args.indexId, '搜索并选择知识库')
    const docId = await this.resolveDocument(manager, workspaceId, indexId, flags['doc-id'])
    const content = await this.resolveRequiredText(flags.content, '切片内容 (10~6000 个字符)', '--content')
    const title = await this.resolveTitle(flags.title)

    await new ChunkManager().addChunk(workspaceId, indexId, {content, docId, title})
    this.log(`切片已添加到文档 ${docId}`)
  }

  private async resolveTitle(titleFlag?: string): Promise<string | undefined> {
    if (titleFlag !== undefined) return titleFlag
    if (!isInteractive()) return undefined
    const title = (await inquirer.input({message: '请输入切片标题 (可留空):'})).trim()
    return title || undefined
  }
}
