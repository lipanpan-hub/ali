import {readdirSync, statSync} from 'node:fs'
import {join} from 'node:path'

import {BailianError} from './errors.js'
import {DEFAULT_QWEN_VL_MODEL, PARSER_OPTIONS, QWEN_VL_PARSER} from './parser-flags.js'

// 交互式选择中代表 "手动输入" 的哨兵值
export const MANUAL_CHOICE = '__manual__'

const MAX_SCAN_FILES = 500
const SKIPPED_DIRS = new Set(['node_modules'])

const PARSER_DESCRIPTIONS: Record<string, string> = {
  AUTO_SELECT: '自动选择解析器 (默认)',
  DASH_QWEN_VL_PARSER: '通义千问 VL 视觉解析 (需填写提示词, 可指定模型)',
  DOCMIND: '文档智能解析',
  DOCMIND_DIGITAL: '文档智能解析 (数字版)',
  DOCMIND_LLM_VERSION: '文档智能解析 (LLM 版)',
  DOCMIND_LLM_VERSION_MEDIA: '文档智能解析 (LLM 媒体版)',
}

let inquirerModule: typeof import('@inquirer/prompts') | undefined
export async function getInquirer(): Promise<typeof import('@inquirer/prompts')> {
  inquirerModule ??= await import('@inquirer/prompts')
  return inquirerModule
}

export function isInteractive(): boolean {
  return Boolean(process.stdin.isTTY)
}

/**
 * 扫描当前目录下的文件 (跳过隐藏文件/目录与 node_modules), 返回相对路径。
 */
export function scanLocalFiles(dir: string, basePath = '', results: string[] = []): string[] {
  if (results.length >= MAX_SCAN_FILES) return results

  let entries: string[]
  try {
    entries = readdirSync(dir)
  } catch {
    return results
  }

  for (const entry of entries) {
    if (results.length >= MAX_SCAN_FILES) break
    if (entry.startsWith('.') || SKIPPED_DIRS.has(entry)) continue

    const fullPath = join(dir, entry)
    const relativePath = basePath ? join(basePath, entry) : entry
    let stat
    try {
      stat = statSync(fullPath)
    } catch {
      continue
    }

    if (stat.isFile()) {
      results.push(relativePath.replaceAll('\\', '/'))
    } else if (stat.isDirectory()) {
      scanLocalFiles(fullPath, relativePath, results)
    }
  }

  return results
}

/**
 * 手动输入本地文件路径 (逗号分隔), 校验每个路径都存在且是文件。
 */
export async function inputFilePaths(message = '请输入本地文件路径 (多个路径用英文逗号分隔):'): Promise<string[]> {
  const inquirer = await getInquirer()
  const raw = await inquirer.input({
    message,
    validate(value) {
      const paths = splitPaths(value)
      if (paths.length === 0) return '文件路径不能为空'
      for (const filePath of paths) {
        const stat = statSync(filePath, {throwIfNoEntry: false})
        if (!stat) return `文件不存在: ${filePath}`
        if (!stat.isFile()) return `路径不是文件: ${filePath}`
      }

      return true
    },
  })
  return splitPaths(raw)
}

function splitPaths(raw: string): string[] {
  return raw
    .split(',')
    .map((path) => path.trim())
    .filter(Boolean)
}

/**
 * 交互式选择本地文件: 勾选当前目录扫描到的文件, 也可切换为手动输入路径。
 */
export async function pickLocalFiles(message = '请选择要上传的本地文件'): Promise<string[]> {
  if (!isInteractive()) throw new BailianError('非交互环境下请通过参数指定本地文件路径')

  const files = scanLocalFiles(process.cwd())
  const inquirer = await getInquirer()
  if (files.length === 0) {
    return inputFilePaths('当前目录下没有可扫描的文件, 请输入本地文件路径 (多个用英文逗号分隔):')
  }

  const selected = await inquirer.checkbox({
    choices: [
      ...files.map((file) => ({name: file, value: file})),
      {name: '手动输入其他文件路径...', value: MANUAL_CHOICE},
    ],
    message: `${message} (空格勾选, 回车确认):`,
    pageSize: 15,
    required: true,
  })

  const picked = selected
    .filter((value) => value !== MANUAL_CHOICE)
    .map((file) => join(process.cwd(), file))
  if (!selected.includes(MANUAL_CHOICE)) return picked

  const typed = await inputFilePaths()
  return [...picked, ...typed]
}

export interface ParserOptionInput {
  parser?: string
  parserModel?: string
  parserPrompt?: string
}

/**
 * 交互式补齐文件的解析参数。
 * 非交互环境原样返回, 由 BailianManager 使用默认解析器 AUTO_SELECT。
 * 接口要求 Qwen VL 解析必须带提示词, 缺少时在上传前报错。
 */
export async function resolveParserOptions(input: ParserOptionInput): Promise<ParserOptionInput> {
  if (!isInteractive()) {
    const isMissingPrompt = (input.parser === QWEN_VL_PARSER) && !input.parserPrompt?.trim()
    if (isMissingPrompt) throw new BailianError(`解析器 ${QWEN_VL_PARSER} 要求提示词, 请通过 --parser-prompt 指定`)
    return input
  }

  const {parserModel, parserPrompt} = input
  let {parser} = input
  const inquirer = await getInquirer()

  if (!parser) {
    parser = await inquirer.select({
      choices: PARSER_OPTIONS.map((option) => ({
        description: PARSER_DESCRIPTIONS[option],
        name: option,
        value: option,
      })),
      default: 'AUTO_SELECT',
      message: '请选择文件解析器:',
    })
  }

  if (parser !== QWEN_VL_PARSER) return {parser, parserModel, parserPrompt}

  const model =
    parserModel ??
    (
      await inquirer.input({
        default: DEFAULT_QWEN_VL_MODEL,
        message: '请输入 Qwen VL 解析模型:',
        validate: (value) => value.trim().length > 0 || '解析模型不能为空',
      })
    ).trim()
  const prompt =
    parserPrompt?.trim() ||
    (
      await inquirer.input({
        message: '请输入 Qwen VL 解析提示词:',
        validate: (value) => value.trim().length > 0 || '解析提示词不能为空',
      })
    ).trim()
  return {parser, parserModel: model, parserPrompt: prompt}
}

/**
 * 交互式输入整数, 留空返回 undefined (使用服务端默认值)。
 */
export async function promptNumber(
  message: string,
  options: {defaultValue?: string; max?: number; min?: number} = {},
): Promise<number | undefined> {
  const inquirer = await getInquirer()
  const raw = await inquirer.input({
    default: options.defaultValue,
    message,
    validate(value) {
      const text = value.trim()
      if (!text) return true
      const num = Number(text)
      if (!Number.isInteger(num)) return '请输入整数'
      if (options.min !== undefined && num < options.min) return `不能小于 ${options.min}`
      if (options.max !== undefined && num > options.max) return `不能大于 ${options.max}`
      return true
    },
  })
  const text = raw.trim()
  return text ? Number(text) : undefined
}

/**
 * 交互式询问是否等待异步任务完成。
 * noWaitFlag 显式指定时直接取反; 非交互环境返回默认值。
 */
export async function resolveWait(noWaitFlag: boolean | undefined, message: string, defaultWait = true): Promise<boolean> {
  if (noWaitFlag !== undefined) return !noWaitFlag
  if (!isInteractive()) return defaultWait

  const inquirer = await getInquirer()
  return inquirer.confirm({default: defaultWait, message})
}