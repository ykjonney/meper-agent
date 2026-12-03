# Space、Workspace、Storage 与 Sandbox 设计

> 状态：**Product / Architecture Baseline（产品边界已确认；存储技术方案待验证）**
>
> 日期：2026-12-03
>
> 本文取代此前以 Artifact / Working Copy / Change Set 为中心的 MVP 文件设计。本文区分用户可见的 Space 文件空间、运行时 Workspace、持久化 Storage 和隔离执行 Sandbox。它描述目标设计，不代表当前代码已经实现。

## 1. 核心结论

产品提供两类长期工作空间：

- **Personal Space**：用户个人长期工作空间。
- **Project Space**：项目成员与 Agent 共同使用的项目长期工作空间。

Space 对用户来说就是一个可浏览、可管理的文件目录。用户和 Agent 都可以在其中长期工作，能够上传、下载、创建、编辑、移动和删除文件。用户不需要理解 Artifact、Blob、Workspace Revision、Git 等内部概念。

**Space 是长期数据归属与访问边界；Workspace 是访问 Space 文件的工作能力；Storage 负责持久化；Sandbox 负责隔离执行。**

核心生命周期：

- Space 长期存在，不依赖某次 Conversation、Work、Execution 或 Worker。
- Workspace 提供目录和文件访问能力，可以被不同执行节点使用。
- Sandbox 是临时、可销毁和可重建的隔离执行环境。
- Sandbox 销毁、Execution 结束或 Worker 故障，不应导致已经写入 Space 的文件丢失。
- Sandbox 中未保存到 Space 的临时文件、脚本、缓存和日志，按 Sandbox / Runtime 生命周期处理。

## 2. 用户可见的产品模型

### 2.1 Personal Space

Personal Space 是用户自己的长期文件空间：

- 用户可以直接管理目录和文件。
- 用户的 Personal Agent 可以在授权范围内读取和修改文件。
- 用户可以在不同 Conversation 和 Work 中继续使用同一份文件。
- 默认不向其他用户或 Project 成员开放。
- 用户明确分享或发布内容时，才产生跨范围访问。

### 2.2 Project Space

Project Space 是项目长期共享的文件空间：

- 项目成员和获得授权的 Agent 可以访问。
- 项目内的多个 Conversation / Work 可以使用同一份项目文件。
- 文件不会因为某个 Work 完成、某个 Conversation 结束或某个 Agent 退出而消失。
- 项目成员通过 Space 中的实际文件协作，不需要共享彼此的私人 Conversation 或 Work 执行过程。

Project 是跨 Conversation 的协作边界；Conversation 仍是 Work 的唯一归属边界。Project Space 的共享文件不意味着 Work 执行状态或个人上下文也被共享。

### 2.3 文件操作

MVP 的用户文件体验围绕常见文件管理操作：

- 浏览目录和文件。
- 上传、下载、预览。
- 创建、编辑、重命名、移动和删除。
- Agent 在授权目录中读写文件。
- 文件在 Space 中持续存在，并可被后续工作继续使用。

目录是用户组织文件的真实结构，不只是 Artifact 的路径标签。文件和目录操作需要有清晰的权限与生命周期规则。

### 2.4 不要求用户理解 Artifact

用户不需要在日常文件管理中区分 File、Artifact、Resource、Execution Output。

Agent 不应自行判断“某个文件是不是 Artifact”才能决定是否保存。规则应简单明确：

- 写入 Space 的内容是长期保存内容。
- 留在 Sandbox 临时目录中的内容按运行时生命周期处理。
- 需要保留的结果由 Agent 或 Runtime 明确写入 Space。
- 日志、缓存、临时脚本等默认留在 Sandbox，除非用户明确要求保存或它们属于需要交付的结果。

Artifact 可以作为未来交付、发布、审阅、版本化等高级能力的产品抽象，但不是 MVP 文件系统的前提，也不是用户必须理解的概念。

## 3. 核心领域边界

