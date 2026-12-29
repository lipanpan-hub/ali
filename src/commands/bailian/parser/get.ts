import {Args} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {ParserSettingManager} from '../../../lib/bailian/parser-setting.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianParserGet extends BailianCommand {
  static aliases = ['blp:get']
  static args = {
    categoryId: Args.string({description: '类目 ID (未指定时交互式选择, 非交互查询默认类目)', required: false}),
  }
  static description = '查看百炼类目的解析设置'
  static examples = ['<%= config.bin %> <%= command.id %>', '<%= config.bin %> <%= command.id %> cate_xxx']
  static flags = {
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianParserGet)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const manager = new BailianManager()
    const selectedId = await this.resolveCategory(manager, workspaceId, args.categoryId)
    const categoryId = await manager.resolveCategoryId(workspaceId, selectedId)
    await new ParserSettingManager().showSettings(workspaceId, categoryId)
  }
}
