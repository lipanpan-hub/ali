import {expect} from 'chai'
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

import BailianCategoryList from '../../../src/commands/bailian/category/list.js'
import BailianKbAddDocs from '../../../src/commands/bailian/kb/add-docs.js'
import BailianKbDocDel from '../../../src/commands/bailian/kb/doc-del.js'
import BailianKbList from '../../../src/commands/bailian/kb/list.js'
import {BailianManager} from '../../../src/lib/bailian/bailian.js'
import {DatasetNameStore} from '../../../src/lib/bailian/dataset-store.js'
import {BailianError} from '../../../src/lib/bailian/errors.js'
import {ToolConfigManager} from '../../../src/lib/config/index.js'

const WORKSPACE_ID = 'llm-test'
const OCLIF_ROOT = process.cwd()
// 实测的百炼无权限响应: HTTP 200, 且没有 success 字段
const NO_PERMISSION_BODY = {code: 'Index.NoWorkspacePermissions', message: 'No workspace permissions', status: '403'}

type FakeClient = Record<string, (...args: unknown[]) => Promise<{body: unknown}>>

function createManagerWith(fakeClient: FakeClient): BailianManager {
  const manager = new BailianManager()
  Object.assign(manager, {client: fakeClient})
  return manager
}

async function catchError(promise: Promise<unknown>): Promise<Error | undefined> {
  try {
    await promise
    return undefined
  } catch (error) {
    return error as Error
  }
}

