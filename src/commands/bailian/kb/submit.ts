import {Args, Flags} from '@oclif/core'

import {BaseCommand} from '../../../lib/base-command.js'
import {BailianManager} from '../../../lib/bailian/bailian.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianKbSubmit extends BaseCommand {
  static aliases = ['bailian:kb:sub']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '提交百炼知识库索引构建任务 (默认等待任务完成)'
  static examples = ['<%= config.bin %> <%= command.id %>', '<%= config.bin %> <%= command.id %> jkurxhxxxx']
  static flags = {
    'no-wait': Flags.boolean({default: false, description: '提交任务后不等待其完成'}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbSubmit)
    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    if (!workspaceId) return

    const manager = new BailianManager()
    let indexId = args.indexId?.trim()
    if (!indexId) {
      const selected = await manager.selectIndex(workspaceId, '搜索并选择要提交索引任务的知识库')
      if (!selected?.id) return
      indexId = selected.id
    }

    if (!indexId) return

    const job = await manager.submitIndexJob(workspaceId, indexId)
    if (!job) return
    this.log(`索引任务已提交: ${job.jobId}`)
    if (flags['no-wait']) {
      this.log(`稍后可执行: ${this.config.bin} bailian kb job ${indexId} ${job.jobId}`)
      return
    }

    await manager.waitIndexJob(workspaceId, indexId, job.jobId)
  }
}