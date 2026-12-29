import Fuse from 'fuse.js'

import type {BailianCategory, BailianManager} from './bailian.js'

import {ToolConfigManager} from '../config/index.js'
import {DatasetNameStore} from './dataset-store.js'
import {BailianError} from './errors.js'
import {getInquirer} from './interactive.js'
import {RecentCategoryStore} from './recent-category-store.js'

const ADD_DATASET_CHOICE = '__add_dataset__'
const UNSCOPED_LABEL = '(未指定数据集)'

interface CategoryChoice extends BailianCategory {
  label: string
}

/**
 * 交互式选择数据中心类目 (外观模式): 合并各数据集的类目为一个可搜索列表, 上次使用的置顶。
 *
 * ListCategory 不传 connectorId 时不返回自建数据集的类目, 百炼也没有列出全部数据集的接口,
 * 因此需按记住的数据集名称逐个查询, 新数据集由用户输入名称添加。
 */
export class CategoryPicker {
  private readonly datasetNameStore: DatasetNameStore
  private readonly recentCategoryStore: RecentCategoryStore

  constructor(
    private readonly manager: BailianManager,
    private readonly workspaceId: string,
  ) {
    const configManager = ToolConfigManager.resolve()
    this.datasetNameStore = new DatasetNameStore(configManager, workspaceId)
    this.recentCategoryStore = new RecentCategoryStore(configManager, workspaceId)
  }

  async pick(message = '搜索并选择数据中心类目'): Promise<BailianCategory> {
    const inquirer = await getInquirer()

    // 添加数据集后需重新加载列表, 直到选中具体类目为止
    for (;;) {
      const choices = await this.loadChoices()
      const fuse = new Fuse(choices, {keys: ['label', 'categoryId'], threshold: 0.4})
      const selected = await inquirer.search<CategoryChoice | typeof ADD_DATASET_CHOICE>({
        message,
        pageSize: 15,
        source(term) {
          const matched = term ? fuse.search(term).map((result) => result.item) : choices
          return [
            ...matched.map((category) => ({
              description: `id: ${category.categoryId ?? '-'}${category.parentCategoryId ? ` | 父类目: ${category.parentCategoryId}` : ''}`,
              name: category.label,
              value: category,
            })),
            {name: '+ 添加其他数据集...', value: ADD_DATASET_CHOICE},
          ]
        },
      })

      if (selected === ADD_DATASET_CHOICE) {
        await this.addDataset()
        continue
      }

      if (selected.categoryId) this.recentCategoryStore.save(selected.categoryId)
      return selected
    }
  }

  // #region 加载类目列表
  // 排序: 上次使用 > 未指定数据集 (默认类目在前) > 各数据集
  private async loadChoices(): Promise<CategoryChoice[]> {
    const datasetNames = this.datasetNameStore.list()
    const [unscoped, ...scopedGroups] = await Promise.all([
      this.manager.getCategories(this.workspaceId),
      ...datasetNames.map((datasetName) => this.loadDatasetCategories(datasetName)),
    ])
    const sortedUnscoped = [...unscoped].sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)))

    const groups = [sortedUnscoped, ...scopedGroups]
    const groupNames = [UNSCOPED_LABEL, ...datasetNames]
    const choices = groups.flatMap((categories, groupIndex) =>
      categories.map((category) => ({
        ...category,
        label: `${groupNames[groupIndex]} / ${category.categoryName ?? category.categoryId ?? '-'}`,
      })),
    )

    const recentId = this.recentCategoryStore.get()
    const recent = choices.find((choice) => choice.categoryId === recentId)
    if (!recent) return choices

    const others = choices.filter((choice) => choice !== recent)
    return [{...recent, label: `${recent.label} (上次使用)`}, ...others]
  }

  // 已保存的数据集可能被删除或改名, 查询失败时跳过, 不影响其余类目
  private async loadDatasetCategories(datasetName: string): Promise<BailianCategory[]> {
    try {
      const connectorId = await this.manager.getConnectorId(this.workspaceId, datasetName)
      return await this.manager.getCategories(this.workspaceId, {connectorId})
    } catch (error) {
      if (!(error instanceof BailianError)) throw error
      console.log(`跳过数据集 "${datasetName}": ${error.message}`)
      return []
    }
  }
  // #endregion

  // 查询到数据集才保存名称; 留空或查不到时返回列表
  private async addDataset(): Promise<void> {
    const inquirer = await getInquirer()
    const datasetName = (await inquirer.input({message: '请输入数据集名称 (留空返回):'})).trim()
    if (!datasetName) return

    try {
      await this.manager.getConnectorId(this.workspaceId, datasetName)
      this.datasetNameStore.add(datasetName)
    } catch (error) {
      if (!(error instanceof BailianError)) throw error
      console.log(error.message)
    }
  }
}
