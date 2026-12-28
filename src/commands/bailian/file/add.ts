import * as inquirer from '@inquirer/prompts'
import {Args, Flags} from '@oclif/core'

import {BaseCommand} from '../../../lib/base-command.js'
import {BailianManager} from '../../../lib/bailian/bailian.js'
import {resolveWorkspaceId, workspaceIdFlag} from '../../../lib/bailian/workspace.js'

const PARSER_OPTIONS = ['AUTO_SELECT', 'DOCMIND', 'DOCMIND_DIGITAL', 'DOCMIND_LLM_VERSION', 'DASH_QWEN_VL_PARSER', 'DOCMIND_LLM_VERSION_MEDIA']

export default class BailianFileAdd extends BaseCommand {
  static aliases = ['bailian:file:up']
  static args = {
    paths: Args.string({description: '本地文件路径 (可提供多个)', multiple: true, required: false}),
  }
  static description = '上传本地文件到百炼数据中心 (默认等待解析完成, 输出文件 ID)'
  static examples = [
    '<%= config.bin %> <%= command.id %> ./docs/product.pdf',
    '<%= config.bin %> <%= command.id %> ./a.pdf ./b.docx -c cate_xxx',
  ]
  static flags = {
    'category-id': Flags.string({char: 'c', default: 'default', description: '目标类目 ID (默认 default)'}),
    'no-wait': Flags.boolean({default: false, description: '上传后不等待文件解析完成'}),
    parser: Flags.string({default: 'AUTO_SELECT', description: '文件解析器', options: PARSER_OPTIONS}),
    'workspace-id': workspaceIdFlag,
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(BailianFileAdd)
    const workspaceId = await resolveWorkspaceId(flags['workspace-id'])
    if (!workspaceId) return

    let paths = args.paths ?? []
    if (paths.length === 0) {
      if (!process.stdin.isTTY) {
        this.log('请提供要上传的文件路径')
        return
      }

      const raw = (
        await inquirer.input({
          message: '请输入本地文件路径 (多个路径用英文逗号分隔):',
          validate: (value) => value.trim().length > 0 || '文件路径不能为空',
        })
      ).trim()
      paths = raw
        .split(',')
        .map((path) => path.trim())
        .filter(Boolean)
    }

    if (paths.length === 0) return

    const manager = new BailianManager()
    let failed = 0
    for (const filePath of paths) {
      const uploaded = await manager.uploadFile(workspaceId, filePath, {
        categoryId: flags['category-id'],
        parser: flags.parser,
        waitForParse: !flags['no-wait'],
      })
      if (!uploaded) {
        failed++
        this.log(`上传失败: ${filePath}`)
        continue
      }

      this.log(`${filePath} -> ${uploaded.fileId} (${uploaded.status ?? '-'})`)
    }

    if (paths.length > 1) {
      this.log(`共 ${paths.length} 个文件, 成功 ${paths.length - failed} 个, 失败 ${failed} 个`)
    }
  }
}