import {existsSync, readFileSync} from 'node:fs'

import {Command} from '@oclif/core'

import {ToolConfigManager} from '../../lib/config/index.js'

export default class ConfigLs extends Command {
  static aliases = ['cf:ls', 'cf:show']
  static description = '列出所有的配置'
  static examples = ['<%= config.bin %> <%= command.id %>']

  public async run(): Promise<void> {
    const configManager = ToolConfigManager.fromConfigDir(this.config.configDir)
    const configPath = configManager.getConfigPath()

    this.log(`配置文件路径: ${configPath}`)

    if (!existsSync(configPath)) {
      this.log('配置文件不存在, 请使用 ali config set 命令生成配置文件。')
      return
    }

    // 直接读取原始 YAML 文本打印，保留原始格式; 先校验结构，坏配置给出明确报错而不是静默吞掉
    configManager.readConfig()
    this.log(readFileSync(configPath, 'utf8'))
  }
}