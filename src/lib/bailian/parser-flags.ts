import {Flags} from '@oclif/core'

export const PARSER_OPTIONS = [
  'AUTO_SELECT',
  'DOCMIND',
  'DOCMIND_DIGITAL',
  'DOCMIND_LLM_VERSION',
  'DASH_QWEN_VL_PARSER',
  'DOCMIND_LLM_VERSION_MEDIA',
]

export const QWEN_VL_PARSER = 'DASH_QWEN_VL_PARSER'

// 上传本地文件的命令共用的解析器参数
// 不设置 default: 交互模式下由 resolveParserOptions 提示选择, 非交互由 Manager 兜底 AUTO_SELECT
export const parserFlags = {
  parser: Flags.string({
    description: '上传本地文件时使用的解析器 (未指定时交互式选择, 非交互默认 AUTO_SELECT)',
    options: PARSER_OPTIONS,
  }),
  'parser-model': Flags.string({description: 'Qwen VL 解析模型 (仅 DASH_QWEN_VL_PARSER 生效, 默认 qwen-vl-max)'}),
  'parser-prompt': Flags.string({description: 'Qwen VL 解析提示词 (仅 DASH_QWEN_VL_PARSER 生效)'}),
}