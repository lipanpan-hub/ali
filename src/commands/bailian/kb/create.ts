import * as inquirer from '@inquirer/prompts'
import {Flags} from '@oclif/core'

import {BailianManager, resolveDataSource} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {BailianError} from '../../../lib/bailian/errors.js'
import {parserFlags} from '../../../lib/bailian/parser-flags.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

const EMBEDDING_MODEL_OPTIONS = ['text-embedding-v4', 'text-embedding-v3']
const RERANK_MODEL_OPTIONS = ['qwen3-rerank', 'qwen3-rerank-hybrid', 'gte-rerank', 'gte-rerank-hybrid']
const MAX_NAME_LENGTH = 20
const MAX_DESCRIPTION_LENGTH = 200
// 分段长度小于该值时, 接口要求必须同时指定重叠长度
const MIN_CHUNK_SIZE_WITHOUT_OVERLAP = 100

function validateName(value: string): string | true {
  const {length} = value.trim()
  const isValidLength = (length > 0) && (length <= MAX_NAME_LENGTH)
  return isValidLength || `名称长度需为 1~${MAX_NAME_LENGTH} 个字符`
}

export default class BailianKbCreate extends BailianCommand {
  static aliases = ['bl:add']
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
    'chunk-size': Flags.integer({description: '分段长度 (1~6000)', max: 6000, min: 1}),
    desc: Flags.string({description: '知识库描述 (最多 200 个字符)'}),
    'document-ids': Flags.string({char: 'd', description: '使用数据中心已有文件 ID 作为数据源 (可多次指定)', multiple: true}),
    'embedding-model': Flags.string({description: '向量模型', options: EMBEDDING_MODEL_OPTIONS}),
    file: Flags.string({char: 'f', description: '上传本地文件作为数据源 (可多次指定)', multiple: true}),
    name: Flags.string({char: 'n', description: '知识库名称 (1~20 个字符)'}),
    'no-submit': Flags.boolean({default: false, description: '仅初始化知识库, 不提交索引构建任务'}),
    'no-wait': Flags.boolean({default: false, description: '提交索引任务后不等待其完成'}),
    'overlap-size': Flags.integer({description: '分段重叠长度 (0~1024, 需小于分段长度)', max: 1024, min: 0}),
    ...parserFlags,
    'rerank-model': Flags.string({description: '排序模型', options: RERANK_MODEL_OPTIONS}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {flags} = await this.parse(BailianKbCreate)

    // 参数校验放在上传文件之前, 避免文件上传解析完成后才发现参数不合法
    this.validateOptions(flags['chunk-size'], flags['overlap-size'], flags.desc)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const name = await this.resolveName(flags.name)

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
    this.log(`知识库创建成功: ${name} (indexId: ${created.indexId})`)

    if (flags['no-submit']) {
      this.log(`未提交索引任务, 稍后可执行: ${this.config.bin} bailian kb submit ${created.indexId}`)
      return
    }
    // #endregion

    // #region 提交索引任务并等待完成
    const job = await manager.submitIndexJob(workspaceId, created.indexId)
    this.log(`索引任务已提交: ${job.jobId}`)

    if (flags['no-wait']) {
      this.log(`稍后可执行: ${this.config.bin} bailian kb job ${created.indexId} ${job.jobId}`)
      return
    }

    await manager.waitIndexJob(workspaceId, created.indexId, job.jobId)
    // #endregion
  }

  private async resolveName(nameFlag?: string): Promise<string> {
    if (nameFlag !== undefined) {
      const validation = validateName(nameFlag)
      if (validation !== true) throw new BailianError(validation)
      return nameFlag.trim()
    }

    if (!process.stdin.isTTY) throw new BailianError('请通过 --name 指定知识库名称')

    const input = await inquirer.input({message: '请输入知识库名称 (1~20 个字符):', validate: validateName})
    return input.trim()
  }

  private validateOptions(chunkSize?: number, overlapSize?: number, description?: string): void {
    if (description && (description.length > MAX_DESCRIPTION_LENGTH)) {
      throw new BailianError(`知识库描述最多 ${MAX_DESCRIPTION_LENGTH} 个字符`)
    }

    if (chunkSize === undefined) return

    if (overlapSize === undefined) {
      if (chunkSize < MIN_CHUNK_SIZE_WITHOUT_OVERLAP) {
        throw new BailianError(`--chunk-size 小于 ${MIN_CHUNK_SIZE_WITHOUT_OVERLAP} 时必须同时指定 --overlap-size`)
      }

      return
    }

    if (overlapSize >= chunkSize) throw new BailianError('--overlap-size 必须小于 --chunk-size')
  }
}
