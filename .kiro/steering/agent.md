# Agent 经验记录

记录实践中遇到过的问题，避免重复犯错。


## @alicloud/tingwu20230930(通义听悟)已踩过的坑

- 服务仅部署在华北2(北京): 无论账号其它资源在哪个地域，endpoint 固定 tingwu.cn-beijing.aliyuncs.com、regionId 用 cn-beijing；不要去读 config.json 里的 region_id(可能是别的地域)。
- 双钥匙: AccessKey(AK/SK)用于 API 签名，AppKey 是听悟控制台创建的项目标识，createTask 必填，二者不是一回事。
- 任务异步: createTask 只是提交，返回 taskId；结果要用 getTaskInfo 轮询 taskStatus 到 COMPLETED，再从 data.result.transcription(一个下载 URL)拿 JSON。
- SDK 真实 bug(实测): getTranscriptionPhrases 解析返回会崩。服务端返回的 wordWeights 是 JSON 对象，但 SDK 把该字段类型声明成 string，@darabonba/typescript 的 cast 做强类型校验，object≠string 直接抛 "type of wordWeights is mismatch"。只要词表非空，官方 get 方法必崩。规避: 用底层 client.callApi(params, req, runtime) 拿原始 body(字段是大驼峰 Data/Phrases/WordWeights)，绕过 cast。list 方法不含 wordWeights 字段所以正常。
- 验证写操作类示例(创建词表/任务)后要清理: 列举 listTranscriptionPhrases -> 逐个 deleteTranscriptionPhrases -> 再列举确认归零，否则会在账号里留残留资源。


## @alicloud/bailian20231229(百炼知识库)已踩过的坑

- 业务失败不抛异常(实测 2.15.1): HTTP 200，错误在 body 里；知识库接口返回 {code:"Index.NoWorkspacePermissions",status:"403"} 且没有 success 字段。必须同时判断 success 与 status，已封装在 BailianManager.call()。
- 当前本机默认档案的 AK 已能访问配置里的业务空间(listCategory / listFile / listIndices 均实测 200，此前的 403/401 已解除)；只读探测用 testmp/probe-bailian.mjs。
- ListFile 只认 WorkspaceId + CategoryId，没有数据集 ID(ConnectorId)参数；ConnectorId 只出现在 ListCategory / AddCategory 等接口。
- categoryId 传 'default' 不一定指向默认类目: 本账号实测 listFile('default') 返回 0 个文件，用 listCategory 里 isDefault=true 的真实 cate_ ID 返回 1 个文件。上传接口传 'default' 的落点未验证。已用 BailianManager.resolveCategoryId() 把缺省值和 'default' 换成真实 ID，新增类目相关调用要先经过它。
- 按名称找类目的链路(文档/SDK 确认, 尚未用真实数据集实测): GetConnector(ConnectorName) -> ConnectorId -> ListCategory(ConnectorId, CategoryName)。没有"列出全部数据集"接口(官方接口清单与实测确认: GetConnector 必须带 ID 或名称；listConnector2Instance 是应用连接实例列表, 不是数据集, 注意方法名 Instance 首字母大写)；ListCategory 返回里不带 ConnectorId。不传 ConnectorId 时不会返回自建数据集的类目(本账号实测: 2 个自建数据集的 3 个类目、共 16 个文件全部缺失, 见 testmp/probe-bailian-category.mjs)；只读 GetConnector + ListCategory(ConnectorId) 链路已用真实数据集验证成功。已实现为 `bailian category list -d <名称>`，查询成功的名称存到档案的 bailian_dataset_names(按业务空间分组, DatasetNameStore)；数据集不存在时 GetConnector 返回 200 + {status:"400",message:"Connector not found."}(实测)，成功路径已用临时数据集验证。
- 交互式类目选择统一走 CategoryPicker(src/lib/bailian/category-picker.ts)；真实账号只读验证交互用 testmp/drive-category-picker.mjs。
- Kiro 安全策略拦截过 `bailian file add`(向阿里云上传文件, 实测 1 次)，被拦后不要换方式绕过，把命令交给用户自己执行。用户明确允许创建临时资源后，上传虚构测试文件未被拦截。"上传到自建数据集类目"尚未验证；按文件 ID 创建知识库已验证。
- execute_pwsh 里在一条命令中串联 npm/node 多步时，出现过后续步骤无输出、退出码仍为 0；构建、lint、运行分开调用，npm/npx 用 npm.cmd/npx.cmd。
- 本地运行命令用 bin/run.js; bin/dev.js 实测报 "配置目录尚未初始化"。
- oclif 的 multiple: true flag 会吞掉后面的位置参数，带位置参数的命令要加 multipleNonGreedy: true。

- 百炼服务类按领域拆分: 公共请求与错误处理在 src/lib/bailian/api.ts 的 BailianApi, 切片/数据集/解析设置分别在 chunk.ts / dataset.ts / parser-setting.ts, 类目/文件/知识库仍在 bailian.ts。
- `file import-oss` 只验证过未授权的报错路径(账号未给百炼授权 OSS), 导入成功的返回结构未实测。
- DASH_QWEN_VL_PARSER 必须带提示词; 模型用 qwen3-vl-plus(默认值 DEFAULT_QWEN_VL_MODEL)。本账号实测 qwen-vl-max / qwen-vl-plus 解析时报 Model not exist, qwen3-vl-max / qwen-vl-max-latest 报 InvalidModelName。


## execute_pwsh 工具缺陷(实测)

- 耗时超过约十几秒的命令有时提前返回空输出且退出码 0，子进程可能被中断。改用 Start-Process -RedirectStandardOutput/Error 写日志，再单独轮询读取；重跑写操作前先只读确认服务端状态。
- 该终端里 CLI 的 isTTY 为 true 会弹交互提示。要非交互执行: 用 spawnSync 且 stdio 第一项设 'ignore'。
- Kiro 安全策略拦截过"读取 CLI 的 config.yml 并打印内容"的命令(实测 1 次, 即使过滤了密钥字段)。不要打印配置文件; 探测脚本只通过 ToolConfigManager 在进程内使用凭证。
- testmp 脚本读配置前要先 ToolConfigManager.setConfigDir(process.env.LOCALAPPDATA + '/ali')。


## @alicloud/market20151101(云市场)已踩过的坑

- 当前默认档案是 RAM 子用户: 只有 describeProducts 实测成功; describeProduct 返回 Unauthorized, describeApiMetering 缺 acm:DescribeApiMetering, describeInstances 稳定 500(原因未查明)。`market info/usage/instance list` 的成功路径仅用桩数据验证过(testmp/smoke-market.mjs), 授权后需实测。
- 业务失败多为 HTTP 200, 各接口结构不同, 见 src/lib/market 里的按字段判断。
- 只做了查询类命令; createOrder / autoRenewInstance 涉及花钱, ISV 侧接口未做。
