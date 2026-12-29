`ali bailian`
=============

管理百炼知识库与数据文件

* [`ali bailian category list`](#ali-bailian-category-list)
* [`ali bailian file add [PATHS]`](#ali-bailian-file-add-paths)
* [`ali bailian file del [FILEID]`](#ali-bailian-file-del-fileid)
* [`ali bailian file list`](#ali-bailian-file-list)
* [`ali bailian kb add-docs [INDEXID]`](#ali-bailian-kb-add-docs-indexid)
* [`ali bailian kb create`](#ali-bailian-kb-create)
* [`ali bailian kb del [INDEXID]`](#ali-bailian-kb-del-indexid)
* [`ali bailian kb doc-del [INDEXID]`](#ali-bailian-kb-doc-del-indexid)
* [`ali bailian kb docs [INDEXID]`](#ali-bailian-kb-docs-indexid)
* [`ali bailian kb job [INDEXID] [JOBID]`](#ali-bailian-kb-job-indexid-jobid)
* [`ali bailian kb list`](#ali-bailian-kb-list)
* [`ali bailian kb retrieve [INDEXID]`](#ali-bailian-kb-retrieve-indexid)
* [`ali bailian kb submit [INDEXID]`](#ali-bailian-kb-submit-indexid)

## `ali bailian category list`

列出百炼指定数据集下的类目及类目 ID (查询过的数据集名称会保存到配置)

```
USAGE
  $ ali bailian category list [-d <value>] [-n <value>] [-w <value>]

FLAGS
  -d, --dataset=<value>       数据集名称 (精确匹配, 不提供则从查询过的名称中选择)
  -n, --name=<value>          按类目名称筛选 (精确匹配)
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)

DESCRIPTION
  列出百炼指定数据集下的类目及类目 ID (查询过的数据集名称会保存到配置)

ALIASES
  $ ali blc ls

EXAMPLES
  $ ali bailian category list

  $ ali bailian category list -d 产品资料库

  $ ali bailian category list -d 产品资料库 -n 产品介绍
```

_See code: [src/commands/bailian/category/list.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/category/list.ts)_

## `ali bailian file add [PATHS]`

上传本地文件到百炼数据中心 (默认等待解析完成, 输出文件 ID)

```
USAGE
  $ ali bailian file add [PATHS] [-c <value>] [--no-wait] [--parser
    AUTO_SELECT|DOCMIND|DOCMIND_DIGITAL|DOCMIND_LLM_VERSION|DASH_QWEN_VL_PARSER|DOCMIND_LLM_VERSION_MEDIA]
    [--parser-model <value>] [--parser-prompt <value>] [-w <value>]

ARGUMENTS
  [PATHS]  本地文件路径 (可提供多个)

FLAGS
  -c, --category-id=<value>    目标类目 ID (未指定时交互式选择, 非交互使用默认类目)
  -w, --workspace-id=<value>   百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
      --no-wait                上传后不等待文件解析完成 (未指定时交互式询问)
      --parser=<option>        上传本地文件时使用的解析器 (未指定时交互式选择, 非交互默认 AUTO_SELECT)
                               <options: AUTO_SELECT|DOCMIND|DOCMIND_DIGITAL|DOCMIND_LLM_VERSION|DASH_QWEN_VL_PARSER|DOC
                               MIND_LLM_VERSION_MEDIA>
      --parser-model=<value>   Qwen VL 解析模型 (仅 DASH_QWEN_VL_PARSER 生效, 默认 qwen-vl-max)
      --parser-prompt=<value>  Qwen VL 解析提示词 (仅 DASH_QWEN_VL_PARSER 生效)

DESCRIPTION
  上传本地文件到百炼数据中心 (默认等待解析完成, 输出文件 ID)

ALIASES
  $ ali blf up

EXAMPLES
  $ ali bailian file add ./docs/product.pdf

  $ ali bailian file add ./a.pdf ./b.docx -c cate_xxx

  $ ali bailian file add ./scan.png --parser DASH_QWEN_VL_PARSER --parser-model qwen-vl-max
```

_See code: [src/commands/bailian/file/add.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/file/add.ts)_

## `ali bailian file del [FILEID]`

从百炼数据中心删除文件 (已导入知识库的索引不会自动清除)

```
USAGE
  $ ali bailian file del [FILEID] [-c <value>] [-w <value>] [-y]

ARGUMENTS
  [FILEID]  数据文件 ID (可选, 不提供则交互式选择)

FLAGS
  -c, --category-id=<value>   交互式选择文件时查询的类目 ID (未指定时交互式选择类目)
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
  -y, --yes                   跳过删除确认 (非交互环境下必须指定)

DESCRIPTION
  从百炼数据中心删除文件 (已导入知识库的索引不会自动清除)

ALIASES
  $ ali blf rm

EXAMPLES
  $ ali bailian file del

  $ ali bailian file del file_xxx

  $ ali bailian file del file_xxx --yes

  $ ali bailian file del -c cate_xxx
```

_See code: [src/commands/bailian/file/del.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/file/del.ts)_

## `ali bailian file list`

列出百炼数据中心指定类目下的文件

```
USAGE
  $ ali bailian file list [-c <value>] [-n <value>] [-w <value>]

FLAGS
  -c, --category-id=<value>   数据中心类目 ID (未指定时交互式选择, 非交互查询默认类目)
  -n, --name=<value>          按文件名筛选 (不含扩展名, 精确匹配)
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)

DESCRIPTION
  列出百炼数据中心指定类目下的文件

ALIASES
  $ ali blf ls

EXAMPLES
  $ ali bailian file list

  $ ali bailian file list -c cate_xxx -n 产品介绍
```

_See code: [src/commands/bailian/file/list.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/file/list.ts)_

## `ali bailian kb add-docs [INDEXID]`

向已有百炼知识库追加文档 (上传本地文件或指定已有文件/类目, 默认等待索引任务完成)

```
USAGE
  $ ali bailian kb add-docs [INDEXID] [--category-id <value>] [-c <value>...] [-d <value>...] [-f <value>...] [--no-wait]
    [--parser AUTO_SELECT|DOCMIND|DOCMIND_DIGITAL|DOCMIND_LLM_VERSION|DASH_QWEN_VL_PARSER|DOCMIND_LLM_VERSION_MEDIA]
    [--parser-model <value>] [--parser-prompt <value>] [-w <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)

FLAGS
  -c, --category-ids=<value>...  使用数据中心类目 ID 作为数据源 (可多次指定)
  -d, --document-ids=<value>...  使用数据中心已有文件 ID 作为数据源 (可多次指定)
  -f, --file=<value>...          上传本地文件 (可多次指定)
  -w, --workspace-id=<value>     百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
      --category-id=<value>      上传本地文件时所属的数据中心类目 ID (未指定时交互式选择)
      --no-wait                  提交任务后不等待其完成 (未指定时交互式询问)
      --parser=<option>          上传本地文件时使用的解析器 (未指定时交互式选择, 非交互默认 AUTO_SELECT)
                                 <options: AUTO_SELECT|DOCMIND|DOCMIND_DIGITAL|DOCMIND_LLM_VERSION|DASH_QWEN_VL_PARSER|D
                                 OCMIND_LLM_VERSION_MEDIA>
      --parser-model=<value>     Qwen VL 解析模型 (仅 DASH_QWEN_VL_PARSER 生效, 默认 qwen-vl-max)
      --parser-prompt=<value>    Qwen VL 解析提示词 (仅 DASH_QWEN_VL_PARSER 生效)

DESCRIPTION
  向已有百炼知识库追加文档 (上传本地文件或指定已有文件/类目, 默认等待索引任务完成)

ALIASES
  $ ali bl ad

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
    [--parser-model <value>] [--parser-prompt <value>] [--rerank-model
    qwen3-rerank|qwen3-rerank-hybrid|gte-rerank|gte-rerank-hybrid] [-w <value>]

FLAGS
  -c, --category-ids=<value>...   使用数据中心类目 ID 作为数据源 (可多次指定)
  -d, --document-ids=<value>...   使用数据中心已有文件 ID 作为数据源 (可多次指定)
  -f, --file=<value>...           上传本地文件作为数据源 (可多次指定)
  -n, --name=<value>              知识库名称 (1~20 个字符)
  -w, --workspace-id=<value>      百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
      --category-id=<value>       上传本地文件时所属的数据中心类目 ID (未指定时交互式选择)
      --chunk-size=<value>        分段长度 (1~6000)
      --desc=<value>              知识库描述 (最多 200 个字符)
      --embedding-model=<option>  向量模型 (未指定时交互式选择)
                                  <options: text-embedding-v4|text-embedding-v3>
      --no-submit                 仅初始化知识库, 不提交索引构建任务 (未指定时交互式询问)
      --no-wait                   提交索引任务后不等待其完成 (未指定时交互式询问)
      --overlap-size=<value>      分段重叠长度 (0~1024, 需小于分段长度)
      --parser=<option>           上传本地文件时使用的解析器 (未指定时交互式选择, 非交互默认 AUTO_SELECT)
                                  <options: AUTO_SELECT|DOCMIND|DOCMIND_DIGITAL|DOCMIND_LLM_VERSION|DASH_QWEN_VL_PARSER|
                                  DOCMIND_LLM_VERSION_MEDIA>
      --parser-model=<value>      Qwen VL 解析模型 (仅 DASH_QWEN_VL_PARSER 生效, 默认 qwen-vl-max)
      --parser-prompt=<value>     Qwen VL 解析提示词 (仅 DASH_QWEN_VL_PARSER 生效)
      --rerank-model=<option>     排序模型 (未指定时交互式选择)
                                  <options: qwen3-rerank|qwen3-rerank-hybrid|gte-rerank|gte-rerank-hybrid>

DESCRIPTION
  创建百炼知识库 (可上传本地文件或指定已有文件/类目作为数据源, 默认自动提交索引任务并等待完成)

ALIASES
  $ ali bl add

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
  $ ali bailian kb del [INDEXID] [-w <value>] [-y]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)

FLAGS
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
  -y, --yes                   跳过删除确认 (非交互环境下必须指定)

DESCRIPTION
  删除百炼知识库 (此操作不可恢复, 数据中心源文件不会被删除)

ALIASES
  $ ali bl rm

EXAMPLES
  $ ali bailian kb del

  $ ali bailian kb del jkurxhxxxx

  $ ali bailian kb del jkurxhxxxx --yes
```

_See code: [src/commands/bailian/kb/del.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/kb/del.ts)_

## `ali bailian kb doc-del [INDEXID]`

删除百炼知识库中的文档 (仅支持 FINISH 或 INSERT_ERROR 状态的文档, 此操作不可恢复)

```
USAGE
  $ ali bailian kb doc-del [INDEXID] [-d <value>...] [-w <value>] [-y]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)

FLAGS
  -d, --doc-ids=<value>...    要删除的文档 ID (可多次指定, 或用英文逗号分隔)
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
  -y, --yes                   跳过删除确认 (非交互环境下必须指定)

DESCRIPTION
  删除百炼知识库中的文档 (仅支持 FINISH 或 INSERT_ERROR 状态的文档, 此操作不可恢复)

ALIASES
  $ ali bl rd

EXAMPLES
  $ ali bailian kb doc-del

  $ ali bailian kb doc-del jkurxhxxxx -d file_xxx

  $ ali bailian kb doc-del jkurxhxxxx -d file_xxx,file_yyy --yes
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
  $ ali bl ld

EXAMPLES
  $ ali bailian kb docs

  $ ali bailian kb docs jkurxhxxxx --status FINISH
```

_See code: [src/commands/bailian/kb/docs.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/kb/docs.ts)_

## `ali bailian kb job [INDEXID] [JOBID]`

查询百炼知识库索引任务状态

```
USAGE
  $ ali bailian kb job [INDEXID] [JOBID] [-w <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)
  [JOBID]    索引任务 ID (可选, 不提供则从最近提交的任务中选择或输入)

FLAGS
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)

DESCRIPTION
  查询百炼知识库索引任务状态

ALIASES
  $ ali bl j

EXAMPLES
  $ ali bailian kb job

  $ ali bailian kb job jkurxhxxxx 20230718xxxx-146c93bf
```

_See code: [src/commands/bailian/kb/job.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/kb/job.ts)_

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
  $ ali bl ls

EXAMPLES
  $ ali bailian kb list

  $ ali bailian kb list -n 企业帮助文档库
```

_See code: [src/commands/bailian/kb/list.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/kb/list.ts)_

## `ali bailian kb retrieve [INDEXID]`

检索百炼知识库 (返回相似度最高的文本切片)

```
USAGE
  $ ali bailian kb retrieve [INDEXID] [--dense-top-k <value>] [--min-score <value>] [-q <value>] [--rerank] [-k <value>]
    [-w <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)

FLAGS
  -k, --top-k=<value>         重排序后返回的切片数 (1~20, 默认 5)
  -q, --query=<value>         检索文本
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
      --dense-top-k=<value>   向量检索 Top K (0~100, 默认 100)
      --min-score=<value>     相似度阈值 (0.01~1.00), 低于该值的切片不会返回
      --[no-]rerank           是否开启重排序 (默认开启, 使用 --no-rerank 关闭)

DESCRIPTION
  检索百炼知识库 (返回相似度最高的文本切片)

ALIASES
  $ ali bl q

EXAMPLES
  $ ali bailian kb retrieve

  $ ali bailian kb retrieve jkurxhxxxx -q "如何重置密码"

  $ ali bailian kb retrieve jkurxhxxxx -q "如何重置密码" -k 10 --min-score 0.3
```

_See code: [src/commands/bailian/kb/retrieve.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/kb/retrieve.ts)_

## `ali bailian kb submit [INDEXID]`

提交百炼知识库索引构建任务 (默认等待任务完成)

```
USAGE
  $ ali bailian kb submit [INDEXID] [--no-wait] [-w <value>]

ARGUMENTS
  [INDEXID]  知识库 ID (可选, 不提供则交互式选择)

FLAGS
  -w, --workspace-id=<value>  百炼业务空间 ID (默认依次读取 --workspace-id、环境变量 BAILIAN_WORKSPACE_ID、配置文件)
      --no-wait               提交任务后不等待其完成 (未指定时交互式询问)

DESCRIPTION
  提交百炼知识库索引构建任务 (默认等待任务完成)

ALIASES
  $ ali bl sub

EXAMPLES
  $ ali bailian kb submit

  $ ali bailian kb submit jkurxhxxxx
```

_See code: [src/commands/bailian/kb/submit.ts](https://github.com/lipanpan-hub/ali/blob/v0.0.13/src/commands/bailian/kb/submit.ts)_
