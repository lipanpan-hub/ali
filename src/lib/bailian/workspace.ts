import * as inquirer from '@inquirer/prompts'
import {Flags} from '@oclif/core'

import {ToolConfigManager} from '../config/index.js'
import {BailianError} from './errors.js'

export const workspaceIdFlag = Flags.string({
  char: 'w',
  description: '百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)',
})

/**
 * 解析百炼业务空间 ID。
 *
 * 优先级: 命令行 --workspace-id > 环境变量 BAILIAN_WORKSPACE_ID > 当前配置档案 >
 * 交互式输入(交互模式下询问是否保存到当前配置档案)。
 */
export async function resolveWorkspaceId(flagValue?: string): Promise<string> {
  const fromFlag = flagValue?.trim()
  if (fromFlag) return fromFlag

  const fromEnv = process.env.BAILIAN_WORKSPACE_ID?.trim()
  if (fromEnv) return fromEnv

  const configManager = ToolConfigManager.resolve()
  const saved = configManager.getCurrentProfile()?.bailian_workspace_id?.trim()
  if (saved) return saved

  if (!process.stdin.isTTY) {
    throw new BailianError('缺少百炼业务空间 ID, 请通过 --workspace-id 指定, 或设置环境变量 BAILIAN_WORKSPACE_ID。')
  }

  const input = (
    await inquirer.input({
      message: '请输入百炼业务空间 ID (可在百炼控制台业务空间管理页面查看):',
      validate: (value) => value.trim().length > 0 || '业务空间 ID 不能为空',
    })
  ).trim()
  const save = await inquirer.confirm({default: true, message: '是否将业务空间 ID 保存到当前配置档案?'})
  if (save) {
    const ok = configManager.updateCurrentProfile({bailian_workspace_id: input}) // eslint-disable-line camelcase
    console.log(ok ? '业务空间 ID 已保存到配置' : '当前没有可用的配置档案, 业务空间 ID 未保存')
  }

  return input
}