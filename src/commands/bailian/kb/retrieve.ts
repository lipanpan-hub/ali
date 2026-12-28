import * as inquirer from '@inquirer/prompts'
import {Args, Flags} from '@oclif/core'

import {BaseCommand} from '../../../lib/base-command.js'
import {BailianManager} from '../../../lib/bailian/bailian.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianKbRetrieve extends BaseCommand {
  static aliases = ['bailian:kb:q']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '检索百炼知识库 (返回相似度最高的文本切片)'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx -q "如何重置密码"',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx -q "如何重置密码" -k 10 --min-score 0.3 --no-rerank',
  ]
  static flags = {
    'dense-top-k': Flags.integer({description: '向量检索 Top K (0~100, 默认 100)'}),
    'min-score': Flags.string({description: '相似度阈值 (0.01~1.00), 低于该值的切片不会返回'}),
    query: Flags.string({char: 'q', description: '检索文本'}),
    rerank: Flags.boolean({allowNo: true, description: '是否开启重排序 (默认开启, 使用 --no-rerank 关闭)'}),
    'top-k': Flags.integer({char: 'k', default: 5, description: '重排序后返回的切片数 (1~20)'}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbRetrieve)
    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    if (!workspaceId) return

    const manager = new BailianManager()

    // #region 选择知识库
    let indexId = args.indexId?.trim()
    if (!indexId) {
      const selected = await manager.selectIndex(workspaceId, '搜索并选择要检索的知识库')
      if (!selected?.id) return
      indexId = selected.id
    }

    if (!indexId) return
    // #endregion

    // #region 检索文本与相似度阈值
    let query = flags.query?.trim()
    if (!query) {
      if (!process.stdin.isTTY) {
        this.log('请通过 --query 指定检索文本')
        return
      }

      query = (
        await inquirer.input({
          message: '请输入检索文本:',
          validate: (value) => value.trim().length > 0 || '检索文本不能为空',
        })
      ).trim()
    }

    if (!query) return

    let rerankMinScore: number | undefined
    if (flags['min-score'] !== undefined) {
      rerankMinScore = Number(flags['min-score'])
      if (Number.isNaN(rerankMinScore)) {
        this.log('--min-score 必须是数字, 例如 0.2')
        return
      }
    }
    // #endregion

    await manager.retrieve(workspaceId, indexId, {
      denseSimilarityTopK: flags['dense-top-k'],
      enableReranking: flags.rerank,
      query,
      rerankMinScore,
      rerankTopN: flags['top-k'],
    })
  }
}