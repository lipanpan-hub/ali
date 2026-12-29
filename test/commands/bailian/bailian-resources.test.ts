import {expect} from 'chai'
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

import BailianCategoryDel from '../../../src/commands/bailian/category/del.js'
import BailianDatasetDel from '../../../src/commands/bailian/dataset/del.js'
import BailianFileAdd from '../../../src/commands/bailian/file/add.js'
import BailianFileTag from '../../../src/commands/bailian/file/tag.js'
import BailianKbChunkDel from '../../../src/commands/bailian/kb/chunk-del.js'
import BailianKbChunkUpdate from '../../../src/commands/bailian/kb/chunk-update.js'
import {BailianManager} from '../../../src/lib/bailian/bailian.js'
import {ChunkManager} from '../../../src/lib/bailian/chunk.js'
import {DatasetNameStore} from '../../../src/lib/bailian/dataset-store.js'
import {DatasetManager} from '../../../src/lib/bailian/dataset.js'
import {ToolConfigManager} from '../../../src/lib/config/index.js'

const WORKSPACE_ID = 'llm-test'
const OCLIF_ROOT = process.cwd()
const SUCCESS_BODY = {body: {status: '200', success: true}}

type Method = (...args: unknown[]) => unknown

function createServiceWith<T extends object>(Service: new () => T, fakeClient: Record<string, Method>): T {
  const service = new Service()
  Object.assign(service, {client: fakeClient})
  return service
}

// 记录传给某个 SDK 方法的最后一个参数 (请求对象)
function recordRequests(requests: Array<Record<string, unknown>>): Method {
  return async (...args) => {
    const request = args.find((arg) => typeof arg === 'object') as object
    requests.push({...request})
    return SUCCESS_BODY
  }
}