| 概念 | 职责 | 生命周期 |
|---|---|---|
| Personal Space | 用户个人长期文件空间 | 长期 |
| Project Space | 项目成员共享的长期文件空间 | 随 Project 长期存在 |
| Workspace | 访问和操作 Space 文件的接口/工作能力 | 可跨 Execution 复用，具体挂载由 Runtime 管理 |
| Storage | 持久化目录元数据和文件内容 | 长期 |
| Sandbox | 隔离执行环境，提供 Shell、工具和运行依赖 | 临时，可销毁重建 |
| Worker | 承载 Sandbox 和 Workspace 客户端的执行节点 | 可替换、可扩缩容 |
| Work | 业务目标、计划、责任与验收 | 可跨多个 Execution |
| Execution | 一次实际运行边界 | 单次运行生命周期 |
| Artifact | 未来可选的成果交付/发布抽象 | 按后续能力定义 |

重要约束：

1. Space 不等于 Workspace，也不等于 Sandbox。
2. Workspace 不属于某个 Worker 的本地磁盘。
3. Sandbox 不拥有 Space 数据。
4. Worker 本地盘只能作为缓存或临时盘，不能作为长期文件事实来源。
5. Work、Execution、Sandbox、后台 Shell Process 是不同概念。
6. 一个 Work 可以跨多个 Execution；Execution 可以使用一个或多个授权 Space 的工作目录。
7. 后台 Shell Process 是运行时进程管理问题，不自动构成后台 Work。

## 4. Workspace 的职责

Workspace 是 Space 提供的文件系统工作能力或访问接口，不是另一套文件业务实体。

Workspace 需要向用户操作和 Agent Runtime 提供一致的文件能力；具体可以通过 POSIX 文件系统挂载、受控文件 API 或未来其他 Provider 实现。

Workspace 不负责：

- 定义文件属于哪个用户或 Project；归属由 Space 决定。
- 决定 Sandbox 生命周期。
- 维护一套与 Storage 重复的完整文件树事实。
- 把某个 Worker 的本机路径当作跨节点身份。
- 自动把 Sandbox 所有文件都持久化。

### 4.1 目录挂载与按需访问

用户可能有很大的 Space。Sandbox 启动时需要快速获得整个授权目录的可见文件系统视图，但这不意味着把整个目录复制到 Worker：

- 建立挂载/访问入口和必要的元数据视图。
- 文件内容按需读取。
- 热数据和元数据可以在 Worker 本地缓存。
- 写入按 Storage Provider 的持久化语义提交。
- 缓存只是性能优化，清空缓存不能影响持久化数据。

### 4.2 权限边界

- Workspace Service 根据用户、Agent、Project、Conversation 和当前执行授权决定可访问范围。
- Sandbox 只获得授权的 Space 或子目录。
- 不向不可信 Sandbox 暴露 Storage 凭证、对象存储密钥或宿主机文件系统根目录。
- 需要防止路径穿越、符号链接逃逸、越权挂载和容器特权逃逸。
- 用户直接编辑 Space 文件也必须进入统一的权限与并发控制边界。

## 5. Storage 与持久化架构

长期文件数据必须存放在独立持久化存储服务中，不能依赖 Worker 本地磁盘。

建议分离两类数据：

- **文件系统元数据**：目录、文件名、权限相关元数据、文件到数据块的映射等。
- **文件内容数据**：文件数据块或对象内容。

业务数据库（例如 MongoDB）负责 Space、成员、权限、配额、Provider 配置等业务元数据；不再额外复制维护一套完整的目录树作为文件系统事实来源。

### 5.1 候选方案：JuiceFS + S3 兼容对象存储

**当前推荐优先验证，不是已经确认采用的技术决策。**

候选架构：

- JuiceFS 提供 POSIX / FUSE 文件系统能力。
- Metadata Engine 保存目录、文件元数据及数据块映射。
- S3 兼容对象存储（例如 MinIO 或云对象存储）保存文件数据块。
- 每个 Worker 运行受 Runtime 管理的 JuiceFS Client / Mount。
- Sandbox 通过受控 Bind Mount 访问被授权的 Space 目录。

需要单独评估 Metadata Engine 的高可用、备份、恢复和容量；只备份对象存储是不够的。

### 5.2 其他候选

