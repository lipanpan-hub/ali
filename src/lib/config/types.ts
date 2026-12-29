// 配置文件类型定义

import type {ConfigFile, NamedProfile} from './config-manager.js'
import type {BailianJobRecord} from '../bailian/job-store.js'

// 本地目录与 OSS 存储桶的绑定关系
export interface OssBktBinding {
  bucket_name: string
  bucket_region: string
  exclude_filters: string[] // 反向过滤器: 命中则从本地目录中去除文件
  include_filters: string[] // 正向过滤器: 命中则在本地目录中保留文件
  local_dir: string
}

// 单个配置档案: 在通用 NamedProfile 之上扩展本项目的阿里云凭据与工作参数
export interface Profile extends NamedProfile {
  access_key_id: string
  access_key_secret: string
  // 查询过的百炼数据集名称, 键为业务空间 ID
  bailian_dataset_names?: Record<string, string[]>
  // 提交过的百炼索引任务 (按业务空间 -> 知识库 ID 分组)
  bailian_index_jobs?: Record<string, Record<string, BailianJobRecord[]>>
  // 上次交互式选择的百炼类目 ID, 键为业务空间 ID
  bailian_recent_category_ids?: Record<string, string>
  // 百炼业务空间 ID, 缺省时百炼相关命令会交互式询问
  bailian_workspace_id?: string
  language: string
  mode: string
  nls_app_keys?: string[]
  oss_bkt_binding?: OssBktBinding[]
  output_format: string
  region_id: string
  site: string
  tingwu_app_keys?: string[]
}

// 顶层配置: 通用多档案结构在本项目档案上的特化
export type Config = ConfigFile<Profile>