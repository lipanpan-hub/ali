import Table from 'cli-table3'

import {getBailianSdk} from '../client/sdk.js'
import {BailianApi, type BodyBase} from './api.js'

export interface BailianParserType {
  displayName?: string
  parser?: string
}

export interface BailianParseSetting {
  fileType?: string
  parser?: string
  parserConfig?: {modelName?: string; modelPrompt?: string}
  parserDisplayName?: string
}

export interface ChangeParseSettingOptions {
  categoryId: string
  fileType: string
  modelName?: string
  modelPrompt?: string
  parser: string
}

interface ParserTypesBody extends BodyBase {
  data?: {parserList?: BailianParserType[]}
}

interface ParseSettingsBody extends BodyBase {
  data?: BailianParseSetting[]
}

export class ParserSettingManager extends BailianApi {
  async getParserTypes(workspaceId: string, fileType: string): Promise<BailianParserType[]> {
    const {GetAvailableParserTypesRequest} = getBailianSdk()
    const body = await this.call<ParserTypesBody>(`查询 ${fileType} 文件可用解析器`, () =>
      this.client.getAvailableParserTypes(workspaceId, new GetAvailableParserTypesRequest({fileType})),
    )
    return body.data?.parserList ?? []
  }

  async showParserTypes(workspaceId: string, fileType: string): Promise<void> {
    const parserTypes = await this.getParserTypes(workspaceId, fileType)
    if (parserTypes.length === 0) {
      console.log(`没有支持 ${fileType} 文件的解析器`)
      return
    }

    const table = new Table({head: ['解析器', '名称']})
    for (const parserType of parserTypes) {
      table.push([parserType.parser ?? '-', parserType.displayName ?? '-'])
    }

    console.log(table.toString())
  }

  async showSettings(workspaceId: string, categoryId: string): Promise<void> {
    const {GetParseSettingsRequest} = getBailianSdk()
    const body = await this.call<ParseSettingsBody>('查询类目解析设置', () =>
      this.client.getParseSettings(workspaceId, new GetParseSettingsRequest({categoryId})),
    )
    const settings = body.data ?? []
    if (settings.length === 0) {
      console.log('该类目没有解析设置')
      return
    }

    const table = new Table({head: ['文件类型', '解析器', '名称', '解析模型']})
    for (const setting of settings) {
      table.push([
        setting.fileType ?? '-',
        setting.parser ?? '-',
        setting.parserDisplayName ?? '-',
        setting.parserConfig?.modelName ?? '-',
      ])
    }

    console.log(table.toString())
  }

  async changeSetting(workspaceId: string, options: ChangeParseSettingOptions): Promise<void> {
    const {ChangeParseSettingRequest, ChangeParseSettingRequestParserConfig} = getBailianSdk()
    const parserConfig = options.modelName
      ? new ChangeParseSettingRequestParserConfig({modelName: options.modelName, modelPrompt: options.modelPrompt})
      : undefined
    const request = new ChangeParseSettingRequest({
      categoryId: options.categoryId,
      fileType: options.fileType,
      parser: options.parser,
      parserConfig,
    })
    await this.call<BodyBase>('修改类目解析设置', () => this.client.changeParseSetting(workspaceId, request))
  }
}
