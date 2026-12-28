import * as inquirer from '@inquirer/prompts'
import {Args, Flags} from '@oclif/core'

import {BaseCommand} from '../../../lib/base-command.js'
import {BailianManager} from '../../../lib/bailian/bailian.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianKbDocDel extends BaseCommand {
  static aliases = ['bailian:kb:rd']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '删除百炼知识库中的文档 (仅支持 FINISH 或 INSERT_ERROR 状态的文档, 此操作不可恢复)'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx -d file_xxx',
  ]
  static flags = {
    'doc-ids': Flags.string({char: 'd', description: '要删除的文档 ID (可多次指定)', multiple: true}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbDocDel)
    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    if (!workspaceId) return

    const manager = new BailianManager()

    // #region 选择知识库
    let indexId = args.indexId?.trim()
    if (!indexId) {
      const selected = await manager.selectIndex(workspaceId, '搜索并选择知识库')
      if (!selected?.id) return
      indexId = selected.id
    }

    if (!indexId) return
    // #endregion

    // #region 确定要删除的文档 ID
    const docIds = (flags['doc-ids'] ?? [])
      .flatMap((id) => id.split(','))
      .map((id) => id.trim())
      .filter(Boolean)

    if (docIds.length === 0) {
      const documents = await manager.getIndexDocuments(workspaceId, indexId)
      const deletable = documents.filter((doc) => doc.status === 'FINISH' || doc.status === 'INSERT_ERROR')
      if (deletable.length === 0) {
        this.log('该知识库下没有可删除的文档 (仅 FINISH 或 INSERT_ERROR 状态可删除)')
        return
      }

      if (!process.stdin.isTTY) {
        this.log('请通过 --doc-ids 指定要删除的文档 ID')
        return
      }

      const selectedIds = await inquirer.checkbox({
        choices: deletable.map((doc) => ({
          name: `${doc.name ?? '-'} [${doc.status ?? '-'}] ${doc.id ?? ''}`,
          value: doc.id ?? '',
        })),
        message: '选择要删除的文档 (空格勾选, 回车确认):',
        required: true,
      })
      docIds.push(...selectedIds)
    }

    if (docIds.length === 0) return
    // #endregion

    const yes = await inquirer.confirm({
      default: false,
      message: `确认要从知识库 ${indexId} 删除以下 ${docIds.length} 个文档吗? 此操作不可恢复。\n${docIds.join('\n')}`,
    })
    if (!yes) {
      this.log('取消删除操作')
      return
    }

    const deleted = await manager.deleteIndexDocuments(workspaceId, indexId, docIds)
    if (deleted.length > 0) {
      this.log(`已删除 ${deleted.length} 个文档: ${deleted.join(', ')}`)
    }
  }
}