根据部署环境和运维能力，也可评估云托管 POSIX 文件服务、CephFS 或其他支持多节点共享访问的文件系统。S3 兼容对象存储本身通常不等同于完整 POSIX 文件系统，不应直接假设普通对象存储挂载就能满足 Agent 工作目录的读写语义。

选型必须验证：多客户端一致性、rename/delete/create 可见性、并发写入语义、缓存失效、故障恢复、容量扩展和运维复杂度。

## 6. 多节点 Worker 架构

目标模型：

1. 一个共享的持久化文件系统/存储域由多个 Worker 访问。
2. 每个 Worker 运行受监督的 Workspace Mount Client。
3. 一个 Worker 上可以有多个 Sandbox。
4. 多个 Sandbox 通过 Bind Mount 访问各自被授权的 Space 或目录。
5. Space 数据不依赖 Worker 本地盘。
6. Worker 故障后，其他健康 Worker 可以访问同一份持久化 Space。
7. 读取任务可以调度到任意健康 Worker；连续写入任务可优先调度到同一 Worker，以复用缓存，但不能以缓存亲和性替代正确性。

### 6.1 Mount 生命周期

- Workspace Mount Supervisor 负责 Mount 创建、健康检查、异常恢复和释放。
- Mount 异常时，Worker 必须阻止新的 Sandbox 使用该挂载点。
- 不能只检查挂载目录是否存在；需要检测 FUSE Client 和实际读写能力。
- Sandbox Runtime 管理 Bind Mount 生命周期；Workspace Service 管理 Space 的业务生命周期。
- Sandbox 不应自行启动 FUSE，也不应获得 Mount 管理权限。

### 6.2 Worker 故障与恢复

Worker 故障后：

- 已写入并持久化的 Space 文件应继续可访问。
- 本地缓存丢失只影响性能。
- 尚未写入持久化存储的临时数据可能丢失。
- 正在进行的 Execution 是否恢复，由 Execution / Sandbox Runtime 决定；不能把文件系统可重新挂载等同于 Execution 已恢复。
- Mount 故障、Worker 失联和 Sandbox 故障需要分别建模和观测。

## 7. MVP 并发策略

MVP 优先选择简单、可解释、可安全落地的策略，不建设完整的 Working Copy / Change Set / Merge 系统。

### 7.1 直接共享 Space

- Sandbox 直接读写被授权的 Space。
- 写入成功后直接成为 Space 中的持久化文件内容。
- 不增加必须由用户执行的“提交 Artifact”步骤。
- 不要求每次 Agent 修改都创建独立候选版本。
- Sandbox 销毁不影响已经写入 Space 的文件。

### 7.2 单写入者约束

MVP 建议通过 Runtime / Workspace Service 做全局写入协调：

- 同一个 Space 同一时间最多允许一个活跃写入任务。
- 多个只读任务可以并行。
- 用户通过 UI 修改文件也必须纳入写入协调，不能只限制 Agent。
- 写入协调必须跨 Worker 生效，不能依赖单个 Worker 的进程内锁。
- 不支持同一 Space 内多个写入任务并发修改同一份文件。
- 不提供自动冲突合并。

Space 粒度的单写入者可能偏保守，但它能避免 MVP 过早引入复杂的文件级冲突处理。未来可根据真实并发需求细化到目录或资源粒度。

### 7.3 故障安全原则

**不能把一个 Redis 锁或 TTL 租约当作已经实现了可靠的写入隔离。**

如果 Worker 网络分区，控制面可能认为写入租约已过期，但旧 Worker 上的 Sandbox 仍可能访问共享文件系统。普通文件系统写入不会自动校验 Workspace Service 发出的 fencing token。

因此：

- 写入权转移前必须确认旧 Worker / Sandbox 已被可靠隔离，或通过基础设施能力确保旧写入者无法继续写入。
- 无法确认隔离时，宁可暂时阻止新写入，也不能贸然接管。
- MVP 可以先采用保守的故障处置：标记 Space 写入不可用，完成旧节点隔离后再恢复。
- 未来若要支持更细粒度租约，必须把 fencing 落到真正执行写入的存储/挂载路径，而不只是数据库中的一个 token。

