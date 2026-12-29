import * as inquirer from '@inquirer/prompts'
import {Args, Flags} from '@oclif/core'

import {BailianManager, splitCommaValues} from '../../../lib/bailian/bailian.js'
import {ChunkManager, formatChunkChoice} from '../../../lib/bailian/chunk.js'
import {BailianCommand, yesFlag} from '../../../lib/bailian/command.js'
import {BailianError} from '../../../lib/bailian/errors.js'
import {isInteractive} from '../../../lib/bailian/interactive.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianKbChunkDel extends BailianCommand {
  static aliases = ['bl:rc']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '删除百炼知识库中的文本切片 (此操作不可恢复)'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx -c llm-xxx_0_0,llm-xxx_0_1 --yes',
  ]
  static flags = {
    'chunk-ids': Flags.string({
      char: 'c',
      description: '要删除的切片 ID (可多次指定, 或用英文逗号分隔)',
      multiple: true,
      multipleNonGreedy: true,
    }),
    'doc-id': Flags.string({char: 'd', description: '交互式选择切片时所在的文档 (文件 ID)'}),
    'workspace-id': workspaceIdFlag,
    yes: yesFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbChunkDel)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const {id: indexId} = await this.resolveIndex(manager, workspaceId, args.indexId, '搜索并选择知识库')
    const chunkManager = new ChunkManager()

    // #region 确定要删除的切片
    let chunkIds = splitCommaValues(flags['chunk-ids'])
    if (chunkIds.length === 0) {
      if (!isInteractive()) throw new BailianError('非交互环境下请通过 --chunk-ids 指定要删除的切片 ID')
      const docId = await this.resolveDocument(manager, workspaceId, indexId, flags['doc-id'])
      const chunks = await chunkManager.getChunks(workspaceId, indexId, docId)
      if (chunks.length === 0) throw new BailianError('该文档没有切片')
      chunkIds = await inquirer.checkbox({
        choices: chunks.map((chunk) => ({name: formatChunkChoice(chunk), value: chunk.chunkId})),
        message: '选择要删除的切片 (空格勾选, 回车确认):',
        pageSize: 15,
        required: true,
      })
    }
    // #endregion

    const isConfirmed = await this.confirmDanger(
      `确认要从知识库 ${indexId} 删除 ${chunkIds.length} 个切片吗? 此操作不可恢复。`,
      flags.yes,
    )
    if (!isConfirmed) return

    await chunkManager.deleteChunks(workspaceId, indexId, chunkIds)
    this.log(`已删除 ${chunkIds.length} 个切片`)
  }
}
