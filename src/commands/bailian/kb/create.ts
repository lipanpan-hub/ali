import * as inquirer from '@inquirer/prompts'
import {Flags} from '@oclif/core'

import {BaseCommand} from '../../../lib/base-command.js'
import {BailianManager, resolveDataSource} from '../../../lib/bailian/bailian.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

const PARSER_OPTIONS = ['AUTO_SELECT', 'DOCMIND', 'DOCMIND_DIGITAL', 'DOCMIND_LLM_VERSION', 'DASH_QWEN_VL_PARSER', 'DOCMIND_LLM_VERSION_MEDIA']
const EMBEDDING_MODEL_OPTIONS = ['text-embedding-v4', 'text-embedding-v3']
const RERANK_MODEL_OPTIONS = ['qwen3-rerank', 'qwen3-rerank-hybrid', 'gte-rerank', 'gte-rerank-hybrid']

export default class BailianKbCreate extends BaseCommand {
  static aliases = ['bailian:kb:add']
  static description = '创建百炼知识库 (可上传本地文件或指定已有文件/类目作为数据源, 默认自动提交索引任务并等待完成)'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> -n 产品文档库 -f ./docs/product.pdf',
    '<%= config.bin %> <%= command.id %> -n 产品文档库 -d file_xxx -d file_yyy --embedding-model text-embedding-v4',
    '<%= config.bin %> <%= command.id %> -n 产品文档库 -c cate_xxx --no-submit',
  ]
  static flags = {
    'category-id': Flags.string({default: 'default', description: '上传本地文件时所属的数据中心类目 ID'}),
    'category-ids': Flags.string({char: 'c', description: '使用数据中心类目 ID 作为数据源 (可多次指定)', multiple: true}),
    'chunk-size': Flags.integer({description: '分段长度 (1~6000)'}),
    desc: Flags.string({description: '知识库描述'}),
    'document-ids': Flags.string({char: 'd', description: '使用数据中心已有文件 ID 作为数据源 (可多次指定)', multiple: true}),
    'embedding-model': Flags.string({description: '向量模型', options: EMBEDDING_MODEL_OPTIONS}),
    file: Flags.string({char: 'f', description: '上传本地文件作为数据源 (可多次指定)', multiple: true}),
    name: Flags.string({char: 'n', description: '知识库名称 (1~20 个字符)'}),
    'no-submit': Flags.boolean({default: false, description: '仅初始化知识库, 不提交索引构建任务'}),
    'no-wait': Flags.boolean({default: false, description: '提交索引任务后不等待其完成'}),
    'overlap-size': Flags.integer({description: '分段重叠长度 (0~1024)'}),
    parser: Flags.string({default: 'AUTO_SELECT', description: '上传本地文件时使用的解析器', options: PARSER_OPTIONS}),
    'rerank-model': Flags.string({description: '排序模型', options: RERANK_MODEL_OPTIONS}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {flags} = await this.parse(BailianKbCreate)
    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    if (!workspaceId) return

    const manager = new BailianManager()

    // #region 知识库名称
    let name = flags.name?.trim()
    if (!name) {
      if (!process.stdin.isTTY) {
        this.log('请通过 --name 指定知识库名称')
        return
      }

      name = (
        await inquirer.input({
          message: '请输入知识库名称 (1~20 个字符):',
          validate: (value) => {
            const trimmed = value.trim()
            return (trimmed.length > 0 && trimmed.length <= 20) || '名称长度需为 1~20 个字符'
          },
        })
      ).trim()
    }

    if (!name) return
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

    // #region 创建知识库
    const created = await manager.createIndex(workspaceId, {
      ...dataSource,
      chunkSize: flags['chunk-size'],
      description: flags.desc,
      embeddingModelName: flags['embedding-model'],
      name,
      overlapSize: flags['overlap-size'],
      rerankModelName: flags['rerank-model'],
    })
    if (!created) return

    this.log(`知识库创建成功: ${name} (indexId: ${created.indexId})`)
    if (flags['no-submit']) {
      this.log(`未提交索引任务, 稍后可执行: ${this.config.bin} bailian kb submit ${created.indexId}`)
      return
    }
    // #endregion

    // #region 提交索引任务并等待完成
    const job = await manager.submitIndexJob(workspaceId, created.indexId)
    if (!job) return
    this.log(`索引任务已提交: ${job.jobId}`)
    if (flags['no-wait']) {
      this.log(`稍后可执行: ${this.config.bin} bailian kb job ${created.indexId} ${job.jobId}`)
      return
    }

    await manager.waitIndexJob(workspaceId, created.indexId, job.jobId)
    // #endregion
  }
}