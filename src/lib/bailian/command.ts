import * as inquirer from '@inquirer/prompts'
import {Flags} from '@oclif/core'

import {BaseCommand} from '../base-command.js'
import {type BailianManager} from './bailian.js'
import {CategoryPicker} from './category-picker.js'
import {BailianError} from './errors.js'
import {isInteractive} from './interactive.js'

const INTERRUPTED_EXIT_CODE = 130

export const yesFlag = Flags.boolean({char: 'y', default: false, description: '跳过删除确认 (非交互环境下必须指定)'})

export interface SelectedIndex {
  id: string
  name?: string
}

/**
 * 百炼命令基类 (模板方法模式): 覆写 oclif 生命周期中的 catch 钩子统一处理错误与退出码,
 * 并提供各子命令共用的 "选择知识库 / 类目" 与 "危险操作确认" 步骤。
 */
export abstract class BailianCommand extends BaseCommand {
  protected async catch(error: Error & {exitCode?: number}): Promise<unknown> {
    // inquirer 在用户按 Ctrl+C 时抛出 ExitPromptError
    if (error.name === 'ExitPromptError') {
      this.logToStderr('已取消')
      process.exitCode = INTERRUPTED_EXIT_CODE
      return undefined
    }

    if (error instanceof BailianError) {
      this.logToStderr(error.message)
      process.exitCode = 1
      return undefined
    }

    return super.catch(error)
  }

  protected async confirmDanger(message: string, isAutoConfirmed: boolean): Promise<boolean> {
    if (isAutoConfirmed) return true
    if (!isInteractive()) throw new BailianError('非交互环境下请添加 --yes 确认删除')

    const isConfirmed = await inquirer.confirm({default: false, message})
    if (!isConfirmed) this.log('取消删除操作')
    return isConfirmed
  }

  /**
   * 解析布尔选项: 命令行显式指定优先, 交互模式询问, 非交互返回默认值。
   */
  protected async resolveConfirmOption(
    flagValue: boolean | undefined,
    message: string,
    defaultValue = true,
  ): Promise<boolean> {
    if (flagValue !== undefined) return flagValue
    if (!isInteractive()) return defaultValue
    return inquirer.confirm({default: defaultValue, message})
  }

  protected async resolveIndex(
    manager: BailianManager,
    workspaceId: string,
    indexIdArg: string | undefined,
    message: string,
  ): Promise<SelectedIndex> {
    const indexId = indexIdArg?.trim()
    if (indexId) return {id: indexId}
    if (!isInteractive()) throw new BailianError('非交互环境下请通过参数指定知识库 ID')

    const selected = await manager.selectIndex(workspaceId, message)
    if (!selected.id) throw new BailianError('所选知识库缺少 ID')
    return {id: selected.id, name: selected.name}
  }

  /**
   * 解析数据中心类目 ID: 未指定时在交互模式下选择; 非交互返回 undefined,
   * 由 BailianManager.resolveCategoryId 统一兜底为默认类目。
   */
  protected async resolveCategory(
    manager: BailianManager,
    workspaceId: string,
    categoryIdArg: string | undefined,
    message = '请选择数据中心类目:',
  ): Promise<string | undefined> {
    const fromFlag = categoryIdArg?.trim()
    if (fromFlag) return fromFlag
    if (!isInteractive()) return undefined

    const category = await new CategoryPicker(manager, workspaceId).pick(message)
    if (!category.categoryId) throw new BailianError('所选类目缺少 ID')
    return category.categoryId
  }
}