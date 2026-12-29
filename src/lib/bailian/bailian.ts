import {createHash} from 'node:crypto'
import {readFileSync, statSync} from 'node:fs'
import {basename} from 'node:path'

import Table from 'cli-table3'
import Fuse from 'fuse.js'

import {createBailianClient} from '../client/client.js'
import {getBailianSdk} from '../client/sdk.js'
import {BailianError} from './errors.js'
import {isInteractive, pickLocalFiles, resolveParserOptions} from './interactive.js'

// 默认类目的别名, 调接口前需换成真实类目 ID
const DEFAULT_CATEGORY_ALIAS = 'default'
const DEFAULT_PARSER = 'AUTO_SELECT'
const QWEN_VL_PARSER = 'DASH_QWEN_VL_PARSER'
const DEFAULT_QWEN_VL_MODEL = 'qwen-vl-max'
const FAILED_DOCUMENT_STATUSES = new Set(['INSERT_ERROR', 'PARSE_FAILED'])
const FILE_PARSE_INTERVAL_MS = 3000
const INDEX_JOB_INTERVAL_MS = 5000
const MAX_FILE_PARSE_ATTEMPTS = 200
const MAX_INDEX_JOB_ATTEMPTS = 120
const MAX_LIST_PAGES = 100

export interface BailianCategory {
  categoryId?: string
  categoryName?: string
  isDefault?: boolean
  parentCategoryId?: string
}

export interface BailianFile {
  categoryId?: string
  createTime?: string
  fileId?: string
  fileName?: string
  fileType?: string
  parseErrorMessage?: string
  parser?: string
  sizeInBytes?: number
  status?: string
}

export interface BailianFileDetail {
  parseErrorMessage?: string
  status?: string
}

export interface BailianIndex {
  chunkSize?: number
  description?: string
  embeddingModelName?: string
  id?: string
  name?: string
  overlapSize?: number
  sinkType?: string
  sourceType?: string
  structureType?: string
}

export interface BailianIndexDocument {
  code?: string
  documentType?: string
  gmtModified?: number
  id?: string
  message?: string
  name?: string
  size?: number
  sourceId?: string
  status?: string
}

export interface BailianJobDocument {
  code?: string
  docId?: string
  docName?: string
  gmtModified?: number
  message?: string
  status?: string
}

export interface BailianJobStatus {
  documents?: BailianJobDocument[]
  jobId?: string
  status?: string
}

export interface BailianRetrieveNode {
  metadata?: unknown
  score?: number
  text?: string
}

export interface CreateIndexOptions {
  categoryIds?: string[]
  chunkSize?: number
  description?: string
  documentIds?: string[]
  embeddingModelName?: string
  name: string
  overlapSize?: number
  rerankModelName?: string
  sourceType: 'DATA_CENTER_CATEGORY' | 'DATA_CENTER_FILE'
  structureType?: 'structured' | 'unstructured'
}

export interface DataSourceInput {
  // 上传本地文件时归属的数据中心类目
  categoryId?: string
  categoryIds?: string[]
  documentIds?: string[]
  filePaths?: string[]
  parser?: string
  parserModel?: string
  parserPrompt?: string
}

export interface IndexDocumentFilter {
  documentName?: string
  documentStatus?: string
}

export interface ResolvedDataSource {
  categoryIds?: string[]
  documentIds?: string[]
  sourceType: 'DATA_CENTER_CATEGORY' | 'DATA_CENTER_FILE'
}

export interface RetrieveOptions {
  denseSimilarityTopK?: number
  enableReranking?: boolean
  query: string
  rerankMinScore?: number
  rerankTopN?: number
}

export interface UploadFileOptions {
  categoryId?: string
  parser?: string
  parserModel?: string
  parserPrompt?: string
  waitForParse?: boolean
}

export interface UploadedFileInfo {
  fileId: string
  fileName: string
  status?: string
}

// 百炼 OpenAPI 通用响应外层
interface BodyBase {
  code?: string
  message?: string
  requestId?: string
  status?: string
  success?: boolean | string
}

interface AddFileBody extends BodyBase {
  data?: {fileId?: string; parser?: string}
}

interface CreateIndexBody extends BodyBase {
  data?: {id?: string}
}

interface DeleteDocsBody extends BodyBase {
  data?: {deletedDocument?: string[]}
}

interface DescribeFileBody extends BodyBase {
  data?: BailianFileDetail
}

interface JobStatusBody extends BodyBase {
  data?: BailianJobStatus
}

