import * as inquirer from '@inquirer/prompts'
import {Flags} from '@oclif/core'
import Fuse from 'fuse.js'

import {BaseCommand} from '../base-command.js'
import {type BailianManager} from './bailian.js'
import {CategoryPicker} from './category-picker.js'
import {BailianError} from './errors.js'
import {isInteractive, MANUAL_CHOICE} from './interactive.js'

const INTERRUPTED_EXIT_CODE = 130

export const yesFlag = Flags.boolean({char: 'y', default: false, description: '跳过删除确认 (非交互环境下必须指定)'})

export interface SelectedIndex {
  id: string
  name?: string
}

export interface SelectedFile {
  id: string
  name?: string
}

/**
 * 百炼命令基类 (模板方法模式): 覆写 oclif 生命周期中的 catch 钩子统一处理错误与退出码,
 * 并提供各子命令共用的参数解析与 "危险操作确认" 步骤。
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

  /**
   * 解析必填文本: 命令行显式指定优先, 交互模式询问, 非交互报错。
   */
  protected async resolveRequiredText(flagValue: string | undefined, label: string, hint: string): Promise<string> {
    const fromFlag = flagValue?.trim()
    if (fromFlag) return fromFlag
    if (!isInteractive()) throw new BailianError(`非交互环境下请通过${hint}指定${label}`)

    const input = await inquirer.input({
      message: `请输入${label}:`,
      validate: (value) => value.trim().length > 0 || `${label}不能为空`,
    })
    return input.trim()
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

  // 未指定文件 ID 时, 交互式选择类目后再选文件
  protected async resolveFile(
    manager: BailianManager,
    workspaceId: string,
    options: {action: string; categoryId?: string; fileId?: string},
  ): Promise<SelectedFile> {
    const fileId = options.fileId?.trim()
    if (fileId) return {id: fileId}
    if (!isInteractive()) throw new BailianError('非交互环境下请通过参数指定文件 ID')

    const categoryId = await this.resolveCategory(
      manager,
      workspaceId,
      options.categoryId,
      `请选择要${options.action}文件所在的数据中心类目:`,
    )
    const selected = await manager.selectFile(workspaceId, categoryId, `搜索并选择要${options.action}的文件`)
    if (!selected.fileId) throw new BailianError('所选文件缺少 ID')
    return {id: selected.fileId, name: selected.fileName}
  }

  // 解析知识库内的文档 ID
  protected async resolveDocument(
    manager: BailianManager,
    workspaceId: string,
    indexId: string,
    docIdArg: string | undefined,
  ): Promise<string> {
    const docId = docIdArg?.trim()
    if (docId) return docId
    if (!isInteractive()) throw new BailianError('非交互环境下请通过 --doc-id 指定文档 ID')

    const documents = await manager.getIndexDocuments(workspaceId, indexId)
    if (documents.length === 0) throw new BailianError('该知识库下没有文档')
    return inquirer.select({
      choices: documents.map((document) => ({
        name: `${document.name ?? '-'} [${document.status ?? '-'}] ${document.id ?? ''}`,
        value: document.id ?? '',
      })),
      message: '请选择文档:',
      pageSize: 15,
    })
  }

  // 百炼没有列出全部数据集的接口, 从用过的名称中选择或手动输入
  protected async resolveDatasetName(savedNames: string[], nameArg?: string): Promise<string> {
    const fromArg = nameArg?.trim()
    if (fromArg) return fromArg
    if (!isInteractive()) throw new BailianError('非交互环境下请指定数据集名称')

    if (savedNames.length === 0) return this.resolveRequiredText(undefined, '数据集名称', '参数')

    const fuse = new Fuse(savedNames, {threshold: 0.4})
    const selected = await inquirer.search<string>({
      message: '请选择或输入数据集名称:',
      source(term) {
        const keyword = term?.trim() ?? ''
        const matchedNames = keyword ? fuse.search(keyword).map((result) => result.item) : savedNames
        const choices = matchedNames.map((name) => ({name, value: name}))
        if (keyword && !savedNames.includes(keyword)) choices.unshift({name: `使用新名称: ${keyword}`, value: keyword})
        choices.push({name: '手动输入新数据集名称...', value: MANUAL_CHOICE})
        return choices
      },
    })
    if (selected !== MANUAL_CHOICE) return selected
    return this.resolveRequiredText(undefined, '数据集名称', '参数')
  }
}
