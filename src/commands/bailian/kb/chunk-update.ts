import * as inquirer from '@inquirer/prompts'
import {Args, Flags} from '@oclif/core'
import Fuse from 'fuse.js'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {type BailianChunk, type ChunkChanges, ChunkManager, formatChunkChoice} from '../../../lib/bailian/chunk.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {BailianError} from '../../../lib/bailian/errors.js'
import {isInteractive} from '../../../lib/bailian/interactive.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianKbChunkUpdate extends BailianCommand {
  static aliases = ['bl:uc']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
    chunkId: Args.string({description: '切片 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '修改百炼知识库切片的内容、标题或是否参与检索 (仅支持文档搜索类知识库)'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx llm-xxx_0_0 --content "修改后的切片内容"',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx llm-xxx_0_0 --no-enabled',
  ]
  static flags = {
    content: Flags.string({description: '新的内容 (10~6000 个字符)'}),
    enabled: Flags.boolean({allowNo: true, description: '是否参与检索 (--no-enabled 停用)'}),
    title: Flags.string({description: '新的标题 (接口不支持清除已有标题)'}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbChunkUpdate)

    // 实测接口会返回成功但忽略空标题
    if (flags.title === '') throw new BailianError('接口不支持清除切片标题, --title 不能为空')

    const fromFlags: ChunkChanges = {content: flags.content, isEnabled: flags.enabled, title: flags.title}
    const hasFlagChanges = Object.values(fromFlags).some((value) => value !== undefined)
    if (!hasFlagChanges && !isInteractive()) {
      throw new BailianError('非交互环境下请通过 --content、--title 或 --[no-]enabled 指定要修改的内容')
    }

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const {id: indexId} = await this.resolveIndex(manager, workspaceId, args.indexId, '搜索并选择知识库')
    const chunkManager = new ChunkManager()
    const chunk = args.chunkId
      ? await chunkManager.findChunk(workspaceId, indexId, args.chunkId)
      : await this.selectChunk(manager, chunkManager, workspaceId, indexId)
    const changes = hasFlagChanges ? fromFlags : await this.promptChanges(chunk)

    await chunkManager.updateChunk(workspaceId, indexId, chunk, changes)
    this.log(`切片已修改: ${chunk.chunkId}`)
  }

  private async promptChanges(chunk: BailianChunk): Promise<ChunkChanges> {
    this.log(`当前内容: ${chunk.content}`)
    // 不预填原内容: 单行输入框会丢失原内容里的换行
    const content = (await inquirer.input({message: '新的内容 (留空保持不变):'})).trim()
    const title = (await inquirer.input({message: `新的标题 (当前: ${chunk.title || '无'}, 留空保持不变):`})).trim()
    const isEnabled = await inquirer.confirm({default: chunk.isEnabled, message: '是否参与检索?'})

    const hasChange = Boolean(content) || Boolean(title) || (isEnabled !== chunk.isEnabled)
    if (!hasChange) throw new BailianError('没有需要修改的内容')
    return {content: content || undefined, isEnabled, title: title || undefined}
  }

  private async selectChunk(
    manager: BailianManager,
    chunkManager: ChunkManager,
    workspaceId: string,
    indexId: string,
  ): Promise<BailianChunk> {
    if (!isInteractive()) throw new BailianError('非交互环境下请通过第二个参数指定切片 ID')

    const docId = await this.resolveDocument(manager, workspaceId, indexId, undefined)
    const chunks = await chunkManager.getChunks(workspaceId, indexId, docId)
    if (chunks.length === 0) throw new BailianError('该文档没有切片')

    const fuse = new Fuse(chunks, {keys: ['content', 'title'], threshold: 0.4})
    return inquirer.search<BailianChunk>({
      message: '搜索并选择切片:',
      pageSize: 15,
      source(term) {
        const matched = term ? fuse.search(term).map((result) => result.item) : chunks
        return matched.map((chunk) => ({description: chunk.content, name: formatChunkChoice(chunk), value: chunk}))
      },
    })
  }
}