interface LeaseBody extends BodyBase {
  data?: {
    fileUploadLeaseId?: string
    param?: {headers?: Record<string, unknown>; method?: string; url?: string}
  }
}

interface ListCategoryBody extends BodyBase {
  data?: {categoryList?: BailianCategory[]; hasNext?: boolean; nextToken?: string}
}

interface GetConnectorBody extends BodyBase {
  data?: {connectorId?: string}
}

interface ListDocsBody extends BodyBase {
  data?: {documents?: BailianIndexDocument[]; totalCount?: number}
}

interface ListFilesBody extends BodyBase {
  data?: {fileList?: BailianFile[]; hasNext?: boolean; nextToken?: string}
}

interface ListIndicesBody extends BodyBase {
  data?: {indices?: BailianIndex[]; totalCount?: number}
}

interface RetrieveBody extends BodyBase {
  data?: {nodes?: BailianRetrieveNode[]}
}

// SDK 抛出的异常结构
interface SdkError {
  code?: string
  data?: {Recommend?: string}
  message?: string
}

interface SubmitJobBody extends BodyBase {
  data?: {id?: string; indexId?: string}
}

let inquirerModule: typeof import('@inquirer/prompts') | undefined
async function getInquirer(): Promise<typeof import('@inquirer/prompts')> {
  inquirerModule ??= await import('@inquirer/prompts')
  return inquirerModule
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

function splitIds(ids?: string[]): string[] {
  return (ids ?? [])
    .flatMap((id) => id.split(','))
    .map((id) => id.trim())
    .filter(Boolean)
}

function formatTimestamp(ms?: number): string {
  if (!ms) return '-'
  return new Date(ms).toLocaleString('zh-CN', {hour12: false})
}

function formatSize(bytes?: number): string {
  if (bytes === undefined) return '-'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let size = bytes
  let i = 0
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024
    i++
  }

  return `${i === 0 ? size : size.toFixed(2)} ${units[i]}`
}

function describeCategory(categoryId?: string): string {
  const isDefaultCategory = !categoryId || (categoryId === DEFAULT_CATEGORY_ALIAS)
  return isDefaultCategory ? '默认类目' : `类目 ${categoryId} `
}

/**
 * 根据命令行参数/交互式选择解析知识库数据来源。
 *
 * 本地文件会先上传到百炼数据中心并等待解析成功, 再得到文件 ID 作为数据源;
 * 未提供任何来源参数时在交互模式下询问来源类型。
 */
export async function resolveDataSource(
  manager: BailianManager,
  workspaceId: string,
  input: DataSourceInput,
): Promise<ResolvedDataSource> {
  let filePaths = splitIds(input.filePaths)
  let documentIds = splitIds(input.documentIds)
  let categoryIds = splitIds(input.categoryIds)
  const interactive = isInteractive()
  let {categoryId} = input

  if (filePaths.length === 0 && documentIds.length === 0 && categoryIds.length === 0) {
    if (!interactive) throw new BailianError('请通过 --file、--document-ids 或 --category-ids 指定数据来源')

    const inquirer = await getInquirer()
    const source = await inquirer.select({
      choices: [
        {name: '上传本地文件', value: 'file'},
        {name: '选择数据中心已有文件', value: 'doc'},
        {name: '按类目导入', value: 'category'},
      ],
      message: '请选择知识库数据来源:',
    })

    if (source === 'file') {
      filePaths = await pickLocalFiles('请选择要上传到知识库的本地文件')
    } else if (source === 'doc') {
      // 未指定上传类目时, 先交互式选择要浏览的数据中心类目
      const browseCategory = categoryId
        ? {categoryId}
        : await manager.selectCategory(workspaceId, '请选择要浏览的数据中心类目:')
      const browseCategoryId = browseCategory.categoryId
      const files = await manager.getFiles(workspaceId, {categoryId: browseCategoryId})
      const selectable = files.filter((file) => file.status === 'PARSE_SUCCESS')
      if (selectable.length === 0) {
        throw new BailianError(
          `${describeCategory(browseCategoryId)}下没有已解析成功的数据文件, 可先执行 ali bailian file add 上传文件`,
        )
      }

      documentIds = await inquirer.checkbox({
        choices: selectable.map((file) => ({
          name: `${file.fileName ?? '-'} [${file.status ?? '-'}] ${file.fileId ?? ''}`,
          value: file.fileId ?? '',
        })),
        message: '请选择要导入知识库的文件 (空格勾选, 回车确认):',
        pageSize: 15,
        required: true,
      })
      if (documentIds.length === 0) throw new BailianError('未选择任何文件')
    } else {
      const category = await manager.selectCategory(workspaceId, '请选择要导入的数据中心类目:')
      if (!category.categoryId) throw new BailianError('所选类目缺少 ID')
      categoryIds = [category.categoryId]
    }
  }

  if ((filePaths.length > 0 || documentIds.length > 0) && categoryIds.length > 0) {
    throw new BailianError('文件来源 (--file / --document-ids) 与类目来源 (--category-ids) 不能同时指定')
  }

  if (filePaths.length > 0) {
    const {parser, parserModel, parserPrompt} = await resolveParserOptions(input)
    if (interactive && !categoryId) {
      const category = await manager.selectCategory(workspaceId, '请选择上传文件归属的数据中心类目:')
      categoryId = category.categoryId
    }

    const uploadedIds: string[] = []
    for (const filePath of filePaths) {
      try {
        const uploaded = await manager.uploadFile(workspaceId, filePath, {categoryId, parser, parserModel, parserPrompt})
        uploadedIds.push(uploaded.fileId)
      } catch (error) {
        // 提示已上传成功的文件 ID, 重试时可用 -d 复用, 避免重复上传
        if (uploadedIds.length > 0) console.log(`已上传成功的文件 ID: ${uploadedIds.join(',')}`)
        throw error
      }
    }

    documentIds = [...documentIds, ...uploadedIds]
  }

  if (documentIds.length > 0) return {documentIds, sourceType: 'DATA_CENTER_FILE'}
  if (categoryIds.length > 0) {
    const resolvedIds = await Promise.all(categoryIds.map((id) => manager.resolveCategoryId(workspaceId, id)))
    return {categoryIds: resolvedIds, sourceType: 'DATA_CENTER_CATEGORY'}
  }

  throw new BailianError('未指定任何数据来源')
}

