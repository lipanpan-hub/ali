import {Args, Flags} from '@oclif/core'

import {BailianManager, splitCommaValues} from '../../../lib/bailian/bailian.js'
import {BailianCommand} from '../../../lib/bailian/command.js'
import {BailianError} from '../../../lib/bailian/errors.js'
import {resolveParserOptions} from '../../../lib/bailian/interactive.js'
import {parserFlags} from '../../../lib/bailian/parser-flags.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

export default class BailianFileImportOss extends BailianCommand {
  static aliases = ['blf:oss']
  static args = {
    ossKeys: Args.string({description: 'OSS 对象 Key (可提供多个)', multiple: true, required: false}),
  }
  static description =
    '从 OSS 导入文件到百炼数据中心 (需先在百炼控制台授权 OSS, 并给 Bucket 添加标签 bailian-datahub-access=read)'
  static examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> docs/a.pdf docs/b.docx -b my-bucket --oss-region cn-hangzhou -c cate_xxx',
  ]
  static flags = {
    bucket: Flags.string({char: 'b', description: 'OSS Bucket 名称'}),
    'category-id': Flags.string({char: 'c', description: '目标类目 ID (未指定时交互式选择, 非交互使用默认类目)'}),
    'oss-region': Flags.string({default: 'cn-beijing', description: 'Bucket 所在地域'}),
    overwrite: Flags.boolean({default: false, description: '覆盖类目中 OSS Key 相同的文件'}),
    ...parserFlags,
    tags: Flags.string({
      char: 't',
      description: '导入文件的标签 (可多次指定, 或用英文逗号分隔)',
      multiple: true,
      multipleNonGreedy: true,
    }),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianFileImportOss)

    // #region 补齐导入参数
    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    const bucketName = await this.resolveRequiredText(flags.bucket, 'OSS Bucket 名称', '--bucket')
    const argKeys = [args.ossKeys ?? []].flat()
    const ossKeys = argKeys.length > 0
      ? argKeys
      : splitCommaValues([await this.resolveRequiredText(undefined, 'OSS 对象 Key (逗号分隔)', '位置参数')])
    const manager = new BailianManager()
    const categoryId = await this.resolveCategory(manager, workspaceId, flags['category-id'], '请选择导入的目标类目:')
    const parserOptions = await resolveParserOptions({
      parser: flags.parser,
      parserModel: flags['parser-model'],
      parserPrompt: flags['parser-prompt'],
    })
    const tags = splitCommaValues(flags.tags)
    // #endregion

    // #region 导入并输出结果
    const results = await manager.importOssFiles(workspaceId, {
      bucketName,
      categoryId,
      isOverwrite: flags.overwrite,
      ossKeys,
      ossRegionId: flags['oss-region'],
      ...parserOptions,
      tags: tags.length > 0 ? tags : undefined,
    })
    for (const result of results) {
      const detail = result.msg ? ` ${result.msg}` : ''
      this.log(`${result.ossKey ?? '-'} -> ${result.fileId ?? '-'} (${result.status ?? '-'})${detail}`)
    }

    const succeededCount = results.filter((result) => result.status === 'SUCCESS').length
    if (succeededCount < ossKeys.length) {
      throw new BailianError(`共 ${ossKeys.length} 个文件, 仅 ${succeededCount} 个导入成功`)
    }
    // #endregion
  }
}
