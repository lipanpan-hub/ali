import * as inquirer from '@inquirer/prompts'
import {Args} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {BailianError} from '../../../lib/bailian/errors.js'
import {isInteractive, MANUAL_CHOICE} from '../../../lib/bailian/interactive.js'
import {IndexJobStore} from '../../../lib/bailian/job-store.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'
import {ToolConfigManager} from '../../../lib/config/index.js'

function formatCreatedAt(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', {hour12: false})
}

export default class BailianKbJob extends BailianCommand {
  static aliases = ['bl:j']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
    jobId: Args.string({description: '索引任务 ID (可选, 不提供则从最近提交的任务中选择或输入)', required: false}),
  }
  static description = '查询百炼知识库索引任务状态'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> jkurxhxxxx 20230718xxxx-146c93bf',
  ]
  static flags = {
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbJob)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const {id: indexId} = await this.resolveIndex(manager, workspaceId, args.indexId, '搜索并选择知识库')
    const jobId = await this.resolveJobId(workspaceId, indexId, args.jobId)

    await manager.showIndexJob(workspaceId, indexId, jobId)
  }

  private async resolveJobId(workspaceId: string, indexId: string, jobIdArg?: string): Promise<string> {
    const jobId = jobIdArg?.trim()
    if (jobId) return jobId
    if (!isInteractive()) throw new BailianError('请通过第二个参数指定索引任务 ID')

    const records = new IndexJobStore(ToolConfigManager.resolve(), workspaceId).list(indexId)
    if (records.length === 0) {
      const input = await inquirer.input({
        message: '请输入索引任务 ID (jobId):',
        validate: (value) => value.trim().length > 0 || '任务 ID 不能为空',
      })
      return input.trim()
    }

    const selected = await inquirer.search<string>({
      message: '请选择索引任务 ID (输入可筛选):',
      source(term) {
        const keyword = term?.trim() ?? ''
        const matched = keyword ? records.filter((record) => record.jobId.includes(keyword)) : records
        const choices = matched.map((record) => ({
          name: `${record.jobId}  ${formatCreatedAt(record.createdAt)}${record.source ? `  [${record.source}]` : ''}`,
          value: record.jobId,
        }))
        if (keyword && !records.some((record) => record.jobId === keyword)) {
          choices.unshift({name: `使用任务 ID: ${keyword}`, value: keyword})
        }

        choices.push({name: '手动输入任务 ID...', value: MANUAL_CHOICE})
        return choices
      },
    })
    if (selected !== MANUAL_CHOICE) return selected

    const input = await inquirer.input({
      message: '请输入索引任务 ID (jobId):',
      validate: (value) => value.trim().length > 0 || '任务 ID 不能为空',
    })
    return input.trim()
  }
}