export class BailianManager {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private client: any

  constructor() {
    const connection = createBailianClient()
    if (!connection) throw new BailianError('无法创建百炼客户端')
    this.client = connection.client
  }

  // #region 通用请求包装
  private async call<T extends BodyBase>(action: string, request: () => Promise<{body?: unknown}>): Promise<T> {
    let response: {body?: unknown}
    try {
      response = await request()
    } catch (error) {
      const {code, data, message} = error as SdkError
      throw BailianError.fromApiFailure(action, {code, message, recommend: data?.Recommend})
    }

    const body = response.body as T | undefined
    if (!body) throw BailianError.fromApiFailure(action, {message: '接口返回为空'})

    // 无权限等失败响应的 HTTP 状态是 200 且可能不带 success 字段, 需同时检查 body.status
    const isFailed = (String(body.success) === 'false') || (Number(body.status) >= 400)
    if (isFailed) throw BailianError.fromApiFailure(action, body)
    return body
  }
  // #endregion

  // #region 知识库列表
  async getIndices(
    workspaceId: string,
    filter?: {indexId?: string; indexName?: string},
  ): Promise<BailianIndex[]> {
    const {ListIndicesRequest} = getBailianSdk()
    const indices: BailianIndex[] = []
    const pageSize = 100

    for (let pageNumber = 1; pageNumber <= MAX_LIST_PAGES; pageNumber++) {
      const body = await this.call<ListIndicesBody>('查询知识库列表', () =>
        this.client.listIndices(
          workspaceId,
          new ListIndicesRequest({...filter, pageNumber: String(pageNumber), pageSize: String(pageSize)}),
        ),
      )
      const page = body.data?.indices ?? []
      indices.push(...page)
      const totalCount = body.data?.totalCount ?? 0
      if (page.length < pageSize || indices.length >= totalCount) break
    }

    return indices
  }

  async listIndices(workspaceId: string, filter?: {indexName?: string}): Promise<void> {
    const indices = await this.getIndices(workspaceId, filter)
    if (indices.length === 0) {
      console.log(filter?.indexName ? `没有名称匹配 "${filter.indexName}" 的知识库` : '当前业务空间没有知识库')
      return
    }

    const idWidth = 28
    const nameWidth = 20
    const modelWidth = 20
    const numWidth = 8
    const sourceWidth = 22
    const borderWidth = 8
    const terminalWidth = process.stdout.columns || 140
    const descWidth = Math.max(16, terminalWidth - idWidth - nameWidth - modelWidth - numWidth * 2 - sourceWidth - borderWidth)

    const table = new Table({
      colWidths: [idWidth, nameWidth, modelWidth, numWidth, numWidth, sourceWidth, descWidth],
      head: ['知识库 ID', '名称', '向量模型', '分块', '重叠', '来源类型', '描述'],
      wordWrap: true,
    })
    for (const index of indices) {
      table.push([
        index.id ?? '-',
        index.name ?? '-',
        index.embeddingModelName ?? '-',
        index.chunkSize ?? '-',
        index.overlapSize ?? '-',
        index.sourceType ?? '-',
        index.description ?? '-',
      ])
    }

    console.log(table.toString())
    console.log(`共 ${indices.length} 个知识库`)
  }

