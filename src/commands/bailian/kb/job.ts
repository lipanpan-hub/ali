import * as inquirer from '@inquirer/prompts'
import {Args} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {BailianError} from '../../../lib/bailian/errors.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianKbJob extends BailianCommand {
  static aliases = ['bl:j']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
    jobId: Args.string({description: '索引任务 ID (可选, 不提供则交互式输入)', required: false}),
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
    const jobId = await this.resolveJobId(args.jobId)

    await manager.showIndexJob(workspaceId, indexId, jobId)
  }

  private async resolveJobId(jobIdArg?: string): Promise<string> {
    const jobId = jobIdArg?.trim()
    if (jobId) return jobId
    if (!process.stdin.isTTY) throw new BailianError('请通过第二个参数指定索引任务 ID')

    const input = await inquirer.input({
      message: '请输入索引任务 ID (jobId):',
      validate: (value) => value.trim().length > 0 || '任务 ID 不能为空',
    })
    return input.trim()
  }
}
