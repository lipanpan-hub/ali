import {getBailianSdk} from '../client/sdk.js'
import {BailianApi, type BodyBase, MAX_LIST_PAGES} from './api.js'
import {BailianError} from './errors.js'

const MAX_CHUNK_PAGE_SIZE = 100
// DeleteChunk 单次最多删除 10 个切片
const MAX_DELETE_BATCH_SIZE = 10

export interface BailianChunk {
  chunkId: string
  content: string
  docId: string
  docName?: string
  isEnabled: boolean
  title?: string
}

export interface ChunkChanges {
  content?: string
  isEnabled?: boolean
  title?: string
}

interface ChunkPage {
  chunks: BailianChunk[]
  total: number
}

interface ChunkMetadata {
  _id?: string
  content?: string
  doc_id?: string
  doc_name?: string
  is_displayed_chunk_content?: boolean
  title?: string
}

interface ListChunksBody extends BodyBase {
  data?: {nodes?: Array<{metadata?: ChunkMetadata}>; total?: number}
}

function toChunk(metadata: ChunkMetadata): BailianChunk {
  return {
    chunkId: metadata._id ?? '',
    content: metadata.content ?? '',
    docId: metadata.doc_id ?? '',
    docName: metadata.doc_name,
    isEnabled: metadata.is_displayed_chunk_content !== false,
    title: metadata.title,
  }
}

// 交互式选择切片时展示的单行摘要
export function formatChunkChoice(chunk: BailianChunk): string {
  const preview = chunk.content.replaceAll(/\s+/g, ' ').slice(0, 50)
  const disabledMark = chunk.isEnabled ? '' : '[已停用] '
  return `${disabledMark}${chunk.title ? `${chunk.title}: ` : ''}${preview}`
}

export class ChunkManager extends BailianApi {
  // #region 查询切片
  async getChunkPage(
    workspaceId: string,
    indexId: string,
    options: {docId?: string; pageNumber: number; pageSize: number},
  ): Promise<ChunkPage> {
    const {ListChunksRequest} = getBailianSdk()
    const request = new ListChunksRequest({
      fileId: options.docId,
      indexId,
      pageNum: options.pageNumber,
      pageSize: options.pageSize,
    })
    const body = await this.call<ListChunksBody>('查询知识库切片', () => this.client.listChunks(workspaceId, request))
    const chunks = (body.data?.nodes ?? []).map((node) => toChunk(node.metadata ?? {}))
    return {chunks, total: body.data?.total ?? chunks.length}
  }

  async getChunks(workspaceId: string, indexId: string, docId?: string): Promise<BailianChunk[]> {
    const chunks: BailianChunk[] = []
    for (let pageNumber = 1; pageNumber <= MAX_LIST_PAGES; pageNumber++) {
      const page = await this.getChunkPage(workspaceId, indexId, {docId, pageNumber, pageSize: MAX_CHUNK_PAGE_SIZE})
      chunks.push(...page.chunks)
      if (page.chunks.length < MAX_CHUNK_PAGE_SIZE || chunks.length >= page.total) break
    }

    return chunks
  }

  async findChunk(workspaceId: string, indexId: string, chunkId: string): Promise<BailianChunk> {
    // 接口不支持按切片 ID 查询, 只能翻页查找
    const chunks = await this.getChunks(workspaceId, indexId)
    const found = chunks.find((chunk) => chunk.chunkId === chunkId)
    if (!found) throw new BailianError(`知识库 ${indexId} 中没有切片: ${chunkId}`)
    return found
  }

  async showChunks(
    workspaceId: string,
    indexId: string,
    options: {docId?: string; pageNumber: number; pageSize: number},
  ): Promise<void> {
    const {chunks, total} = await this.getChunkPage(workspaceId, indexId, options)
    if (chunks.length === 0) {
      console.log(total > 0 ? `第 ${options.pageNumber} 页没有切片 (共 ${total} 个)` : '没有切片')
      return
    }

    // 切片 ID 很长, 用列表而不是表格输出, 避免被截断后无法复制
    const firstOrdinal = ((options.pageNumber - 1) * options.pageSize) + 1
    for (const [i, chunk] of chunks.entries()) {
      console.log(`\n[${firstOrdinal + i}] 切片 ID: ${chunk.chunkId}`)
      console.log(`    文档: ${chunk.docName ?? '-'} (${chunk.docId})`)
      console.log(`    参与检索: ${chunk.isEnabled ? '是' : '否'}  标题: ${chunk.title || '-'}`)
      console.log(`    内容: ${chunk.content}`)
    }

    const pageCount = Math.ceil(total / options.pageSize)
    console.log(`\n共 ${total} 个切片, 第 ${options.pageNumber}/${pageCount} 页`)
  }
  // #endregion

  // #region 增删改切片
  async addChunk(
    workspaceId: string,
    indexId: string,
    chunk: {content: string; docId: string; title?: string},
  ): Promise<void> {
    const {AddChunkRequest} = getBailianSdk()
    const field = {content: chunk.content, title: chunk.title}
    const request = new AddChunkRequest({dataId: chunk.docId, field, pipelineId: indexId})
    await this.call<BodyBase>('添加切片', () => this.client.addChunk(workspaceId, request))
  }

  // 接口要求 content 与 isDisplayedChunkContent 必传, 未修改的项沿用原值
  async updateChunk(workspaceId: string, indexId: string, chunk: BailianChunk, changes: ChunkChanges): Promise<void> {
    const {UpdateChunkRequest} = getBailianSdk()
    const request = new UpdateChunkRequest({
      chunkId: chunk.chunkId,
      content: changes.content ?? chunk.content,
      dataId: chunk.docId,
      isDisplayedChunkContent: changes.isEnabled ?? chunk.isEnabled,
      pipelineId: indexId,
      title: changes.title,
    })
    await this.call<BodyBase>('修改切片', () => this.client.updateChunk(workspaceId, request))
  }

  async deleteChunks(workspaceId: string, indexId: string, chunkIds: string[]): Promise<void> {
    const {DeleteChunkRequest} = getBailianSdk()
    for (let start = 0; start < chunkIds.length; start += MAX_DELETE_BATCH_SIZE) {
      const batch = chunkIds.slice(start, start + MAX_DELETE_BATCH_SIZE)
      const request = new DeleteChunkRequest({chunkIds: batch, pipelineId: indexId})
      await this.call<BodyBase>('删除切片', () => this.client.deleteChunk(workspaceId, request))
    }
  }
  // #endregion
}
