import {join} from 'node:path'

import type {Profile} from './types.js'

import {ConfigManager} from './config-manager.js'

/**
 * 本项目专属配置管理器。
 *
 * 继承通用 {@link ConfigManager} 复用 YAML 读写与多档案编排能力(门面模式),
 * 并实现模板方法 createDefaultProfile 提供本项目的默认档案。
 */
export class ToolConfigManager extends ConfigManager<Profile> {
  // 进程级默认配置目录: 由 oclif init hook 注入, 供拿不到 Command.this.config 的 lib 模块使用
  private static configDir: string | undefined

  /**
   * 基于配置目录构造管理器, 自动拼接 config.yml 文件名。
   *
   * @param configDir - 配置目录(通常为 oclif 的 this.config.configDir)
   */
  static fromConfigDir(configDir: string): ToolConfigManager {
    return new ToolConfigManager(join(configDir, 'config.yml'))
  }

  /**
   * 基于 init hook 注入的默认配置目录构造管理器, 供 lib 模块读取配置。
   *
   * @returns 配置管理器实例
   * @throws 当配置目录尚未通过 setConfigDir 注入时抛出
   */
  static resolve(): ToolConfigManager {
    if (!ToolConfigManager.configDir) {
      throw new Error('配置目录尚未初始化, 请确认 oclif init hook 已执行')
    }

    return ToolConfigManager.fromConfigDir(ToolConfigManager.configDir)
  }

  /**
   * 由 oclif init hook 注入 oclif 特有的配置目录。
   *
   * @param configDir - oclif 的 `this.config.configDir`
   */
  static setConfigDir(configDir: string): void {
    ToolConfigManager.configDir = configDir
  }

  /**
   * 局部更新当前激活档案的字段。
   *
   * @param updates - 需要合并到当前档案的部分字段
   * @returns 更新成功返回 `true`; 若无配置、未设置当前档案或未找到档案则返回 `false`
   */
  updateCurrentProfile(updates: Partial<Profile>): boolean {
    const profile = this.getCurrentProfile()
    if (!profile) return false

    this.upsertProfile({...profile, ...updates})
    return true
  }

  // 模板方法实现: 供基类 ensureConfig 调用, 提供本项目默认档案(凭据留空, 由 config set 填写)
  protected createDefaultProfile(): Profile {
    /* eslint-disable camelcase */
    return {
      access_key_id: '',
      access_key_secret: '',
      language: 'en',
      mode: 'AK',
      name: 'default',
      output_format: 'json',
      region_id: 'cn-hangzhou',
      site: 'china',
    }
    /* eslint-enable camelcase */
  }
}