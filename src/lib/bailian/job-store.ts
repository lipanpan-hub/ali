import type {ToolConfigManager} from '../config/index.js'

export interface BailianJobRecord {
  createdAt: string
  jobId: string
  source?: string
}

const MAX_RECORDS_PER_INDEX = 20

/**
 * 提交过的知识库索引任务仓储: 按知识库 ID 记住最近的任务 ID,
 * 供 `bailian kb job` 在未指定任务 ID 时交互式选择 (百炼没有列出任务的接口)。
 */
export class IndexJobStore {
  constructor(
    private readonly configManager: ToolConfigManager,
    private readonly workspaceId: string,
  ) {}

  add(indexId: string, jobId: string, source?: string): void {
    const records = this.list(indexId).filter((record) => record.jobId !== jobId)
    const next: BailianJobRecord[] = [{createdAt: new Date().toISOString(), jobId, source}, ...records].slice(
      0,
      MAX_RECORDS_PER_INDEX,
    )
    const jobsByIndex = this.configManager.getCurrentProfile()?.bailian_index_jobs
    this.configManager.updateCurrentProfile({
      // eslint-disable-next-line camelcase
      bailian_index_jobs: {
        ...jobsByIndex,
        [this.workspaceId]: {...jobsByIndex?.[this.workspaceId], [indexId]: next},
      },
    })
  }

  list(indexId: string): BailianJobRecord[] {
    return this.configManager.getCurrentProfile()?.bailian_index_jobs?.[this.workspaceId]?.[indexId] ?? []
  }
}