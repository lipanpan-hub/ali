import {Args, Flags} from '@oclif/core'

import {BailianManager, resolveDataSource} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {resolveWait} from '../../../lib/bailian/interactive.js'
import {IndexJobStore} from '../../../lib/bailian/job-store.js'
import {parserFlags} from '../../../lib/bailian/parser-flags.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'
import {ToolConfigManager} from '../../../lib/config/index.js'

export default class BailianKbAddDocs extends BailianCommand {
  static aliases = ['bl:ad']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '向已有百炼知识库追加文档 (上传本地文件或指定已有文件/类目, 默认等待索引任务完成)'
  static examples = [
    '<%= config.bin %> <%= command.id %> jkurxhxxxx -f ./docs/new.pdf',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx -d file_xxx',
  ]
  static flags = {
    'category-id': Flags.string({description: '上传本地文件时所属的数据中心类目 ID (未指定时交互式选择)'}),
    'category-ids': Flags.string({
      char: 'c',
      description: '使用数据中心类目 ID 作为数据源 (可多次指定)',
      multiple: true,
      multipleNonGreedy: true,
    }),
    'document-ids': Flags.string({
      char: 'd',
      description: '使用数据中心已有文件 ID 作为数据源 (可多次指定)',
      multiple: true,
      multipleNonGreedy: true,
    }),
    file: Flags.string({char: 'f', description: '上传本地文件 (可多次指定)', multiple: true, multipleNonGreedy: true}),
    'no-wait': Flags.boolean({description: '提交任务后不等待其完成 (未指定时交互式询问)'}),
    ...parserFlags,
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbAddDocs)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const {id: indexId} = await this.resolveIndex(manager, workspaceId, args.indexId, '搜索并选择要追加文档的知识库')

    // #region 数据来源
    const dataSource = await resolveDataSource(manager, workspaceId, {
      categoryId: flags['category-id'],
      categoryIds: flags['category-ids'],
      documentIds: flags['document-ids'],
      filePaths: flags.file,
      parser: flags.parser,
      parserModel: flags['parser-model'],
      parserPrompt: flags['parser-prompt'],
    })
    // #endregion

    // #region 提交追加文档任务并等待完成
    const job = await manager.submitAddDocumentsJob(workspaceId, indexId, dataSource)
    this.log(`追加文档任务已提交: ${job.jobId}`)
    new IndexJobStore(ToolConfigManager.resolve(), workspaceId).add(indexId, job.jobId, '追加文档')

    const shouldWait = await resolveWait(flags['no-wait'], '提交后等待索引任务完成?')
    if (!shouldWait) {
      this.log(`稍后可执行: ${this.config.bin} bailian kb job ${indexId} ${job.jobId}`)
      return
    }

    await manager.waitIndexJob(workspaceId, indexId, job.jobId)
    // #endregion
  }
}
