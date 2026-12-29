import type {ToolConfigManager} from '../config/index.js'

/**
 * 上次交互式选择的类目仓储 (Repository): 按业务空间保存在当前配置档案中。
 */
export class RecentCategoryStore {
  constructor(
    private readonly configManager: ToolConfigManager,
    private readonly workspaceId: string,
  ) {}

  get(): string | undefined {
    return this.configManager.getCurrentProfile()?.bailian_recent_category_ids?.[this.workspaceId]
  }

  save(categoryId: string): void {
    const idsByWorkspace = this.configManager.getCurrentProfile()?.bailian_recent_category_ids
    this.configManager.updateCurrentProfile({
      // eslint-disable-next-line camelcase
      bailian_recent_category_ids: {...idsByWorkspace, [this.workspaceId]: categoryId},
    })
  }
}
