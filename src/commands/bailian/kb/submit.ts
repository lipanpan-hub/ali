import {Args, Flags} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {resolveWait} from '../../../lib/bailian/interactive.js'
import {IndexJobStore} from '../../../lib/bailian/job-store.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'
import {ToolConfigManager} from '../../../lib/config/index.js'

export default class BailianKbSubmit extends BailianCommand {
  static aliases = ['bl:sub']
  static args = {
    indexId: Args.string({description: '知识库 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '提交百炼知识库索引构建任务 (默认等待任务完成)'
  static examples = ['<%= config.bin %> <%= command.id %>', '<%= config.bin %> <%= command.id %> jkurxhxxxx']
  static flags = {
    'no-wait': Flags.boolean({description: '提交任务后不等待其完成 (未指定时交互式询问)'}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianKbSubmit)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const {id: indexId} = await this.resolveIndex(manager, workspaceId, args.indexId, '搜索并选择要提交索引任务的知识库')

    const job = await manager.submitIndexJob(workspaceId, indexId)
    this.log(`索引任务已提交: ${job.jobId}`)
    new IndexJobStore(ToolConfigManager.resolve(), workspaceId).add(indexId, job.jobId, '索引构建')

    const shouldWait = await resolveWait(flags['no-wait'], '提交后等待索引任务完成?')
    if (!shouldWait) {
      this.log(`稍后可执行: ${this.config.bin} bailian kb job ${indexId} ${job.jobId}`)
      return
    }

    await manager.waitIndexJob(workspaceId, indexId, job.jobId)
  }
}
