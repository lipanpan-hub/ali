import {Args} from '@oclif/core'

import {BailianCommand} from '../../../lib/bailian/command.js'
import {ParserSettingManager} from '../../../lib/bailian/parser-setting.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianParserList extends BailianCommand {
  static aliases = ['blp:ls']
  static args = {
    fileType: Args.string({description: '文件扩展名, 例如 pdf', required: false}),
  }
  static description = '查询某类文件可用的百炼解析器'
  static examples = ['<%= config.bin %> <%= command.id %> pdf', '<%= config.bin %> <%= command.id %> png']
  static flags = {
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianParserList)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const fileType = await this.resolveRequiredText(args.fileType, '文件扩展名', '位置参数')
    await new ParserSettingManager().showParserTypes(workspaceId, fileType.replace(/^\./, '').toLowerCase())
  }
}
