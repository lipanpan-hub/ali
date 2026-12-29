import {Flags} from '@oclif/core'

const PARSER_OPTIONS = [
  'AUTO_SELECT',
  'DOCMIND',
  'DOCMIND_DIGITAL',
  'DOCMIND_LLM_VERSION',
  'DASH_QWEN_VL_PARSER',
  'DOCMIND_LLM_VERSION_MEDIA',
]

// 上传本地文件的命令共用的解析器参数
export const parserFlags = {
  parser: Flags.string({default: 'AUTO_SELECT', description: '上传本地文件时使用的解析器', options: PARSER_OPTIONS}),
  'parser-model': Flags.string({description: 'Qwen VL 解析模型 (仅 DASH_QWEN_VL_PARSER 生效, 默认 qwen-vl-max)'}),
  'parser-prompt': Flags.string({description: 'Qwen VL 解析提示词 (仅 DASH_QWEN_VL_PARSER 生效)'}),
}
