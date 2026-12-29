import * as inquirer from '@inquirer/prompts'
import {Args, Flags} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {BailianError} from '../../../lib/bailian/errors.js'
import {isInteractive, promptNumber} from '../../../lib/bailian/interactive.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

const MIN_RERANK_SCORE = 0.01
const MAX_RERANK_SCORE = 1
const DEFAULT_TOP_K = 5

interface RetrieveOptionsInput {
  denseTopK?: number
  enableReranking?: boolean
  minScore?: number
  topN?: number
}

export default class BailianKbRetrieve extends BailianCommand {
  static aliases = ['bl:q']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '检索百炼知识库 (返回相似度最高的文本切片)'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx -q "如何重置密码"',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx -q "如何重置密码" -k 10 --min-score 0.3',
  ]
  static flags = {
    'dense-top-k': Flags.integer({description: '向量检索 Top K (0~100, 默认 100)', max: 100, min: 0}),
    'min-score': Flags.string({description: '相似度阈值 (0.01~1.00), 低于该值的切片不会返回'}),
    query: Flags.string({char: 'q', description: '检索文本'}),
    rerank: Flags.boolean({allowNo: true, description: '是否开启重排序 (默认开启, 使用 --no-rerank 关闭)'}),
    'top-k': Flags.integer({char: 'k', description: '重排序后返回的切片数 (1~20, 默认 5)', max: 20, min: 1}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbRetrieve)
    const minScoreFlag = this.parseMinScore(flags['min-score'])

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const {id: indexId} = await this.resolveIndex(manager, workspaceId, args.indexId, '搜索并选择要检索的知识库')
    const query = await this.resolveQuery(flags.query)
    const options = await this.resolveRetrieveOptions({
      denseTopK: flags['dense-top-k'],
      enableReranking: flags.rerank,
      minScore: minScoreFlag,
      topN: flags['top-k'],
    })

    await manager.retrieve(workspaceId, indexId, {
      denseSimilarityTopK: options.denseTopK,
      enableReranking: options.enableReranking,
      query,
      rerankMinScore: options.minScore,
      rerankTopN: options.topN,
    })
  }

  private parseMinScore(rawScore?: string): number | undefined {
    if (rawScore === undefined) return undefined

    const score = Number(rawScore)
    const isInRange = (score >= MIN_RERANK_SCORE) && (score <= MAX_RERANK_SCORE)
    if (!isInRange) throw new BailianError('--min-score 必须是 0.01~1.00 之间的数字, 例如 0.2')
    return score
  }

  private async resolveQuery(queryFlag?: string): Promise<string> {
    const query = queryFlag?.trim()
    if (query) return query
    if (!isInteractive()) throw new BailianError('请通过 --query 指定检索文本')

    const input = await inquirer.input({
      message: '请输入检索文本:',
      validate: (value) => value.trim().length > 0 || '检索文本不能为空',
    })
    return input.trim()
  }

  private async resolveRetrieveOptions(input: RetrieveOptionsInput): Promise<RetrieveOptionsInput> {
    let {denseTopK, enableReranking, minScore, topN} = input

    if (isInteractive()) {
      const noneProvided = denseTopK === undefined
        && enableReranking === undefined
        && minScore === undefined
        && topN === undefined
      const useDefaults = noneProvided
        ? await inquirer.confirm({default: true, message: `使用默认检索参数 (开启重排序, 返回 ${DEFAULT_TOP_K} 条)?`})
        : false

      if (!useDefaults) {
        enableReranking ??= await inquirer.confirm({default: true, message: '是否开启重排序?'})
        if (topN === undefined) {
          topN = (await promptNumber(`返回切片数 (1~20, 默认 ${DEFAULT_TOP_K}):`, {defaultValue: String(DEFAULT_TOP_K), max: 20, min: 1})) ?? DEFAULT_TOP_K
        }

        if (minScore === undefined) {
          const raw = await inquirer.input({
            message: '相似度阈值 (0.01~1, 留空不限制):',
            validate: (value) => {
              const text = value.trim()
              if (!text) return true
              const score = Number(text)
              const isInRange = (score >= MIN_RERANK_SCORE) && (score <= MAX_RERANK_SCORE)
              return isInRange || '请输入 0.01~1.00 之间的数字, 例如 0.2'
            },
          })
          if (raw.trim()) minScore = Number(raw.trim())
        }

        if (denseTopK === undefined) {
          denseTopK = await promptNumber('向量检索 Top K (0~100, 留空使用服务端默认 100):', {max: 100, min: 0})
        }
      } else {
        enableReranking = true
        topN = DEFAULT_TOP_K
      }
    }

    return {
      denseTopK,
      enableReranking,
      minScore,
      topN: topN ?? DEFAULT_TOP_K,
    }
  }
}
