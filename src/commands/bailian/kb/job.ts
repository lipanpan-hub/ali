import * as inquirer from '@inquirer/prompts'
import {Args} from '@oclif/core'

import {BaseCommand} from '../../../lib/base-command.js'
import {BailianManager} from '../../../lib/bailian/bailian.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianKbJob extends BaseCommand {
  static aliases = ['bailian:kb:j']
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
    if (!workspaceId) return

    const manager = new BailianManager()

    // #region 选择知识库
    let indexId = args.indexId?.trim()
    if (!indexId) {
      const selected = await manager.selectIndex(workspaceId, '搜索并选择知识库')
      if (!selected?.id) return
      indexId = selected.id
    }

    if (!indexId) return
    // #endregion

    // #region 确定任务 ID
    let jobId = args.jobId?.trim()
    if (!jobId) {
      if (!process.stdin.isTTY) {
        this.log('请通过第二个参数指定索引任务 ID')
        return
      }

      jobId = (
        await inquirer.input({
          message: '请输入索引任务 ID (jobId):',
          validate: (value) => value.trim().length > 0 || '任务 ID 不能为空',
        })
      ).trim()
    }

    if (!jobId) return
    // #endregion

    await manager.showIndexJob(workspaceId, indexId, jobId)
  }
}