import * as inquirer from '@inquirer/prompts'
import {Args, Flags} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand, yesFlag} from '../../../lib/bailian/command.js'
import {BailianError} from '../../../lib/bailian/errors.js'
import {isInteractive} from '../../../lib/bailian/interactive.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

interface SelectedDocument {
  id: string
  name?: string
}

export default class BailianKbDocDel extends BailianCommand {
  static aliases = ['bl:rd']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '删除百炼知识库中的文档 (仅支持 FINISH 或 INSERT_ERROR 状态的文档, 此操作不可恢复)'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx -d file_xxx',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx -d file_xxx,file_yyy --yes',
  ]
  static flags = {
    'doc-ids': Flags.string({
      char: 'd',
      description: '要删除的文档 ID (可多次指定, 或用英文逗号分隔)',
      multiple: true,
      multipleNonGreedy: true,
    }),
    'workspace-id': workspaceIdFlag,
    yes: yesFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbDocDel)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const {id: indexId} = await this.resolveIndex(manager, workspaceId, args.indexId, '搜索并选择知识库')

    // #region 确定要删除的文档
    const flagIds = (flags['doc-ids'] ?? [])
      .flatMap((id) => id.split(','))
      .map((id) => id.trim())
      .filter(Boolean)

    const documents: SelectedDocument[] = flagIds.length > 0
      ? flagIds.map((id) => ({id}))
      : await this.selectDocuments(manager, workspaceId, indexId)
    const docIds = documents.map((doc) => doc.id)

    if (docIds.length === 0) return
    // #endregion

    // #region 确认并删除
    const documentLines = documents.map((doc) => (doc.name ? `${doc.name} (${doc.id})` : doc.id)).join('\n')
    const isConfirmed = await this.confirmDanger(
      `确认要从知识库 ${indexId} 删除以下 ${docIds.length} 个文档吗? 此操作不可恢复。\n${documentLines}`,
      flags.yes,
    )
    if (!isConfirmed) return

    const deletedIds = await manager.deleteIndexDocuments(workspaceId, indexId, docIds)
    if (deletedIds.length > 0) {
      this.log(`已删除 ${deletedIds.length} 个文档: ${deletedIds.join(', ')}`)
    }

    const remainingIds = docIds.filter((id) => !deletedIds.includes(id))
    if (remainingIds.length > 0) {
      throw new BailianError(`以下文档未被删除 (请检查 ID 与文档状态): ${remainingIds.join(', ')}`)
    }
    // #endregion
  }

  private async selectDocuments(manager: BailianManager, workspaceId: string, indexId: string): Promise<SelectedDocument[]> {
    if (!isInteractive()) throw new BailianError('非交互环境下请通过 --doc-ids 指定要删除的文档 ID')

    const documents = await manager.getIndexDocuments(workspaceId, indexId)
    const deletable = documents.filter((doc) => (doc.status === 'FINISH') || (doc.status === 'INSERT_ERROR'))
    if (deletable.length === 0) {
      this.log('该知识库下没有可删除的文档 (仅 FINISH 或 INSERT_ERROR 状态可删除)')
      return []
    }

    const selectedIds = await inquirer.checkbox({
      choices: deletable.map((doc) => ({
        name: `${doc.name ?? '-'} [${doc.status ?? '-'}] ${doc.id ?? ''}`,
        value: doc.id ?? '',
      })),
      message: '选择要删除的文档 (空格勾选, 回车确认):',
      pageSize: 15,
      required: true,
    })
    return selectedIds
      .filter(Boolean)
      .map((id) => {
        const found = deletable.find((doc) => doc.id === id)
        return {id, name: found?.name}
      })
  }
}
