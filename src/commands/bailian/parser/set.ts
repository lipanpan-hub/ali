import * as inquirer from '@inquirer/prompts'
import {Args, Flags} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {BailianError} from '../../../lib/bailian/errors.js'
import {isInteractive} from '../../../lib/bailian/interactive.js'
import {DEFAULT_QWEN_VL_MODEL, QWEN_VL_PARSER} from '../../../lib/bailian/parser-flags.js'
import {ParserSettingManager} from '../../../lib/bailian/parser-setting.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianParserSet extends BailianCommand {
  static aliases = ['blp:set']
  static args = {
    categoryId: Args.string({description: '类目 ID (可选, 不提供则交互式选择)', required: false}),
  }
  static description = '修改百炼类目下某类文件使用的解析器'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> cate_xxx -t pdf --parser DOCMIND_LLM_VERSION',
    '<%= config.bin %> <%= command.id %> cate_xxx -t png --parser DASH_QWEN_VL_PARSER --parser-prompt "描述图片内容"',
  ]
  static flags = {
    'file-type': Flags.string({char: 't', description: '文件扩展名, 例如 pdf'}),
    parser: Flags.string({description: '解析器 (可用值见 bailian parser list)'}),
    'parser-model': Flags.string({description: `Qwen VL 解析模型 (默认 ${DEFAULT_QWEN_VL_MODEL})`}),
    'parser-prompt': Flags.string({description: 'Qwen VL 解析提示词 (使用 Qwen VL 时必填)'}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianParserSet)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const categoryId = await this.resolveCategory(new BailianManager(), workspaceId, args.categoryId)
    if (!categoryId) throw new BailianError('非交互环境下请通过参数指定类目 ID')

    const fileType = await this.resolveRequiredText(flags['file-type'], '文件扩展名', '--file-type')
    const settingManager = new ParserSettingManager()
    const parser = await this.resolveParser(settingManager, workspaceId, fileType, flags.parser)

    // #region Qwen VL 需要模型和提示词
    let modelName: string | undefined
    let modelPrompt: string | undefined
    if (parser === QWEN_VL_PARSER) {
      modelName = flags['parser-model'] ?? DEFAULT_QWEN_VL_MODEL
      modelPrompt = await this.resolveRequiredText(flags['parser-prompt'], '解析提示词', '--parser-prompt')
    }
    // #endregion

    await settingManager.changeSetting(workspaceId, {categoryId, fileType, modelName, modelPrompt, parser})
    this.log(`类目 ${categoryId} 的 ${fileType} 文件解析器已设置为 ${parser}`)
  }

  private async resolveParser(
    settingManager: ParserSettingManager,
    workspaceId: string,
    fileType: string,
    parserFlag?: string,
  ): Promise<string> {
    if (parserFlag) return parserFlag
    if (!isInteractive()) throw new BailianError('非交互环境下请通过 --parser 指定解析器')

    const parserTypes = await settingManager.getParserTypes(workspaceId, fileType)
    if (parserTypes.length === 0) throw new BailianError(`没有支持 ${fileType} 文件的解析器`)
    return inquirer.select({
      choices: parserTypes.map((item) => ({name: `${item.displayName ?? '-'} (${item.parser})`, value: item.parser ?? ''})),
      message: '请选择解析器:',
    })
  }
}
