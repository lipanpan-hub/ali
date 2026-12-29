import {getBailianSdk} from '../client/sdk.js'
import {BailianApi, type BodyBase} from './api.js'
import {BailianError} from './errors.js'

export interface BailianDataset {
  connectorId: string
  connectorName: string
  description: string
}

interface DatasetBody extends BodyBase {
  data?: {connectorId?: string; connectorName?: string; description?: string}
}

// 百炼控制台称 "数据集", OpenAPI 称 Connector
export class DatasetManager extends BailianApi {
  async getDataset(workspaceId: string, datasetName: string): Promise<BailianDataset> {
    const {GetConnectorRequest} = getBailianSdk()
    const body = await this.call<DatasetBody>(`查询数据集 "${datasetName}" `, () =>
      this.client.getConnector(workspaceId, new GetConnectorRequest({connectorName: datasetName})),
    )
    const connectorId = body.data?.connectorId
    if (!connectorId) throw new BailianError(`未找到数据集: ${datasetName}`)
    return {
      connectorId,
      connectorName: body.data?.connectorName ?? datasetName,
      description: body.data?.description ?? '',
    }
  }

  async addDataset(workspaceId: string, dataset: {description: string; name: string}): Promise<string> {
    const {AddConnectorRequest, AddConnectorRequestFileConnectorConfig} = getBailianSdk()
    const request = new AddConnectorRequest({
      connectorName: dataset.name,
      connectorType: 'FILE',
      description: dataset.description,
      fileConnectorConfig: new AddConnectorRequestFileConnectorConfig({storageType: 'OSS_PLATFORM'}),
    })
    const body = await this.call<DatasetBody>('创建数据集', () => this.client.addConnector(workspaceId, request))
    const connectorId = body.data?.connectorId
    if (!connectorId) throw new BailianError('创建数据集失败: 接口未返回数据集 ID')
    return connectorId
  }

  // 接口要求名称与描述同时传, 未修改的项沿用原值
  async updateDataset(
    workspaceId: string,
    dataset: BailianDataset,
    changes: {description?: string; name?: string},
  ): Promise<void> {
    const {UpdateConnectorRequest} = getBailianSdk()
    const request = new UpdateConnectorRequest({
      connectorName: changes.name ?? dataset.connectorName,
      description: changes.description ?? dataset.description,
    })
    await this.call<BodyBase>('修改数据集', () =>
      this.client.updateConnector(workspaceId, dataset.connectorId, request),
    )
  }

  async deleteDataset(workspaceId: string, connectorId: string): Promise<void> {
    const {DeleteConnectorRequest} = getBailianSdk()
    await this.call<BodyBase>('删除数据集', () =>
      this.client.deleteConnector(connectorId, workspaceId, new DeleteConnectorRequest({})),
    )
  }
}