describe('bailian', () => {
  let configDir: string
  const originalMethods = new Map<string, unknown>()
  const prototype = BailianManager.prototype as unknown as Record<string, unknown>

  function stubMethod(methodName: string, stub: (...args: unknown[]) => unknown): void {
    originalMethods.set(methodName, prototype[methodName])
    prototype[methodName] = stub
  }

  before(() => {
    configDir = mkdtempSync(join(tmpdir(), 'ali-bailian-'))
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
    for (const [methodName, original] of originalMethods) prototype[methodName] = original
    originalMethods.clear()
    process.exitCode = 0
  })

  // #region 接口错误处理
  it('无权限响应不能被当成空知识库列表', async () => {
    const manager = createManagerWith({listIndices: async () => ({body: NO_PERMISSION_BODY})})
    const error = await catchError(manager.getIndices(WORKSPACE_ID))
    expect(error?.message).to.contain('Index.NoWorkspacePermissions')
    expect(error?.message).to.contain('AliyunBailianDataFullAccess')
  })

  it('success=false 时文件列表抛错', async () => {
    const body = {code: 'NOT AUTHORIZED', message: 'Access denied', status: '401', success: false}
    const manager = createManagerWith({listFile: async () => ({body})})
    const error = await catchError(manager.getFiles(WORKSPACE_ID, {categoryId: 'cate_x'}))
    expect(error?.message).to.contain('Access denied')
  })

  it('上传目录时给出可读错误', async () => {
    const error = await catchError(createManagerWith({}).uploadFile(WORKSPACE_ID, configDir))
    expect(error?.message).to.contain('不是文件')
  })

  it('索引任务完成但有文档导入失败时抛错', async () => {
    const data = {documents: [{docId: 'file_bad', status: 'INSERT_ERROR'}], status: 'COMPLETED'}
    const manager = createManagerWith({getIndexJobStatus: async () => ({body: {data, success: true}})})
    const error = await catchError(manager.waitIndexJob(WORKSPACE_ID, 'kb1', 'job1'))
    expect(error?.message).to.contain('1 个文档')
  })
  // #endregion

  // #region 默认类目解析
  const defaultCategoryBody = {
    data: {
      categoryList: [
        {categoryId: 'cate_other', isDefault: false},
        {categoryId: 'cate_real_default', isDefault: true},
      ],
      hasNext: false,
    },
    success: true,
  }

  function createCategoryRecorder(): {manager: BailianManager; usedCategoryIds: unknown[]} {
    const usedCategoryIds: unknown[] = []
    const manager = createManagerWith({
      async applyFileUploadLease(categoryId) {
        usedCategoryIds.push(categoryId)
        return {body: NO_PERMISSION_BODY}
      },
      listCategory: async () => ({body: defaultCategoryBody}),
      async listFile(_workspaceId, request) {
        usedCategoryIds.push((request as {categoryId: string}).categoryId)
        return {body: {data: {fileList: []}, success: true}}
      },
    })
    return {manager, usedCategoryIds}
  }

  it('未指定类目或传 default 时, 查询默认类目的真实 ID', async () => {
    const {manager, usedCategoryIds} = createCategoryRecorder()
    await manager.getFiles(WORKSPACE_ID)
    await manager.getFiles(WORKSPACE_ID, {categoryId: 'default'})
    expect(usedCategoryIds).to.deep.equal(['cate_real_default', 'cate_real_default'])
  })

  it('显式指定的类目 ID 原样使用', async () => {
    const {manager, usedCategoryIds} = createCategoryRecorder()
    await manager.getFiles(WORKSPACE_ID, {categoryId: 'cate_other'})
    expect(usedCategoryIds).to.deep.equal(['cate_other'])
  })

  it('上传文件未指定类目时, 使用默认类目的真实 ID', async () => {
    const {manager, usedCategoryIds} = createCategoryRecorder()
    const filePath = join(configDir, 'upload.txt')
    writeFileSync(filePath, 'content')
    await catchError(manager.uploadFile(WORKSPACE_ID, filePath))
    expect(usedCategoryIds).to.deep.equal(['cate_real_default'])
  })

  it('找不到默认类目时提示用 -c 指定', async () => {
    const body = {data: {categoryList: [], hasNext: false}, success: true}
    const manager = createManagerWith({listCategory: async () => ({body})})
    const error = await catchError(manager.getFiles(WORKSPACE_ID))
    expect(error?.message).to.contain('-c')
  })
  // #endregion

  // #region 按数据集名称查类目
  const CATEGORY_ID = 'cate_246815921cdf433ca5b4aff9c7d7ce7e_10761001'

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

  it('按数据集名称和类目名称查询, 翻页并完整显示类目 ID', async () => {
    const categoryRequests: Record<string, unknown>[] = []
    const manager = createManagerWith({
      async getConnector(_workspaceId, request) {
        const {connectorName} = request as {connectorName: string}
        return {body: {data: {connectorId: `id_of_${connectorName}`}, success: true}}
      },
      async listCategory(_workspaceId, request) {
        categoryRequests.push({...(request as object)})
        const isFirstPage = categoryRequests.length === 1
        const category = {categoryId: isFirstPage ? CATEGORY_ID : 'cate_page2', categoryName: '产品'}
        return {body: {data: {categoryList: [category], hasNext: isFirstPage, nextToken: 'token2'}, success: true}}
      },
    })

    const output = await captureLogs(() => manager.listCategories(WORKSPACE_ID, {categoryName: '产品', datasetName: '资料库'}))

    expect(categoryRequests[0]).to.include({categoryName: '产品', connectorId: 'id_of_资料库'})
    expect(categoryRequests[1]).to.include({nextToken: 'token2'})
    expect(output).to.contain(CATEGORY_ID).and.to.contain('cate_page2')
  })

  it('数据集不存在时抛错, 不再查询类目', async () => {
    // 实测响应: HTTP 200
    const body = {code: 'InvalidParameter', message: 'Connector not found.', status: '400', success: false}
    const manager = createManagerWith({getConnector: async () => ({body})})
    const error = await catchError(manager.listCategories(WORKSPACE_ID, {datasetName: '不存在'}))
    expect(error?.message).to.contain('Connector not found')
  })

  it('category list 命令把 -d 和 -n 传给查询方法', async () => {
    let received: unknown[] = []
    stubMethod('listCategories', async (...args) => {
      received = args
    })
    await BailianCategoryList.run(['-w', WORKSPACE_ID, '-d', '资料库', '-n', '产品'], OCLIF_ROOT)
    expect(received).to.deep.equal([WORKSPACE_ID, {categoryName: '产品', datasetName: '资料库'}])
  })
  // #endregion

  // #region 记忆查询过的数据集名称
  function readSavedNames(workspaceId: string): string[] {
    return new DatasetNameStore(ToolConfigManager.resolve(), workspaceId).list()
  }

  async function runCategoryList(workspaceId: string, argv: string[] = []): Promise<void> {
    await BailianCategoryList.run(['-w', workspaceId, ...argv], OCLIF_ROOT)
  }

  async function withTerminal(isTTY: boolean, action: () => Promise<void>): Promise<void> {
    const originalIsTTY = process.stdin.isTTY
    process.stdin.isTTY = isTTY
    try {
      await action()
    } finally {
      process.stdin.isTTY = originalIsTTY
    }
  }

  it('查询成功后按业务空间保存名称, 且不重复', async () => {
    stubMethod('listCategories', async () => {})
    await runCategoryList('llm-save', ['-d', '资料库'])
    await runCategoryList('llm-save', ['-d', '资料库'])
    await runCategoryList('llm-save', ['-d', '手册库'])

    expect(readSavedNames('llm-save')).to.deep.equal(['资料库', '手册库'])
    expect(readSavedNames('llm-another')).to.deep.equal([])
  })

  it('查询失败时不保存名称', async () => {
    stubMethod('listCategories', async () => {
      throw new BailianError('Connector not found.')
    })
    await runCategoryList('llm-fail', ['-d', '不存在'])

    expect(readSavedNames('llm-fail')).to.deep.equal([])
    expect(process.exitCode).to.equal(1)
  })

  it('非交互环境下省略 -d 时退出码非零', async () => {
    let isQueried = false
    stubMethod('listCategories', async () => {
      isQueried = true
    })
    await withTerminal(false, () => runCategoryList('llm-save'))

    expect(isQueried).to.equal(false)
    expect(process.exitCode).to.equal(1)
  })

  it('交互环境下省略 -d 时从已保存的名称里选择', async () => {
    new DatasetNameStore(ToolConfigManager.resolve(), 'llm-pick').add('已存库')
    let received: unknown
    stubMethod('listCategories', async (_workspaceId, options) => {
      received = options
    })

    // 模拟按回车选中第一项; 提示框就绪时间不定, 因此重复发送直到命令结束
    const pressEnter = setInterval(() => process.stdin.emit('keypress', '\r', {name: 'return'}), 100)
    try {
      await withTerminal(true, () => runCategoryList('llm-pick'))
    } finally {
      clearInterval(pressEnter)
    }

    expect(received).to.deep.include({datasetName: '已存库'})
  })
  // #endregion

  // #region 命令行为
  it('接口失败时命令以非零退出码结束', async () => {
    stubMethod('getIndices', async () => {
      const manager = createManagerWith({listIndices: async () => ({body: NO_PERMISSION_BODY})})
      return (originalMethods.get('getIndices') as BailianManager['getIndices']).call(manager, WORKSPACE_ID)
    })
    await BailianKbList.run(['-w', WORKSPACE_ID], OCLIF_ROOT)
    expect(process.exitCode).to.equal(1)
  })

  it('add-docs 的 -d 不会吞掉后面的知识库 ID', async () => {
    let received: unknown[] = []
    stubMethod('submitAddDocumentsJob', async (...args) => {
      received = args
      return {jobId: 'job1'}
    })
    await BailianKbAddDocs.run(['-w', WORKSPACE_ID, '-d', 'file_a', 'kb1', '--no-wait'], OCLIF_ROOT)
    expect(received[1]).to.equal('kb1')
    expect((received[2] as {documentIds: string[]}).documentIds).to.deep.equal(['file_a'])
  })

  it('doc-del --yes 跳过确认, 且部分删除失败时退出码非零', async () => {
    let received: unknown[] = []
    stubMethod('deleteIndexDocuments', async (...args) => {
      received = args
      return ['file_a']
    })
    await BailianKbDocDel.run(['-w', WORKSPACE_ID, '-d', 'file_a,file_b', 'kb1', '--yes'], OCLIF_ROOT)
    expect(received.slice(1)).to.deep.equal(['kb1', ['file_a', 'file_b']])
    expect(process.exitCode).to.equal(1)
  })
  // #endregion
})
