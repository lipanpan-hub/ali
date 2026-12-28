import {Args, Flags} from '@oclif/core'

import {BaseCommand} from '../../../lib/base-command.js'
import {BailianManager, resolveDataSource} from '../../../lib/bailian/bailian.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

const PARSER_OPTIONS = ['AUTO_SELECT', 'DOCMIND', 'DOCMIND_DIGITAL', 'DOCMIND_LLM_VERSION', 'DASH_QWEN_VL_PARSER', 'DOCMIND_LLM_VERSION_MEDIA']

export default class BailianKbAddDocs extends BaseCommand {
  static aliases = ['bailian:kb:ad']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '向已有百炼知识库追加文档 (上传本地文件或指定已有文件/类目, 默认等待索引任务完成)'
  static examples = [
    '<%= config.bin %> <%= command.id %> jkurxhxxxx -f ./docs/new.pdf',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx -d file_xxx',
  ]
  static flags = {
    'category-id': Flags.string({default: 'default', description: '上传本地文件时所属的数据中心类目 ID'}),
    'category-ids': Flags.string({char: 'c', description: '使用数据中心类目 ID 作为数据源 (可多次指定)', multiple: true}),
    'document-ids': Flags.string({char: 'd', description: '使用数据中心已有文件 ID 作为数据源 (可多次指定)', multiple: true}),
    file: Flags.string({char: 'f', description: '上传本地文件 (可多次指定)', multiple: true}),
    'no-wait': Flags.boolean({default: false, description: '提交任务后不等待其完成'}),
    parser: Flags.string({default: 'AUTO_SELECT', description: '上传本地文件时使用的解析器', options: PARSER_OPTIONS}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbAddDocs)
    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    if (!workspaceId) return

    const manager = new BailianManager()

    // #region 选择知识库
    let indexId = args.indexId?.trim()
    if (!indexId) {
      const selected = await manager.selectIndex(workspaceId, '搜索并选择要追加文档的知识库')
      if (!selected?.id) return
      indexId = selected.id
    }

    if (!indexId) return
    // #endregion

    // #region 数据来源
    const dataSource = await resolveDataSource(manager, workspaceId, {
      categoryId: flags['category-id'],
      categoryIds: flags['category-ids'],
      documentIds: flags['document-ids'],
      filePaths: flags.file,
      parser: flags.parser,
    })
    if (!dataSource) return
    // #endregion

    // #region 提交追加文档任务并等待完成
    const job = await manager.submitAddDocumentsJob(workspaceId, indexId, dataSource)
    if (!job) return
    this.log(`追加文档任务已提交: ${job.jobId}`)
    if (flags['no-wait']) {
      this.log(`稍后可执行: ${this.config.bin} bailian kb job ${indexId} ${job.jobId}`)
      return
    }

    await manager.waitIndexJob(workspaceId, indexId, job.jobId)
    // #endregion
  }
}