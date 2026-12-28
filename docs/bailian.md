`ali bailian`
=============

管理百炼知识库与数据文件

* [`ali bailian file add [PATHS]`](#ali-bailian-file-add-paths)
* [`ali bailian file del [FILEID]`](#ali-bailian-file-del-fileid)
* [`ali bailian file list`](#ali-bailian-file-list)
* [`ali bailian file ls`](#ali-bailian-file-ls)
* [`ali bailian file rm [FILEID]`](#ali-bailian-file-rm-fileid)
* [`ali bailian file up [PATHS]`](#ali-bailian-file-up-paths)
* [`ali bailian kb ad [INDEXID]`](#ali-bailian-kb-ad-indexid)
* [`ali bailian kb add`](#ali-bailian-kb-add)
* [`ali bailian kb add-docs [INDEXID]`](#ali-bailian-kb-add-docs-indexid)
* [`ali bailian kb create`](#ali-bailian-kb-create)
* [`ali bailian kb del [INDEXID]`](#ali-bailian-kb-del-indexid)
* [`ali bailian kb doc-del [INDEXID]`](#ali-bailian-kb-doc-del-indexid)
* [`ali bailian kb docs [INDEXID]`](#ali-bailian-kb-docs-indexid)
* [`ali bailian kb j [INDEXID] [JOBID]`](#ali-bailian-kb-j-indexid-jobid)
* [`ali bailian kb job [INDEXID] [JOBID]`](#ali-bailian-kb-job-indexid-jobid)
* [`ali bailian kb ld [INDEXID]`](#ali-bailian-kb-ld-indexid)
* [`ali bailian kb list`](#ali-bailian-kb-list)
* [`ali bailian kb ls`](#ali-bailian-kb-ls)
* [`ali bailian kb q [INDEXID]`](#ali-bailian-kb-q-indexid)
* [`ali bailian kb rd [INDEXID]`](#ali-bailian-kb-rd-indexid)
* [`ali bailian kb retrieve [INDEXID]`](#ali-bailian-kb-retrieve-indexid)
* [`ali bailian kb rm [INDEXID]`](#ali-bailian-kb-rm-indexid)
* [`ali bailian kb sub [INDEXID]`](#ali-bailian-kb-sub-indexid)
* [`ali bailian kb submit [INDEXID]`](#ali-bailian-kb-submit-indexid)

## `ali bailian file add [PATHS]`

上传本地文件到百炼数据中心 (默认等待解析完成, 输出文件 ID)

```
USAGE
  $ ali bailian file add [PATHS] [-c <value>] [--no-wait] [--parser
    AUTO_SELECT|DOCMIND|DOCMIND_DIGITAL|DOCMIND_LLM_VERSION|DASH_QWEN_VL_PARSER|DOCMIND_LLM_VERSION_MEDIA] [-w <value>]

ARGUMENTS
  [PATHS]  本地文件路径 (可提供多个)

FLAGS
  -c, --category-id=<value>   [default: default] 目标类目 ID (默认 default)
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
      --no-wait               上传后不等待文件解析完成
      --parser=<option>       [default: AUTO_SELECT] 文件解析器
                              <options: AUTO_SELECT|DOCMIND|DOCMIND_DIGITAL|DOCMIND_LLM_VERSION|DASH_QWEN_VL_PARSER|DOCM
                              IND_LLM_VERSION_MEDIA>

DESCRIPTION
  上传本地文件到百炼数据中心 (默认等待解析完成, 输出文件 ID)

ALIASES
  $ ali bailian file up

EXAMPLES
  $ ali bailian file add ./docs/product.pdf

  $ ali bailian file add ./a.pdf ./b.docx -c cate_xxx
```

_See code: [src/commands/bailian/file/add.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/file/add.ts)_

## `ali bailian file del [FILEID]`

从百炼数据中心删除文件 (已导入知识库的索引不会自动清除)

```
USAGE
  $ ali bailian file del [FILEID] [-c <value>] [-w <value>]

ARGUMENTS
  [FILEID]  数据文件 ID (可选, 不提供则交互式选择)

FLAGS
  -c, --category-id=<value>   [default: default] 交互式选择文件时查询的类目 ID
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)

DESCRIPTION
  从百炼数据中心删除文件 (已导入知识库的索引不会自动清除)

ALIASES
  $ ali bailian file rm

EXAMPLES
  $ ali bailian file del

  $ ali bailian file del file_xxx

  $ ali bailian file del -c cate_xxx
```

_See code: [src/commands/bailian/file/del.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/file/del.ts)_

## `ali bailian file list`

列出百炼数据中心指定类目下的文件

```
USAGE
  $ ali bailian file list [-c <value>] [-n <value>] [-w <value>]

FLAGS
  -c, --category-id=<value>   [default: default] 数据中心类目 ID (默认 default)
  -n, --name=<value>          按文件名筛选 (不含扩展名, 精确匹配)
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)

DESCRIPTION
  列出百炼数据中心指定类目下的文件

ALIASES
  $ ali bailian file ls

EXAMPLES
  $ ali bailian file list

  $ ali bailian file list -c cate_xxx -n 产品介绍
```

_See code: [src/commands/bailian/file/list.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/file/list.ts)_

## `ali bailian file ls`

列出百炼数据中心指定类目下的文件

```
USAGE
  $ ali bailian file ls [-c <value>] [-n <value>] [-w <value>]

FLAGS
  -c, --category-id=<value>   [default: default] 数据中心类目 ID (默认 default)
  -n, --name=<value>          按文件名筛选 (不含扩展名, 精确匹配)
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)

DESCRIPTION
  列出百炼数据中心指定类目下的文件

ALIASES
  $ ali bailian file ls

EXAMPLES
  $ ali bailian file ls

  $ ali bailian file ls -c cate_xxx -n 产品介绍
```

## `ali bailian file rm [FILEID]`

从百炼数据中心删除文件 (已导入知识库的索引不会自动清除)

```
USAGE
  $ ali bailian file rm [FILEID] [-c <value>] [-w <value>]

ARGUMENTS
  [FILEID]  数据文件 ID (可选, 不提供则交互式选择)

FLAGS
  -c, --category-id=<value>   [default: default] 交互式选择文件时查询的类目 ID
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)

DESCRIPTION
  从百炼数据中心删除文件 (已导入知识库的索引不会自动清除)

ALIASES
  $ ali bailian file rm

EXAMPLES
  $ ali bailian file rm

  $ ali bailian file rm file_xxx

  $ ali bailian file rm -c cate_xxx
```

## `ali bailian file up [PATHS]`

上传本地文件到百炼数据中心 (默认等待解析完成, 输出文件 ID)

```
USAGE
  $ ali bailian file up [PATHS] [-c <value>] [--no-wait] [--parser
    AUTO_SELECT|DOCMIND|DOCMIND_DIGITAL|DOCMIND_LLM_VERSION|DASH_QWEN_VL_PARSER|DOCMIND_LLM_VERSION_MEDIA] [-w <value>]

ARGUMENTS
  [PATHS]  本地文件路径 (可提供多个)

FLAGS
  -c, --category-id=<value>   [default: default] 目标类目 ID (默认 default)
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
      --no-wait               上传后不等待文件解析完成
      --parser=<option>       [default: AUTO_SELECT] 文件解析器
                              <options: AUTO_SELECT|DOCMIND|DOCMIND_DIGITAL|DOCMIND_LLM_VERSION|DASH_QWEN_VL_PARSER|DOCM
                              IND_LLM_VERSION_MEDIA>

DESCRIPTION
  上传本地文件到百炼数据中心 (默认等待解析完成, 输出文件 ID)

ALIASES
  $ ali bailian file up

EXAMPLES
  $ ali bailian file up ./docs/product.pdf

  $ ali bailian file up ./a.pdf ./b.docx -c cate_xxx
```

## `ali bailian kb ad [INDEXID]`

向已有百炼知识库追加文档 (上传本地文件或指定已有文件/类目, 默认等待索引任务完成)

```
USAGE
  $ ali bailian kb ad [INDEXID] [--category-id <value>] [-c <value>...] [-d <value>...] [-f <value>...] [--no-wait]
    [--parser AUTO_SELECT|DOCMIND|DOCMIND_DIGITAL|DOCMIND_LLM_VERSION|DASH_QWEN_VL_PARSER|DOCMIND_LLM_VERSION_MEDIA] [-w
    <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)

FLAGS
  -c, --category-ids=<value>...  使用数据中心类目 ID 作为数据源 (可多次指定)
  -d, --document-ids=<value>...  使用数据中心已有文件 ID 作为数据源 (可多次指定)
  -f, --file=<value>...          上传本地文件 (可多次指定)
  -w, --workspace-id=<value>     百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
      --category-id=<value>      [default: default] 上传本地文件时所属的数据中心类目 ID
      --no-wait                  提交任务后不等待其完成
      --parser=<option>          [default: AUTO_SELECT] 上传本地文件时使用的解析器
                                 <options: AUTO_SELECT|DOCMIND|DOCMIND_DIGITAL|DOCMIND_LLM_VERSION|DASH_QWEN_VL_PARSER|D
                                 OCMIND_LLM_VERSION_MEDIA>

DESCRIPTION
  向已有百炼知识库追加文档 (上传本地文件或指定已有文件/类目, 默认等待索引任务完成)

ALIASES
  $ ali bailian kb ad

EXAMPLES
  $ ali bailian kb ad jkurxhxxxx -f ./docs/new.pdf

  $ ali bailian kb ad jkurxhxxxx -d file_xxx
```

## `ali bailian kb add`

创建百炼知识库 (可上传本地文件或指定已有文件/类目作为数据源, 默认自动提交索引任务并等待完成)

```
USAGE
  $ ali bailian kb add [--category-id <value>] [-c <value>...] [--chunk-size <value>] [--desc <value>] [-d
    <value>...] [--embedding-model text-embedding-v4|text-embedding-v3] [-f <value>...] [-n <value>] [--no-submit]
    [--no-wait] [--overlap-size <value>] [--parser
    AUTO_SELECT|DOCMIND|DOCMIND_DIGITAL|DOCMIND_LLM_VERSION|DASH_QWEN_VL_PARSER|DOCMIND_LLM_VERSION_MEDIA]
    [--rerank-model qwen3-rerank|qwen3-rerank-hybrid|gte-rerank|gte-rerank-hybrid] [-w <value>]

FLAGS
  -c, --category-ids=<value>...   使用数据中心类目 ID 作为数据源 (可多次指定)
  -d, --document-ids=<value>...   使用数据中心已有文件 ID 作为数据源 (可多次指定)
  -f, --file=<value>...           上传本地文件作为数据源 (可多次指定)
  -n, --name=<value>              知识库名称 (1~20 个字符)
  -w, --workspace-id=<value>      百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
      --category-id=<value>       [default: default] 上传本地文件时所属的数据中心类目 ID
      --chunk-size=<value>        分段长度 (1~6000)
      --desc=<value>              知识库描述
      --embedding-model=<option>  向量模型
                                  <options: text-embedding-v4|text-embedding-v3>
      --no-submit                 仅初始化知识库, 不提交索引构建任务
      --no-wait                   提交索引任务后不等待其完成
      --overlap-size=<value>      分段重叠长度 (0~1024)
      --parser=<option>           [default: AUTO_SELECT] 上传本地文件时使用的解析器
                                  <options: AUTO_SELECT|DOCMIND|DOCMIND_DIGITAL|DOCMIND_LLM_VERSION|DASH_QWEN_VL_PARSER|
                                  DOCMIND_LLM_VERSION_MEDIA>
      --rerank-model=<option>     排序模型
                                  <options: qwen3-rerank|qwen3-rerank-hybrid|gte-rerank|gte-rerank-hybrid>

DESCRIPTION
  创建百炼知识库 (可上传本地文件或指定已有文件/类目作为数据源, 默认自动提交索引任务并等待完成)

ALIASES
  $ ali bailian kb add

EXAMPLES
  $ ali bailian kb add

  $ ali bailian kb add -n 产品文档库 -f ./docs/product.pdf

  $ ali bailian kb add -n 产品文档库 -d file_xxx -d file_yyy --embedding-model text-embedding-v4

  $ ali bailian kb add -n 产品文档库 -c cate_xxx --no-submit
```

## `ali bailian kb add-docs [INDEXID]`

向已有百炼知识库追加文档 (上传本地文件或指定已有文件/类目, 默认等待索引任务完成)

```
USAGE
  $ ali bailian kb add-docs [INDEXID] [--category-id <value>] [-c <value>...] [-d <value>...] [-f <value>...] [--no-wait]
    [--parser AUTO_SELECT|DOCMIND|DOCMIND_DIGITAL|DOCMIND_LLM_VERSION|DASH_QWEN_VL_PARSER|DOCMIND_LLM_VERSION_MEDIA] [-w
    <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)

FLAGS
  -c, --category-ids=<value>...  使用数据中心类目 ID 作为数据源 (可多次指定)
  -d, --document-ids=<value>...  使用数据中心已有文件 ID 作为数据源 (可多次指定)
  -f, --file=<value>...          上传本地文件 (可多次指定)
  -w, --workspace-id=<value>     百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
      --category-id=<value>      [default: default] 上传本地文件时所属的数据中心类目 ID
      --no-wait                  提交任务后不等待其完成
      --parser=<option>          [default: AUTO_SELECT] 上传本地文件时使用的解析器
                                 <options: AUTO_SELECT|DOCMIND|DOCMIND_DIGITAL|DOCMIND_LLM_VERSION|DASH_QWEN_VL_PARSER|D
                                 OCMIND_LLM_VERSION_MEDIA>

DESCRIPTION
  向已有百炼知识库追加文档 (上传本地文件或指定已有文件/类目, 默认等待索引任务完成)

ALIASES
  $ ali bailian kb ad

EXAMPLES
  $ ali bailian kb add-docs jkurxhxxxx -f ./docs/new.pdf

  $ ali bailian kb add-docs jkurxhxxxx -d file_xxx
```

_See code: [src/commands/bailian/kb/add-docs.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/kb/add-docs.ts)_

## `ali bailian kb create`

创建百炼知识库 (可上传本地文件或指定已有文件/类目作为数据源, 默认自动提交索引任务并等待完成)

```
USAGE
  $ ali bailian kb create [--category-id <value>] [-c <value>...] [--chunk-size <value>] [--desc <value>] [-d
    <value>...] [--embedding-model text-embedding-v4|text-embedding-v3] [-f <value>...] [-n <value>] [--no-submit]
    [--no-wait] [--overlap-size <value>] [--parser
    AUTO_SELECT|DOCMIND|DOCMIND_DIGITAL|DOCMIND_LLM_VERSION|DASH_QWEN_VL_PARSER|DOCMIND_LLM_VERSION_MEDIA]
    [--rerank-model qwen3-rerank|qwen3-rerank-hybrid|gte-rerank|gte-rerank-hybrid] [-w <value>]

FLAGS
  -c, --category-ids=<value>...   使用数据中心类目 ID 作为数据源 (可多次指定)
  -d, --document-ids=<value>...   使用数据中心已有文件 ID 作为数据源 (可多次指定)
  -f, --file=<value>...           上传本地文件作为数据源 (可多次指定)
  -n, --name=<value>              知识库名称 (1~20 个字符)
  -w, --workspace-id=<value>      百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
      --category-id=<value>       [default: default] 上传本地文件时所属的数据中心类目 ID
      --chunk-size=<value>        分段长度 (1~6000)
      --desc=<value>              知识库描述
      --embedding-model=<option>  向量模型
                                  <options: text-embedding-v4|text-embedding-v3>
      --no-submit                 仅初始化知识库, 不提交索引构建任务
      --no-wait                   提交索引任务后不等待其完成
      --overlap-size=<value>      分段重叠长度 (0~1024)
      --parser=<option>           [default: AUTO_SELECT] 上传本地文件时使用的解析器
                                  <options: AUTO_SELECT|DOCMIND|DOCMIND_DIGITAL|DOCMIND_LLM_VERSION|DASH_QWEN_VL_PARSER|
                                  DOCMIND_LLM_VERSION_MEDIA>
      --rerank-model=<option>     排序模型
                                  <options: qwen3-rerank|qwen3-rerank-hybrid|gte-rerank|gte-rerank-hybrid>

DESCRIPTION
  创建百炼知识库 (可上传本地文件或指定已有文件/类目作为数据源, 默认自动提交索引任务并等待完成)

ALIASES
  $ ali bailian kb add

EXAMPLES
  $ ali bailian kb create

  $ ali bailian kb create -n 产品文档库 -f ./docs/product.pdf

  $ ali bailian kb create -n 产品文档库 -d file_xxx -d file_yyy --embedding-model text-embedding-v4

  $ ali bailian kb create -n 产品文档库 -c cate_xxx --no-submit
```

_See code: [src/commands/bailian/kb/create.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/kb/create.ts)_

## `ali bailian kb del [INDEXID]`

删除百炼知识库 (此操作不可恢复, 数据中心源文件不会被删除)

```
USAGE
  $ ali bailian kb del [INDEXID] [-w <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)

FLAGS
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)

DESCRIPTION
  删除百炼知识库 (此操作不可恢复, 数据中心源文件不会被删除)

ALIASES
  $ ali bailian kb rm

EXAMPLES
  $ ali bailian kb del

  $ ali bailian kb del jkurxhxxxx
```

_See code: [src/commands/bailian/kb/del.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/kb/del.ts)_

## `ali bailian kb doc-del [INDEXID]`

删除百炼知识库中的文档 (仅支持 FINISH 或 INSERT_ERROR 状态的文档, 此操作不可恢复)

```
USAGE
  $ ali bailian kb doc-del [INDEXID] [-d <value>...] [-w <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)

FLAGS
  -d, --doc-ids=<value>...    要删除的文档 ID (可多次指定)
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)

DESCRIPTION
  删除百炼知识库中的文档 (仅支持 FINISH 或 INSERT_ERROR 状态的文档, 此操作不可恢复)

ALIASES
  $ ali bailian kb rd

EXAMPLES
  $ ali bailian kb doc-del

  $ ali bailian kb doc-del jkurxhxxxx -d file_xxx
```

_See code: [src/commands/bailian/kb/doc-del.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/kb/doc-del.ts)_

## `ali bailian kb docs [INDEXID]`

列出百炼知识库中的文档

```
USAGE
  $ ali bailian kb docs [INDEXID] [-n <value>] [-s DOC_PARSING|RUNNING|FINISH|INSERT_ERROR|PARSE_FAILED|DELETED] [-w
    <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)

FLAGS
  -n, --name=<value>          按文档名称筛选 (支持模糊匹配, 不含扩展名)
  -s, --status=<option>       按文档状态筛选
                              <options: DOC_PARSING|RUNNING|FINISH|INSERT_ERROR|PARSE_FAILED|DELETED>
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)

DESCRIPTION
  列出百炼知识库中的文档

ALIASES
  $ ali bailian kb ld

EXAMPLES
  $ ali bailian kb docs

  $ ali bailian kb docs jkurxhxxxx --status FINISH
```

_See code: [src/commands/bailian/kb/docs.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/kb/docs.ts)_

## `ali bailian kb j [INDEXID] [JOBID]`

查询百炼知识库索引任务状态

```
USAGE
  $ ali bailian kb j [INDEXID] [JOBID] [-w <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)
  [JOBID]    索引任务 ID (可选, 不提供则交互式输入)

FLAGS
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)

DESCRIPTION
  查询百炼知识库索引任务状态

ALIASES
  $ ali bailian kb j

EXAMPLES
  $ ali bailian kb j

  $ ali bailian kb j jkurxhxxxx 20230718xxxx-146c93bf
```

## `ali bailian kb job [INDEXID] [JOBID]`

查询百炼知识库索引任务状态

```
USAGE
  $ ali bailian kb job [INDEXID] [JOBID] [-w <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)
  [JOBID]    索引任务 ID (可选, 不提供则交互式输入)

FLAGS
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)

DESCRIPTION
  查询百炼知识库索引任务状态

ALIASES
  $ ali bailian kb j

EXAMPLES
  $ ali bailian kb job

  $ ali bailian kb job jkurxhxxxx 20230718xxxx-146c93bf
```

_See code: [src/commands/bailian/kb/job.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/kb/job.ts)_

## `ali bailian kb ld [INDEXID]`

列出百炼知识库中的文档

```
USAGE
  $ ali bailian kb ld [INDEXID] [-n <value>] [-s DOC_PARSING|RUNNING|FINISH|INSERT_ERROR|PARSE_FAILED|DELETED] [-w
    <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)

FLAGS
  -n, --name=<value>          按文档名称筛选 (支持模糊匹配, 不含扩展名)
  -s, --status=<option>       按文档状态筛选
                              <options: DOC_PARSING|RUNNING|FINISH|INSERT_ERROR|PARSE_FAILED|DELETED>
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)

DESCRIPTION
  列出百炼知识库中的文档

ALIASES
  $ ali bailian kb ld

EXAMPLES
  $ ali bailian kb ld

  $ ali bailian kb ld jkurxhxxxx --status FINISH
```

## `ali bailian kb list`

列出百炼知识库

```
USAGE
  $ ali bailian kb list [-n <value>] [-w <value>]

FLAGS
  -n, --name=<value>          按知识库名称筛选
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)

DESCRIPTION
  列出百炼知识库

ALIASES
  $ ali bailian kb ls

EXAMPLES
  $ ali bailian kb list

  $ ali bailian kb list -n 企业帮助文档库
```

_See code: [src/commands/bailian/kb/list.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/kb/list.ts)_

## `ali bailian kb ls`

列出百炼知识库

```
USAGE
  $ ali bailian kb ls [-n <value>] [-w <value>]

FLAGS
  -n, --name=<value>          按知识库名称筛选
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)

DESCRIPTION
  列出百炼知识库

ALIASES
  $ ali bailian kb ls

EXAMPLES
  $ ali bailian kb ls

  $ ali bailian kb ls -n 企业帮助文档库
```

## `ali bailian kb q [INDEXID]`

检索百炼知识库 (返回相似度最高的文本切片)

```
USAGE
  $ ali bailian kb q [INDEXID] [--dense-top-k <value>] [--min-score <value>] [-q <value>] [--rerank] [-k <value>]
    [-w <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)

FLAGS
  -k, --top-k=<value>         [default: 5] 重排序后返回的切片数 (1~20)
  -q, --query=<value>         检索文本
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
      --dense-top-k=<value>   向量检索 Top K (0~100, 默认 100)
      --min-score=<value>     相似度阈值 (0.01~1.00), 低于该值的切片不会返回
      --[no-]rerank           是否开启重排序 (默认开启, 使用 --no-rerank 关闭)

DESCRIPTION
  检索百炼知识库 (返回相似度最高的文本切片)

ALIASES
  $ ali bailian kb q

EXAMPLES
  $ ali bailian kb q

  $ ali bailian kb q jkurxhxxxx -q "如何重置密码"

  $ ali bailian kb q jkurxhxxxx -q "如何重置密码" -k 10 --min-score 0.3 --no-rerank
```

## `ali bailian kb rd [INDEXID]`

删除百炼知识库中的文档 (仅支持 FINISH 或 INSERT_ERROR 状态的文档, 此操作不可恢复)

```
USAGE
  $ ali bailian kb rd [INDEXID] [-d <value>...] [-w <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)

FLAGS
  -d, --doc-ids=<value>...    要删除的文档 ID (可多次指定)
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)

DESCRIPTION
  删除百炼知识库中的文档 (仅支持 FINISH 或 INSERT_ERROR 状态的文档, 此操作不可恢复)

ALIASES
  $ ali bailian kb rd

EXAMPLES
  $ ali bailian kb rd

  $ ali bailian kb rd jkurxhxxxx -d file_xxx
```

## `ali bailian kb retrieve [INDEXID]`

检索百炼知识库 (返回相似度最高的文本切片)

```
USAGE
  $ ali bailian kb retrieve [INDEXID] [--dense-top-k <value>] [--min-score <value>] [-q <value>] [--rerank] [-k <value>]
    [-w <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)

FLAGS
  -k, --top-k=<value>         [default: 5] 重排序后返回的切片数 (1~20)
  -q, --query=<value>         检索文本
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
      --dense-top-k=<value>   向量检索 Top K (0~100, 默认 100)
      --min-score=<value>     相似度阈值 (0.01~1.00), 低于该值的切片不会返回
      --[no-]rerank           是否开启重排序 (默认开启, 使用 --no-rerank 关闭)

DESCRIPTION
  检索百炼知识库 (返回相似度最高的文本切片)

ALIASES
  $ ali bailian kb q

EXAMPLES
  $ ali bailian kb retrieve

  $ ali bailian kb retrieve jkurxhxxxx -q "如何重置密码"

  $ ali bailian kb retrieve jkurxhxxxx -q "如何重置密码" -k 10 --min-score 0.3 --no-rerank
```

_See code: [src/commands/bailian/kb/retrieve.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/kb/retrieve.ts)_

## `ali bailian kb rm [INDEXID]`

删除百炼知识库 (此操作不可恢复, 数据中心源文件不会被删除)

```
USAGE
  $ ali bailian kb rm [INDEXID] [-w <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)

FLAGS
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)

DESCRIPTION
  删除百炼知识库 (此操作不可恢复, 数据中心源文件不会被删除)

ALIASES
  $ ali bailian kb rm

EXAMPLES
  $ ali bailian kb rm

  $ ali bailian kb rm jkurxhxxxx
```

## `ali bailian kb sub [INDEXID]`

提交百炼知识库索引构建任务 (默认等待任务完成)

```
USAGE
  $ ali bailian kb sub [INDEXID] [--no-wait] [-w <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)

FLAGS
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
      --no-wait               提交任务后不等待其完成

DESCRIPTION
  提交百炼知识库索引构建任务 (默认等待任务完成)

ALIASES
  $ ali bailian kb sub

EXAMPLES
  $ ali bailian kb sub

  $ ali bailian kb sub jkurxhxxxx
```

## `ali bailian kb submit [INDEXID]`

提交百炼知识库索引构建任务 (默认等待任务完成)

```
USAGE
  $ ali bailian kb submit [INDEXID] [--no-wait] [-w <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)

FLAGS
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
      --no-wait               提交任务后不等待其完成

DESCRIPTION
  提交百炼知识库索引构建任务 (默认等待任务完成)

ALIASES
  $ ali bailian kb sub

EXAMPLES
  $ ali bailian kb submit

  $ ali bailian kb submit jkurxhxxxx
```

_See code: [src/commands/bailian/kb/submit.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/kb/submit.ts)_