## 8. 服务职责建议

| 组件 | 主要职责 |
|---|---|
| Space Service | Personal / Project Space 生命周期、成员、权限、配额和业务元数据 |
| Workspace Service | Space 文件访问、挂载授权、写入协调和 Provider 抽象 |
| Storage Provider | 持久化文件系统元数据与文件内容 |
| Worker Scheduler / Supervisor | Worker 注册、健康状态、资源调度、故障隔离 |
| Mount Supervisor | Worker 上 Mount Client 的创建、健康检查和恢复 |
| Sandbox Runtime | Sandbox 生命周期、隔离和授权目录 Bind Mount |
| Execution Runtime | Execution 状态、恢复、Checkpoint 和执行事实 |

MVP 不要求把这些职责全部拆成独立微服务。可以先作为现有 Runtime / Service 内部模块实现，边界清晰比服务数量重要。

## 9. MVP 实施范围

建议顺序：

1. 明确 Personal Space / Project Space 的用户体验、目录操作和权限边界。
2. 统一文件访问接口，清理对 Worker 本地路径的持久化依赖。
3. 抽象 Storage Provider，保留 Local Provider 用于开发和单节点。
4. 验证共享持久化文件系统及多节点访问；JuiceFS + S3 作为优先候选。
5. 建设 Worker Mount Supervisor 和挂载健康检查。
6. Sandbox 仅挂载授权 Space 目录，不暴露存储凭证。
7. 建立跨 Worker 的 Space 写入协调；MVP 同一 Space 单写、多读。
8. 验证 Worker 故障、Mount 故障、Sandbox 销毁和恢复场景。
9. 再逐步接入用户文件管理 UI 和 Agent 文件工具。

## 10. 暂缓能力（不代表产品不做）

- Working Copy、Base Version、Candidate、Change Set、Diff / Merge 完整体系。
- 同一 Space 内多写入者并行修改。
- 文件级或目录级复杂租约与冲突仲裁。
- 实时多人协同编辑。
- 完整 Git 产品化工作流。
- 复杂跨 Space 联合挂载和目录快照。
- 多种 Sandbox Provider（Kubernetes、VM、物理机等）。
- 高级文件版本、审阅、发布和交付工作台。

这些能力可以在 MVP 后根据真实需求逐步引入；当前不应让它们阻塞基础文件空间闭环。

## 11. 待验证问题

1. 一个共享文件系统承载所有用户和 Project Space，还是按租户 / Space 拆分文件系统。
2. 候选文件系统在目标部署环境下的元数据吞吐、目录规模、缓存和多客户端一致性表现。
3. Metadata Engine 的高可用、备份、恢复和灾难演练方案。
4. Space 级单写入者的协调粒度和用户手动编辑时的交互。
5. Worker 网络分区后如何可靠隔离旧 Sandbox / Mount。
6. Space 删除、回收站、配额、快照和恢复策略。
7. 大目录挂载与目录遍历、搜索、索引之间的性能边界。
8. 外部 Git Repository 与 Space 文件的关联方式及其权限边界。

## 12. 与其他文档的关系

- [产品战略基线](./product-strategy.md)：产品定位与个人/项目空间。
- [领域模型总览](./domain-model.md)：Project、Conversation、Work、Execution 的边界。
- [架构决策记录](./decision-log.md)：已确认决策与待验证事项。
- [旧 Artifact 文件设计](./artifact-workspace-design.md)：历史方案，MVP 文件空间设计已由本文取代。
- [Project Artifact 并发协作设计](./project-artifact-collaboration-design.md)：未来可选的高级并发协作能力，当前不属于 MVP。

---

## 13. 核心不变量

- Space 是长期文件归属与共享边界。
- Workspace 是访问能力，不是 Worker 本地目录。
- Storage 是持久化事实来源。
- Sandbox 是隔离执行环境，不拥有 Space 数据。
- Worker 本地盘不保存唯一副本。
- 需要长期保存的文件必须写入 Space。
- MVP 同一 Space 单写、多读；不做自动合并。
- 租约过期不等于旧写入者已被隔离。
