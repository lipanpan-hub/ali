import * as inquirer from '@inquirer/prompts'
import {Args, Flags} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {BailianError} from '../../../lib/bailian/errors.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

const MIN_RERANK_SCORE = 0.01
const MAX_RERANK_SCORE = 1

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
    'top-k': Flags.integer({char: 'k', default: 5, description: '重排序后返回的切片数 (1~20)', max: 20, min: 1}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbRetrieve)
    const rerankMinScore = this.parseMinScore(flags['min-score'])

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const {id: indexId} = await this.resolveIndex(manager, workspaceId, args.indexId, '搜索并选择要检索的知识库')
    const query = await this.resolveQuery(flags.query)

    await manager.retrieve(workspaceId, indexId, {
      denseSimilarityTopK: flags['dense-top-k'],
      enableReranking: flags.rerank,
      query,
      rerankMinScore,
      rerankTopN: flags['top-k'],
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
    if (!process.stdin.isTTY) throw new BailianError('请通过 --query 指定检索文本')

    const input = await inquirer.input({
      message: '请输入检索文本:',
      validate: (value) => value.trim().length > 0 || '检索文本不能为空',
    })
    return input.trim()
  }
}
