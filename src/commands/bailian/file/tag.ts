import * as inquirer from '@inquirer/prompts'
import {Args, Flags} from '@oclif/core'

import {BailianManager, splitCommaValues} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {BailianError} from '../../../lib/bailian/errors.js'
import {isInteractive} from '../../../lib/bailian/interactive.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianFileTag extends BailianCommand {
  static aliases = ['blf:tag']
  static args = {
    fileId: Args.string({description: '数据文件 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '设置百炼数据中心文件的标签 (覆盖原有标签, 接口不支持清空)'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> file_xxx -t 产品 -t 手册',
    '<%= config.bin %> <%= command.id %> file_xxx -t 产品,手册',
  ]
  static flags = {
    'category-id': Flags.string({char: 'c', description: '交互式选择文件时查询的类目 ID (未指定时交互式选择类目)'}),
    tags: Flags.string({
      char: 't',
      description: '标签 (可多次指定, 或用英文逗号分隔)',
      multiple: true,
      multipleNonGreedy: true,
    }),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianFileTag)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const file = await this.resolveFile(manager, workspaceId, {
      action: '打标签',
      categoryId: flags['category-id'],
      fileId: args.fileId,
    })
    const tags = await this.resolveTags(manager, workspaceId, file.id, flags.tags)

    await manager.updateFileTag(workspaceId, file.id, tags)
    this.log(`文件 ${file.id} 的标签已设置为: ${tags.join(', ')}`)
  }

  private async resolveTags(
    manager: BailianManager,
    workspaceId: string,
    fileId: string,
    tagFlags?: string[],
  ): Promise<string[]> {
    const fromFlags = splitCommaValues(tagFlags)
    if (fromFlags.length > 0) return fromFlags
    if (!isInteractive()) throw new BailianError('非交互环境下请通过 --tags 指定标签')

    const {tags: currentTags} = await manager.describeFile(workspaceId, fileId)
    const input = await inquirer.input({
      message: `当前标签: ${currentTags?.join(', ') || '无'}。请输入新标签 (逗号分隔, 覆盖原有):`,
      validate: (value) => splitCommaValues([value]).length > 0 || '标签不能为空',
    })
    return splitCommaValues([input])
  }
}
