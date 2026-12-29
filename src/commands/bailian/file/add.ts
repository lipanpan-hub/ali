import {Args, Flags} from '@oclif/core'

import {BailianManager} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {BailianError} from '../../../lib/bailian/errors.js'
import {isInteractive, pickLocalFiles, resolveParserOptions, resolveWait} from '../../../lib/bailian/interactive.js'
import {parserFlags} from '../../../lib/bailian/parser-flags.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianFileAdd extends BailianCommand {
  static aliases = ['blf:up']
  static args = {
    paths: Args.string({description: '本地文件路径 (可提供多个)', multiple: true, required: false}),
  }
  static description = '上传本地文件到百炼数据中心 (默认等待解析完成, 输出文件 ID)'
  static examples = [
    '<%= config.bin %> <%= command.id %> ./docs/product.pdf',
    '<%= config.bin %> <%= command.id %> ./a.pdf ./b.docx -c cate_xxx',
    '<%= config.bin %> <%= command.id %> ./scan.png --parser DASH_QWEN_VL_PARSER --parser-model qwen-vl-max',
  ]
  static flags = {
    'category-id': Flags.string({char: 'c', description: '目标类目 ID (未指定时交互式选择, 非交互使用默认类目)'}),
    'no-wait': Flags.boolean({description: '上传后不等待文件解析完成 (未指定时交互式询问)'}),
    ...parserFlags,
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianFileAdd)

    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const paths = await this.resolvePaths(args.paths)
    const manager = new BailianManager()
    const categoryId = await this.resolveCategory(
      manager,
      workspaceId,
      flags['category-id'],
      '请选择上传文件归属的数据中心类目:',
    )
    const parserOptions = await resolveParserOptions({
      parser: flags.parser,
      parserModel: flags['parser-model'],
      parserPrompt: flags['parser-prompt'],
    })
    const waitForParse = await resolveWait(flags['no-wait'], '上传后等待文件解析完成?')

    // #region 逐个上传, 单个文件失败不影响其余文件
    let failedCount = 0
    for (const filePath of paths) {
      try {
        const uploaded = await manager.uploadFile(workspaceId, filePath, {
          categoryId,
          ...parserOptions,
          waitForParse,
        })
        this.log(`${filePath} -> ${uploaded.fileId} (${uploaded.status ?? '-'})`)
      } catch (error) {
        failedCount++
        this.logToStderr(`上传失败: ${filePath}\n${(error as Error).message}`)
      }
    }
    // #endregion

    if (paths.length > 1) {
      this.log(`共 ${paths.length} 个文件, 成功 ${paths.length - failedCount} 个, 失败 ${failedCount} 个`)
    }

    if (failedCount > 0) process.exitCode = 1
  }

  private async resolvePaths(argPaths: string | string[] = []): Promise<string[]> {
    const flagPaths = [argPaths].flat().filter(Boolean)
    if (flagPaths.length > 0) return flagPaths
    if (!isInteractive()) throw new BailianError('请提供要上传的文件路径')

    return pickLocalFiles('请选择要上传到百炼数据中心的本地文件')
  }
}