describe('bailian 资源管理命令', () => {
  let configDir: string
  let restoreStubs: Array<() => void> = []

  function stubMethod(Service: {prototype: object}, methodName: string, stub: Method): void {
    const prototype = Service.prototype as Record<string, unknown>
    const original = prototype[methodName]
    restoreStubs.push(() => {
      prototype[methodName] = original
    })
    prototype[methodName] = stub
  }

  async function runNonInteractive(action: () => Promise<unknown>): Promise<void> {
    const originalIsTTY = process.stdin.isTTY
    process.stdin.isTTY = false
    try {
      await action()
    } finally {
      process.stdin.isTTY = originalIsTTY
    }
  }

  before(() => {
    configDir = mkdtempSync(join(tmpdir(), 'ali-bailian-resources-'))
    const configLines = [
      'current: default',
      'profiles:',
      '  - name: default',
      '    access_key_id: fake-id',
      '    access_key_secret: fake-secret',
      '    region_id: cn-beijing',
      '    site: china',
    ]
    writeFileSync(join(configDir, 'config.yml'), configLines.join('\n'))
    ToolConfigManager.setConfigDir(configDir)
  })

  after(() => {
    rmSync(configDir, {force: true, recursive: true})
  })

  afterEach(() => {
    for (const restore of restoreStubs) restore()
    restoreStubs = []
    process.exitCode = 0
  })

  // #region 切片
  const chunk = {chunkId: 'chunk_1', content: '原来的切片内容', docId: 'file_a', isEnabled: true}

  it('只停用切片时沿用原内容 (接口要求内容与启用状态都必传)', async () => {
    const requests: Array<Record<string, unknown>> = []
    const manager = createServiceWith(ChunkManager, {updateChunk: recordRequests(requests)})
    await manager.updateChunk(WORKSPACE_ID, 'kb1', chunk, {isEnabled: false})
    expect(requests[0]).to.include({content: '原来的切片内容', dataId: 'file_a', isDisplayedChunkContent: false})
  })

  it('删除超过 10 个切片时分批提交', async () => {
    const requests: Array<Record<string, unknown>> = []
    const manager = createServiceWith(ChunkManager, {deleteChunk: recordRequests(requests)})
    const chunkIds = Array.from({length: 23}, (_, index) => `chunk_${index}`)
    await manager.deleteChunks(WORKSPACE_ID, 'kb1', chunkIds)
    expect(requests.map((request) => (request.chunkIds as string[]).length)).to.deep.equal([10, 10, 3])
  })

  it('按切片 ID 查找时会翻页', async () => {
    const firstPage = Array.from({length: 100}, (_, index) => ({metadata: {_id: `chunk_${index}`}}))
    // eslint-disable-next-line camelcase
    const secondPage = [{metadata: {_id: 'chunk_target', content: '目标', doc_id: 'file_b'}}]
    const manager = createServiceWith(ChunkManager, {
      async listChunks(_workspaceId, request) {
        const {pageNum} = request as {pageNum: number}
        return {body: {data: {nodes: pageNum === 1 ? firstPage : secondPage, total: 101}, success: true}}
      },
    })
    const found = await manager.findChunk(WORKSPACE_ID, 'kb1', 'chunk_target')
    expect(found).to.include({content: '目标', docId: 'file_b', isEnabled: true})
  })

  it('chunk-update 非交互且没有修改项时, 不调用接口', async () => {
    let isUpdated = false
    stubMethod(ChunkManager, 'updateChunk', async () => {
      isUpdated = true
    })
    await runNonInteractive(() => BailianKbChunkUpdate.run(['-w', WORKSPACE_ID, 'kb1', 'chunk_1'], OCLIF_ROOT))
    expect(isUpdated).to.equal(false)
    expect(process.exitCode).to.equal(1)
  })

  // 实测: 接口返回成功但保留原标题
  it('chunk-update 传空标题时报错, 不假装清除成功', async () => {
    let isUpdated = false
    stubMethod(ChunkManager, 'findChunk', async () => chunk)
    stubMethod(ChunkManager, 'updateChunk', async () => {
      isUpdated = true
    })
    await BailianKbChunkUpdate.run(['-w', WORKSPACE_ID, 'kb1', 'chunk_1', '--title', ''], OCLIF_ROOT)
    expect(isUpdated).to.equal(false)
    expect(process.exitCode).to.equal(1)
  })

  it('chunk-del 的 -c 不会吞掉后面的知识库 ID', async () => {
    let received: unknown[] = []
    stubMethod(ChunkManager, 'deleteChunks', async (...args) => {
      received = args
    })
    await BailianKbChunkDel.run(['-w', WORKSPACE_ID, '-c', 'chunk_1,chunk_2', 'kb1', '--yes'], OCLIF_ROOT)
    expect(received).to.deep.equal([WORKSPACE_ID, 'kb1', ['chunk_1', 'chunk_2']])
  })
  // #endregion

  // #region 列表完整显示 ID
  // 实测长度的文件 ID
  const LONG_FILE_ID = 'file_5bfb1d8ddba84788bc8b327501dcf181_10761001'

  async function captureLogs(action: () => Promise<unknown>): Promise<string> {
    const originalLog = console.log
    const lines: string[] = []
    console.log = (...args: unknown[]) => {
      lines.push(args.join(' '))
    }

    try {
      await action()
    } finally {
      console.log = originalLog
    }

    return lines.join('\n')
  }

  it('file list 的表格不截断文件 ID 和解析状态', async () => {
    const file = {fileId: LONG_FILE_ID, fileName: 'a.txt', status: 'PARSE_SUCCESS'}
    const manager = createServiceWith(BailianManager, {
      listFile: async () => ({body: {data: {fileList: [file]}, success: true}}),
    })
    const output = await captureLogs(() => manager.listFiles(WORKSPACE_ID, {categoryId: 'cate_x'}))
    expect(output).to.contain(LONG_FILE_ID).and.to.contain('PARSE_SUCCESS')
  })

  it('kb docs 的表格不截断文档 ID', async () => {
    const document = {id: LONG_FILE_ID, name: 'a', status: 'FINISH'}
    const manager = createServiceWith(BailianManager, {
      listIndexDocuments: async () => ({body: {data: {documents: [document], totalCount: 1}, success: true}}),
    })
    const output = await captureLogs(() => manager.listIndexDocuments(WORKSPACE_ID, 'kb1'))
    expect(output).to.contain(LONG_FILE_ID)
  })
  // #endregion

  // #region Qwen VL 解析
  it('非交互上传选 Qwen VL 但没给提示词时, 上传前就报错', async () => {
    let isUploaded = false
    stubMethod(BailianManager, 'uploadFile', async () => {
      isUploaded = true
      return {fileId: 'file_x', fileName: 'a.png'}
    })
    const argv = ['-w', WORKSPACE_ID, '-c', 'cate_x', '--parser', 'DASH_QWEN_VL_PARSER', '--no-wait', 'a.png']
    await runNonInteractive(() => BailianFileAdd.run(argv, OCLIF_ROOT))
    expect(isUploaded).to.equal(false)
    expect(process.exitCode).to.equal(1)
  })
  // #endregion

  // #region 数据集
  const dataset = {connectorId: 'conn_1', connectorName: '旧名称', description: '旧描述'}

  it('只改数据集名称时沿用原描述 (接口要求两者都传)', async () => {
    const requests: Array<Record<string, unknown>> = []
    const manager = createServiceWith(DatasetManager, {updateConnector: recordRequests(requests)})
    await manager.updateDataset(WORKSPACE_ID, dataset, {name: '新名称'})
    expect(requests[0]).to.include({connectorName: '新名称', description: '旧描述'})
  })

  it('删除数据集后移除已保存的名称', async () => {
    const store = new DatasetNameStore(ToolConfigManager.resolve(), 'llm-dataset-del')
    store.add('保留库')
    store.add('旧名称')
    stubMethod(DatasetManager, 'getDataset', async () => dataset)
    stubMethod(DatasetManager, 'deleteDataset', async () => {})
    await BailianDatasetDel.run(['-w', 'llm-dataset-del', '旧名称', '--yes'], OCLIF_ROOT)
    expect(new DatasetNameStore(ToolConfigManager.resolve(), 'llm-dataset-del').list()).to.deep.equal(['保留库'])
  })
  // #endregion

  // #region 类目与文件
  it('category del 非交互且未指定 ID 时, 不会删除默认类目', async () => {
    let isDeleted = false
    stubMethod(BailianManager, 'deleteCategory', async () => {
      isDeleted = true
    })
    await runNonInteractive(() => BailianCategoryDel.run(['-w', WORKSPACE_ID, '--yes'], OCLIF_ROOT))
    expect(isDeleted).to.equal(false)
    expect(process.exitCode).to.equal(1)
  })

  it('file tag 支持多次指定和逗号分隔', async () => {
    let received: unknown[] = []
    stubMethod(BailianManager, 'updateFileTag', async (...args) => {
      received = args
    })
    await BailianFileTag.run(['-w', WORKSPACE_ID, '-t', 'a,b', '-t', 'c', 'file_x'], OCLIF_ROOT)
    expect(received).to.deep.equal([WORKSPACE_ID, 'file_x', ['a', 'b', 'c']])
  })

  it('OSS 导入按 10 个一批, 文件名取 Key 的最后一段', async () => {
    const batches: Array<Array<{fileName: string}>> = []
    const manager = createServiceWith(BailianManager, {
      async addFilesFromAuthorizedOss(_workspaceId, request) {
        batches.push((request as {fileDetails: Array<{fileName: string}>}).fileDetails)
        return SUCCESS_BODY
      },
    })
    const ossKeys = Array.from({length: 11}, (_, index) => `docs/sub/file${index}.pdf`)
    await manager.importOssFiles(WORKSPACE_ID, {bucketName: 'b', categoryId: 'cate_x', ossKeys, ossRegionId: 'cn-beijing'})
    expect(batches.map((batch) => batch.length)).to.deep.equal([10, 1])
    expect(batches[0][0].fileName).to.equal('file0.pdf')
  })
  // #endregion
})
