import type {ToolConfigManager} from '../config/index.js'

/**
 * 查询过的数据集名称仓储 (Repository): 按业务空间分组保存在当前配置档案中。
 * 百炼没有列出全部数据集的接口, 只能记住用过的名称供下次选择。
 */
export class DatasetNameStore {
  constructor(
    private readonly configManager: ToolConfigManager,
    private readonly workspaceId: string,
  ) {}

  add(datasetName: string): void {
    const savedNames = this.list()
    if (savedNames.includes(datasetName)) return
    this.save([...savedNames, datasetName])
  }

  list(): string[] {
    return this.configManager.getCurrentProfile()?.bailian_dataset_names?.[this.workspaceId] ?? []
  }

  remove(datasetName: string): void {
    const savedNames = this.list()
    if (!savedNames.includes(datasetName)) return
    this.save(savedNames.filter((savedName) => savedName !== datasetName))
  }

  private save(datasetNames: string[]): void {
    const namesByWorkspace = this.configManager.getCurrentProfile()?.bailian_dataset_names
    this.configManager.updateCurrentProfile({
      // eslint-disable-next-line camelcase
      bailian_dataset_names: {...namesByWorkspace, [this.workspaceId]: datasetNames},
    })
  }
}
