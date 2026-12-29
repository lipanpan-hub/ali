import * as inquirer from '@inquirer/prompts'
import {Args, Flags} from '@oclif/core'

import {BailianManager, type UpdateIndexOptions} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {BailianError} from '../../../lib/bailian/errors.js'
import {isInteractive, promptNumber} from '../../../lib/bailian/interactive.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

const MAX_TOP_K = 100

function isValidScore(score: number): boolean {
  return (score >= 0) && (score <= 1)
}

export default class BailianKbUpdate extends BailianCommand {
  static aliases = ['bl:up']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '修改百炼知识库的名称、描述与检索参数'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx -n 新名称 --desc 新描述',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx --dense-top-k 50 --sparse-top-k 50 --min-score 0.2',
  ]
  static flags = {
    'dense-top-k': Flags.integer({description: '向量检索 Top K (0~100)', max: MAX_TOP_K, min: 0}),
    desc: Flags.string({description: '知识库描述'}),
    'min-score': Flags.string({description: '重排序最低分 (0~1)'}),
    name: Flags.string({char: 'n', description: '知识库名称 (1~20 个字符)'}),
    'sparse-top-k': Flags.integer({description: '关键词检索 Top K (0~100)', max: MAX_TOP_K, min: 0}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbUpdate)

    const fromFlags: UpdateIndexOptions = {
      denseSimilarityTopK: flags['dense-top-k'],
      description: flags.desc,
      name: flags.name,
      rerankMinScore: this.parseScore(flags['min-score']),
      sparseSimilarityTopK: flags['sparse-top-k'],
    }
    const hasFlagChanges = Object.values(fromFlags).some((value) => value !== undefined)
    if (!hasFlagChanges && !isInteractive()) throw new BailianError('非交互环境下请至少指定一个要修改的选项')

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const {id: indexId} = await this.resolveIndex(manager, workspaceId, args.indexId, '搜索并选择要修改的知识库')
    const changes = hasFlagChanges ? fromFlags : await this.promptChanges()

    await manager.updateIndex(workspaceId, indexId, changes)
    this.log(`知识库已修改: ${indexId}`)
  }

  private parseScore(rawScore?: string): number | undefined {
    if (rawScore === undefined) return undefined
    const score = Number(rawScore)
    if (!isValidScore(score)) throw new BailianError('--min-score 必须是 0~1 之间的数字, 例如 0.2')
    return score
  }

  private async promptChanges(): Promise<UpdateIndexOptions> {
    const name = (await inquirer.input({message: '新的名称 (留空保持不变):'})).trim()
    const description = (await inquirer.input({message: '新的描述 (留空保持不变):'})).trim()
    const denseSimilarityTopK = await promptNumber('向量检索 Top K (0~100, 留空保持不变):', {max: MAX_TOP_K, min: 0})
    const sparseSimilarityTopK = await promptNumber('关键词检索 Top K (0~100, 留空保持不变):', {max: MAX_TOP_K, min: 0})
    const rawScore = (
      await inquirer.input({
        message: '重排序最低分 (0~1, 留空保持不变):',
        validate: (value) => !value.trim() || isValidScore(Number(value)) || '请输入 0~1 之间的数字, 例如 0.2',
      })
    ).trim()

    const changes: UpdateIndexOptions = {
      denseSimilarityTopK,
      description: description || undefined,
      name: name || undefined,
      rerankMinScore: rawScore ? Number(rawScore) : undefined,
      sparseSimilarityTopK,
    }
    if (Object.values(changes).every((value) => value === undefined)) throw new BailianError('没有需要修改的内容')
    return changes
  }
}