  async selectIndex(workspaceId: string, message = '搜索并选择知识库'): Promise<BailianIndex> {
    const indices = await this.getIndices(workspaceId)
    if (indices.length === 0) throw new BailianError('当前业务空间没有知识库')

    const fuse = new Fuse(indices, {keys: ['name', 'id'], threshold: 0.4})
    const inquirer = await getInquirer()
    return inquirer.search<BailianIndex>({
      message,
      source: (term) => {
        const results = term ? fuse.search(term).map((r) => r.item) : indices
        return results.map((index) => ({
          description: `id: ${index.id ?? '-'} | ${index.structureType ?? '-'} | ${index.embeddingModelName ?? '-'}`,
          name: index.name ?? index.id ?? '-',
          value: index,
        }))
      },
    })
  }
  // #endregion

  // #region 数据中心类目选择
  async selectCategory(workspaceId: string, message = '搜索并选择数据中心类目'): Promise<BailianCategory> {
    const categories = await this.getCategories(workspaceId)
    if (categories.length === 0) throw new BailianError('当前业务空间没有数据中心类目')

    // 默认类目排在最前, 直接回车即可选中
    const sorted = [...categories].sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)))
    const fuse = new Fuse(sorted, {keys: ['categoryName', 'categoryId'], threshold: 0.4})
    const inquirer = await getInquirer()
    return inquirer.search<BailianCategory>({
      message,
      source: (term) => {
        const results = term ? fuse.search(term).map((r) => r.item) : sorted
        return results.map((category) => ({
          description: `id: ${category.categoryId ?? '-'}${category.parentCategoryId ? ` | 父类目: ${category.parentCategoryId}` : ''}`,
          name: `${category.categoryName ?? category.categoryId ?? '-'}${category.isDefault ? ' (默认类目)' : ''}`,
          value: category,
        }))
      },
    })
  }
  // #endregion

  // #region 知识库增删与检索
  async createIndex(workspaceId: string, options: CreateIndexOptions): Promise<{indexId: string}> {
    const {CreateIndexRequest} = getBailianSdk()
    const request = new CreateIndexRequest({
      categoryIds: options.categoryIds,
      chunkSize: options.chunkSize,
      description: options.description,
      documentIds: options.documentIds,
      embeddingModelName: options.embeddingModelName,
      name: options.name,
      overlapSize: options.overlapSize,
      rerankModelName: options.rerankModelName,
      sinkType: 'BUILT_IN',
      sourceType: options.sourceType,
      structureType: options.structureType ?? 'unstructured',
    })

    const body = await this.call<CreateIndexBody>('创建知识库', () => this.client.createIndex(workspaceId, request))
    const indexId = body.data?.id
    if (!indexId) throw new BailianError('创建知识库失败: 接口未返回知识库 ID')
    return {indexId}
  }

  async deleteIndex(workspaceId: string, indexId: string): Promise<void> {
    const {DeleteIndexRequest} = getBailianSdk()
    await this.call<BodyBase>('删除知识库', () => this.client.deleteIndex(workspaceId, new DeleteIndexRequest({indexId})))
    console.log(`知识库已删除: ${indexId}`)
  }

  async retrieve(workspaceId: string, indexId: string, options: RetrieveOptions): Promise<BailianRetrieveNode[]> {
    const {RetrieveRequest} = getBailianSdk()
    const request = new RetrieveRequest({
      denseSimilarityTopK: options.denseSimilarityTopK,
      enableReranking: options.enableReranking,
      indexId,
      query: options.query,
      rerankMinScore: options.rerankMinScore,
      rerankTopN: options.rerankTopN,
    })

    const body = await this.call<RetrieveBody>('检索知识库', () => this.client.retrieve(workspaceId, request))
    const nodes = body.data?.nodes ?? []
    if (nodes.length === 0) {
      console.log('未命中任何文本切片')
      return nodes
    }

    console.log(`共命中 ${nodes.length} 条文本切片:`)
    for (const [i, node] of nodes.entries()) {
      const metadata = (node.metadata ?? {}) as Record<string, unknown>
      const docName = metadata.doc_name ?? metadata.title ?? '-'
      const docId = metadata.doc_id ?? '-'
      const score = typeof node.score === 'number' ? node.score.toFixed(4) : (node.score ?? '-')
      console.log(`\n[${i + 1}] 得分: ${score}`)
      console.log(`    文档: ${String(docName)} (${String(docId)})`)
      console.log(`    内容: ${node.text ?? ''}`)
    }

    return nodes
  }
  // #endregion

  // #region 索引任务
  async submitIndexJob(workspaceId: string, indexId: string): Promise<{jobId: string}> {
    const {SubmitIndexJobRequest} = getBailianSdk()
    const body = await this.call<SubmitJobBody>('提交知识库索引任务', () =>
      this.client.submitIndexJob(workspaceId, new SubmitIndexJobRequest({indexId})),
    )
    const jobId = body.data?.id
    if (!jobId) throw new BailianError('提交任务失败: 接口未返回任务 ID')
    return {jobId}
  }

  async submitAddDocumentsJob(
    workspaceId: string,
    indexId: string,
    dataSource: ResolvedDataSource,
  ): Promise<{jobId: string}> {
    const {SubmitIndexAddDocumentsJobRequest} = getBailianSdk()
    const request = new SubmitIndexAddDocumentsJobRequest({
      categoryIds: dataSource.categoryIds,
      documentIds: dataSource.documentIds,
      indexId,
      sourceType: dataSource.sourceType,
    })
    const body = await this.call<SubmitJobBody>('提交知识库追加文档任务', () => this.client.submitIndexAddDocumentsJob(workspaceId, request))
    const jobId = body.data?.id
    if (!jobId) throw new BailianError('提交任务失败: 接口未返回任务 ID')
    return {jobId}
  }

  async getIndexJobStatus(workspaceId: string, indexId: string, jobId: string): Promise<BailianJobStatus> {
    const {GetIndexJobStatusRequest} = getBailianSdk()
    const documents: BailianJobDocument[] = []
    const pageSize = 100
    let status: string | undefined

    for (let pageNumber = 1; pageNumber <= MAX_LIST_PAGES; pageNumber++) {
      const body = await this.call<JobStatusBody>('查询知识库索引任务', () =>
        this.client.getIndexJobStatus(
          workspaceId,
          new GetIndexJobStatusRequest({indexId, jobId, pageNumber, pageSize}),
        ),
      )
      status = body.data?.status
      const page = body.data?.documents ?? []
      documents.push(...page)
      if (page.length < pageSize) break
    }

    return {documents, jobId, status}
  }

  async showIndexJob(workspaceId: string, indexId: string, jobId: string): Promise<BailianJobStatus> {
    const data = await this.getIndexJobStatus(workspaceId, indexId, jobId)

    console.log(`任务 ID: ${data.jobId ?? jobId}  状态: ${data.status ?? '-'}`)
    this.printJobDocuments(data.documents)
    return data
  }

  async waitIndexJob(workspaceId: string, indexId: string, jobId: string): Promise<BailianJobStatus> {
    let lastStatus: string | undefined
    for (let attempt = 0; attempt < MAX_INDEX_JOB_ATTEMPTS; attempt++) {
      const data = await this.getIndexJobStatus(workspaceId, indexId, jobId)

      if (data.status !== lastStatus) {
        console.log(`索引任务状态: ${data.status ?? '-'}`)
        lastStatus = data.status
      }

      if (data.status === 'COMPLETED' || data.status === 'FAILED') {
        this.printJobDocuments(data.documents)
        if (data.status === 'FAILED') throw new BailianError('索引任务执行失败')

        // 任务整体 COMPLETED 时, 单个文档仍可能导入失败
        const failedDocuments = (data.documents ?? []).filter((doc) => FAILED_DOCUMENT_STATUSES.has(doc.status ?? ''))
        if (failedDocuments.length > 0) {
          throw new BailianError(`索引任务已结束, 但有 ${failedDocuments.length} 个文档导入失败`)
        }

        return data
      }

      await sleep(INDEX_JOB_INTERVAL_MS)
    }

    throw new BailianError(`索引任务轮询超时, 可稍后执行 ali bailian kb job ${indexId} ${jobId} 查看状态`)
  }

  private printJobDocuments(documents?: BailianJobDocument[]): void {
    if (!documents || documents.length === 0) return
    const table = new Table({head: ['文档 ID', '文档名称', '状态', '信息'], wordWrap: true})
    for (const doc of documents) {
      table.push([doc.docId ?? '-', doc.docName ?? '-', doc.status ?? '-', doc.message ?? doc.code ?? '-'])
    }

    console.log(table.toString())
  }
  // #endregion

  // #region 知识库文档
  async getIndexDocuments(
    workspaceId: string,
    indexId: string,
    filter?: IndexDocumentFilter,
  ): Promise<BailianIndexDocument[]> {
    const {ListIndexDocumentsRequest} = getBailianSdk()
    const documents: BailianIndexDocument[] = []
    const pageSize = 100

    for (let pageNumber = 1; pageNumber <= MAX_LIST_PAGES; pageNumber++) {
      const body = await this.call<ListDocsBody>('查询知识库文档列表', () =>
        this.client.listIndexDocuments(
          workspaceId,
          new ListIndexDocumentsRequest({
            documentName: filter?.documentName,
            documentStatus: filter?.documentStatus,
            enableNameLike: filter?.documentName ? 'true' : undefined,
            indexId,
            pageNumber,
            pageSize,
          }),
        ),
      )
      const page = body.data?.documents ?? []
      documents.push(...page)
      const totalCount = body.data?.totalCount ?? 0
      if (page.length < pageSize || documents.length >= totalCount) break
    }

    return documents
  }

  async listIndexDocuments(workspaceId: string, indexId: string, filter?: IndexDocumentFilter): Promise<void> {
    const documents = await this.getIndexDocuments(workspaceId, indexId, filter)
    if (documents.length === 0) {
      console.log('该知识库下没有文档')
      return
    }

    const idWidth = 32
    const nameWidth = 32
    const typeWidth = 10
    const statusWidth = 14
    const sizeWidth = 12
    const timeWidth = 22
    const table = new Table({
      colWidths: [idWidth, nameWidth, typeWidth, statusWidth, sizeWidth, timeWidth],
      head: ['文档 ID', '名称', '类型', '状态', '大小', '导入时间'],
      wordWrap: true,
    })
    for (const doc of documents) {
      table.push([
        doc.id ?? '-',
        doc.name ?? '-',
        doc.documentType ?? '-',
        doc.status ?? '-',
        formatSize(doc.size),
        formatTimestamp(doc.gmtModified),
      ])
    }

    console.log(table.toString())
    console.log(`共 ${documents.length} 个文档`)
  }

  async deleteIndexDocuments(workspaceId: string, indexId: string, documentIds: string[]): Promise<string[]> {
    const {DeleteIndexDocumentRequest} = getBailianSdk()
    const body = await this.call<DeleteDocsBody>('删除知识库文档', () =>
      this.client.deleteIndexDocument(workspaceId, new DeleteIndexDocumentRequest({documentIds, indexId})),
    )
    return body.data?.deletedDocument ?? []
  }
  // #endregion

  // #region 数据中心类目
  async getConnectorId(workspaceId: string, datasetName: string): Promise<string> {
    const {GetConnectorRequest} = getBailianSdk()
    const body = await this.call<GetConnectorBody>(`查询数据集 "${datasetName}" `, () =>
      this.client.getConnector(workspaceId, new GetConnectorRequest({connectorName: datasetName})),
    )
    const connectorId = body.data?.connectorId
    if (!connectorId) throw new BailianError(`未找到数据集: ${datasetName}`)
    return connectorId
  }

  async getCategories(
    workspaceId: string,
    filter?: {categoryName?: string; connectorId?: string},
  ): Promise<BailianCategory[]> {
    const {ListCategoryRequest} = getBailianSdk()
    const categories: BailianCategory[] = []
    let nextToken: string | undefined

    for (let page = 0; page < MAX_LIST_PAGES; page++) {
      const body = await this.call<ListCategoryBody>('查询数据中心类目', () =>
        this.client.listCategory(
          workspaceId,
          new ListCategoryRequest({...filter, categoryType: 'UNSTRUCTURED', maxResults: 200, nextToken}),
        ),
      )
      categories.push(...(body.data?.categoryList ?? []))
      if (!body.data?.hasNext || !body.data.nextToken) break
      nextToken = body.data.nextToken
    }

    return categories
  }

  async listCategories(workspaceId: string, options: {categoryName?: string; datasetName: string}): Promise<void> {
    const {categoryName, datasetName} = options
    const connectorId = await this.getConnectorId(workspaceId, datasetName)
    const categories = await this.getCategories(workspaceId, {categoryName, connectorId})
    if (categories.length === 0) {
      const scope = categoryName ? `没有名称为 "${categoryName}" 的类目` : '没有类目'
      console.log(`数据集 "${datasetName}" 下${scope}`)
      return
    }

    // 不设置列宽, 避免类目 ID 被截断后无法复制
    const table = new Table({head: ['类目 ID', '名称', '默认', '父类目 ID']})
    for (const category of categories) {
      table.push([
        category.categoryId ?? '-',
        category.categoryName ?? '-',
        category.isDefault ? '是' : '否',
        category.parentCategoryId ?? '-',
      ])
    }

    console.log(table.toString())
    console.log(`共 ${categories.length} 个类目`)
  }
  // #endregion

  // #region 数据中心文件
  // 实测 ListFile 传 'default' 查不到默认类目里的文件, 未指定或传别名时需查询真实 ID
  async resolveCategoryId(workspaceId: string, categoryId?: string): Promise<string> {
    if (categoryId && (categoryId !== DEFAULT_CATEGORY_ALIAS)) return categoryId

    const categories = await this.getCategories(workspaceId)
    const defaultCategory = categories.find((category) => category.isDefault)
    if (defaultCategory?.categoryId) return defaultCategory.categoryId

    throw new BailianError('未找到默认类目, 请指定类目 ID (file 命令用 -c, kb 命令用 --category-id)')
  }

  async uploadFile(workspaceId: string, filePath: string, options: UploadFileOptions = {}): Promise<UploadedFileInfo> {
    // #region 校验并读取本地文件
    const fileStat = statSync(filePath, {throwIfNoEntry: false})
    if (!fileStat) throw new BailianError(`文件不存在: ${filePath}`)
    if (!fileStat.isFile()) throw new BailianError(`路径不是文件: ${filePath}`)
    if (fileStat.size === 0) throw new BailianError(`文件为空: ${filePath}`)

    const sdk = getBailianSdk()
    const parser = options.parser ?? DEFAULT_PARSER
    const fileName = basename(filePath)
    const content = readFileSync(filePath)
    const md5 = createHash('md5').update(content).digest('hex')
    // #endregion

    // #region 申请上传租约
    const categoryId = await this.resolveCategoryId(workspaceId, options.categoryId)
    const leaseBody = await this.call<LeaseBody>('申请文件上传租约', () =>
      this.client.applyFileUploadLease(
        categoryId,
        workspaceId,
        new sdk.ApplyFileUploadLeaseRequest({fileName, md5, sizeInBytes: String(content.length)}),
      ),
    )
    const leaseId = leaseBody.data?.fileUploadLeaseId
    const param = leaseBody.data?.param
    if (!leaseId || !param?.url) throw new BailianError('申请文件上传租约失败: 接口未返回上传地址')
    // #endregion

    // #region 按租约返回的地址与请求头上传文件
    const headers: Record<string, string> = {}
    for (const [key, value] of Object.entries(param.headers ?? {})) {
      const lowerKey = key.toLowerCase()
      if (lowerKey === 'content-length' || lowerKey === 'host') continue
      headers[key] = String(value)
    }

    console.log(`上传文件: ${fileName} (${formatSize(content.length)})`)
    await this.putContent(param.url, {body: content, headers, method: param.method || 'PUT'})
    // #endregion

    // #region 添加到数据中心类目
    const parserConfig =
      parser === QWEN_VL_PARSER
        ? new sdk.AddFileRequestParserConfig({
            modelName: options.parserModel ?? DEFAULT_QWEN_VL_MODEL,
            modelPrompt: options.parserPrompt,
          })
        : undefined
    const addBody = await this.call<AddFileBody>('添加文件到数据中心', () =>
      this.client.addFile(workspaceId, new sdk.AddFileRequest({categoryId, leaseId, parser, parserConfig})),
    )
    const fileId = addBody.data?.fileId
    if (!fileId) throw new BailianError('添加文件到数据中心失败: 接口未返回文件 ID')
    console.log(`文件已添加: ${fileName} -> ${fileId}`)
    // #endregion

    if (options.waitForParse === false) return {fileId, fileName, status: 'INIT'}

    // 轮询解析状态, 仅 PARSE_SUCCESS 的文件可用于创建知识库
    const fileInfo = await this.waitFileParse(workspaceId, fileId, fileName)
    return {fileId, fileName, status: fileInfo.status}
  }

  private async putContent(url: string, request: Parameters<typeof fetch>[1]): Promise<void> {
    let uploadResponse: Response
    try {
      uploadResponse = await fetch(url, request)
    } catch (error) {
      throw new BailianError(`上传文件失败: ${(error as Error).message}`)
    }

    if (uploadResponse.ok) return
    const detail = await uploadResponse.text().catch(() => '')
    throw new BailianError(`上传文件失败: HTTP ${uploadResponse.status} ${detail}`)
  }

  async describeFile(workspaceId: string, fileId: string): Promise<BailianFileDetail> {
    const {DescribeFileRequest} = getBailianSdk()
    const body = await this.call<DescribeFileBody>('查询文件信息', () =>
      this.client.describeFile(workspaceId, fileId, new DescribeFileRequest({})),
    )
    return body.data ?? {}
  }

  async waitFileParse(workspaceId: string, fileId: string, fileName?: string): Promise<BailianFileDetail> {
    let lastStatus: string | undefined
    for (let attempt = 0; attempt < MAX_FILE_PARSE_ATTEMPTS; attempt++) {
      const data = await this.describeFile(workspaceId, fileId)

      if (data.status !== lastStatus) {
        console.log(`文件解析状态 (${fileName ?? fileId}): ${data.status ?? '-'}`)
        lastStatus = data.status
      }

      if (data.status === 'PARSE_SUCCESS') return data
      if (data.status === 'PARSE_FAILED') {
        throw new BailianError(`文件解析失败 (${fileId}): ${data.parseErrorMessage ?? '未知原因'}`)
      }

      await sleep(FILE_PARSE_INTERVAL_MS)
    }

    throw new BailianError(`文件解析轮询超时 (${fileId}), 可稍后通过 ali bailian file list 查看状态`)
  }

  async getFiles(workspaceId: string, options: {categoryId?: string; fileName?: string} = {}): Promise<BailianFile[]> {
    const {ListFileRequest} = getBailianSdk()
    const files: BailianFile[] = []
    const categoryId = await this.resolveCategoryId(workspaceId, options.categoryId)
    let nextToken: string | undefined

    for (let page = 0; page < MAX_LIST_PAGES; page++) {
      const body = await this.call<ListFilesBody>('查询数据中心文件列表', () =>
        this.client.listFile(
          workspaceId,
          new ListFileRequest({
            categoryId,
            fileName: options.fileName,
            maxResults: 200,
            nextToken,
          }),
        ),
      )
      files.push(...(body.data?.fileList ?? []))
      if (!body.data?.hasNext || !body.data.nextToken) break
      nextToken = body.data.nextToken
    }

    return files
  }

  async listFiles(workspaceId: string, options: {categoryId?: string; fileName?: string} = {}): Promise<void> {
    const files = await this.getFiles(workspaceId, options)
    if (files.length === 0) {
      console.log(`${describeCategory(options.categoryId)}下没有数据文件`)
      return
    }

    const idWidth = 40
    const nameWidth = 28
    const typeWidth = 10
    const statusWidth = 14
    const sizeWidth = 12
    const timeWidth = 22
    const table = new Table({
      colWidths: [idWidth, nameWidth, typeWidth, statusWidth, sizeWidth, timeWidth],
      head: ['文件 ID', '名称', '类型', '状态', '大小', '创建时间'],
      wordWrap: true,
    })
    for (const file of files) {
      table.push([
        file.fileId ?? '-',
        file.fileName ?? '-',
        file.fileType ?? '-',
        file.status ?? '-',
        formatSize(file.sizeInBytes),
        file.createTime ?? '-',
      ])
    }

    console.log(table.toString())
    console.log(`共 ${files.length} 个文件`)
  }

  async selectFile(workspaceId: string, categoryId?: string, message = '搜索并选择文件'): Promise<BailianFile> {
    const files = await this.getFiles(workspaceId, {categoryId})
    if (files.length === 0) throw new BailianError(`${describeCategory(categoryId)}下没有数据文件`)

    const fuse = new Fuse(files, {keys: ['fileName', 'fileId'], threshold: 0.4})
    const inquirer = await getInquirer()
    return inquirer.search<BailianFile>({
      message,
      source: (term) => {
        const results = term ? fuse.search(term).map((r) => r.item) : files
        return results.map((file) => ({
          description: `id: ${file.fileId ?? '-'} | ${file.status ?? '-'} | ${formatSize(file.sizeInBytes)}`,
          name: file.fileName ?? file.fileId ?? '-',
          value: file,
        }))
      },
    })
  }

  async deleteFile(workspaceId: string, fileId: string): Promise<void> {
    const {DeleteFileRequest} = getBailianSdk()
    await this.call<BodyBase>('删除数据文件', () => this.client.deleteFile(fileId, workspaceId, new DeleteFileRequest({})))
    console.log(`文件已删除: ${fileId}`)
  }
  // #endregion
}