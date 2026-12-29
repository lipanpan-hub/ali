import * as inquirer from '@inquirer/prompts'
import {Flags} from '@oclif/core'

import {BaseCommand} from '../base-command.js'
import {type BailianManager} from './bailian.js'
import {BailianError} from './errors.js'

const INTERRUPTED_EXIT_CODE = 130

export const yesFlag = Flags.boolean({char: 'y', default: false, description: '跳过删除确认 (非交互环境下必须指定)'})

export interface SelectedIndex {
  id: string
  name?: string
}

/**
 * 百炼命令基类 (模板方法模式): 覆写 oclif 生命周期中的 catch 钩子统一处理错误与退出码,
 * 并提供各子命令共用的 "选择知识库" 与 "危险操作确认" 步骤。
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
    if (!process.stdin.isTTY) throw new BailianError('非交互环境下请添加 --yes 确认删除')

    const isConfirmed = await inquirer.confirm({default: false, message})
    if (!isConfirmed) this.log('取消删除操作')
    return isConfirmed
  }

  protected async resolveIndex(
    manager: BailianManager,
    workspaceId: string,
    indexIdArg: string | undefined,
    message: string,
  ): Promise<SelectedIndex> {
    const indexId = indexIdArg?.trim()
    if (indexId) return {id: indexId}
    if (!process.stdin.isTTY) throw new BailianError('非交互环境下请通过参数指定知识库 ID')

    const selected = await manager.selectIndex(workspaceId, message)
    if (!selected.id) throw new BailianError('所选知识库缺少 ID')
    return {id: selected.id, name: selected.name}
  }
}
