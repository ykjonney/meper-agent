# Artifact & Workspace 现有代码差距审查

> 对照文档：`docs/product-design/artifact-workspace-design.md`
>
> 审查分支：`feature/execution-model`
>
> 状态：**Initial Code Audit（初步代码审查，非完整实现审计）**
>
> 日期：2026-11-27
>
> 本文基于当前分支关键文件的读取结果。未逐一检查所有 API、前端组件、索引、迁移脚本和测试，因此结论用于确定下一轮审查和实施顺序，不应视为完整代码清单。

## 1. 总体结论

当前代码已经有可复用的文件存储和文件引用基础，但 Workspace 和 File Library 仍是两套体系，且 Workspace 仍主要以 Session 为目录身份。距离目标模型的主要差距不是缺少一个文件表，而是缺少统一的 Workspace 身份、Workspace 与 Conversation 的 Binding、文件内容版本和 Workspace Revision。

建议采取渐进演进，不推倒重来：

- 保留现有 FileStorage 抽象并扩展其能力。
- 评估 FileRef 演进为 Artifact 的路径，优先复用现有 ID、元数据和 FileUsage。
- 保留 WorkspaceLayout / CloudLayout / LocalLayout 的环境策略职责。
- 新增持久化 Workspace 元数据和 Binding。
- 将当前 Session Workspace 作为迁移来源与兼容层，逐步切换到 Workspace ID。
- 不在第一阶段实现复杂 ACL、跨 Workspace Reference 或内容血缘。

## 2. 现状与差距

### 2.1 Workspace 仍是 Session 级目录

相关文件：
- `backend/app/engine/tool/workspace.py`
- `backend/app/services/session_service.py`
- `docs/workspace.md`

现状：
- Cloud Workspace 路径为 `{WORKSPACES_ROOT}/{user_id}/{session_id}/`，包含 input、output、tmp。
- WorkspaceManager 的核心 API 是 get/create/delete_session_workspace 风格，目录路径从 user_id 和 session_id 推导。
- Local 模式通过 Session.local_dir 接入用户指定目录。
- 同一个 Session 多轮执行复用该目录。

差距：
- 目标 Workspace 是独立持久化资源，不能以 Session ID 作为身份。
- 目前缺少 Global Workspace / Project Workspace 的正式持久化记录。
- 缺少 Conversation 到 Primary / Additional Workspace 的正式 Binding。
- Session 生命周期和 Workspace 生命周期仍有耦合风险。

建议：
- 新增 Workspace 元数据模型与 Workspace ID。
- 新增 WorkspaceBinding（Conversation、Workspace、Primary/Additional 等必要字段）。
- Session 创建时不再创建新的持久化 Workspace，而是解析或创建默认 Workspace Binding。
- 迁移期间保留旧路径解析，先将旧 Session Workspace 纳入迁移映射，再逐步切换。
- Local Workspace 应作为 Workspace Backend / Placement 的一种接入方式评估，不应继续只靠 Session.local_dir 表达长期身份。

### 2.2 FileRef / FileUsage 已具备一等文件和引用基础

相关文件：
- `backend/app/models/file_library.py`
- `backend/app/services/file_service.py`

现状：
- FileRef 有稳定 ID、owner_user_id、storage_key、name、size、mime_type、sha256、origin 和 status。
- FileUsage 记录 FileRef 被消息、Workflow、定时任务、知识库等消费者引用。
- FileService 提供创建、读取、按 Owner 查询、软删除/强制删除和 Usage 管理。
- FileRef 的设计本身独立于 Session / Workflow 消费者。

可复用：
- FileRef 是 Artifact 的重要迁移基础，尤其是稳定文件 ID、元数据、来源和内容 Hash。
- FileUsage 可以继续表达消息附件、知识库等业务引用，但不应直接等同于 Workspace Entry 或 Work Result。

差距：
- FileRef 目前没有 workspace_id 和路径作为 Workspace 内身份。
- 没有 Artifact Version 历史；当前 FileRef 代表一个当前文件内容对象。
- FileUsage 是消费者引用，不表达 Workspace 的目录结构、当前 Revision 或文件变更历史。
- 强制删除会级联删除 Usage 和物理文件，需要与未来版本/Blob 引用保护机制协调。

建议：
- 不要另起一套与 FileRef 完全无关的 Artifact 文件表。
- 设计迁移方案，将 FileRef 平滑演进为 Artifact 元数据，或让 Artifact 在初期包装/引用 FileRef；选择前需检查所有调用方和 API 契约。
- Workspace Entry 应是独立的路径记录，不能把 FileUsage 直接改名当 Entry。
- 引入 ArtifactVersion 后，当前 FileRef 的 storage_key / sha256 可以成为初始版本的内容定位信息。
- 物理 Blob 删除必须改为引用计数/可达性检查或等价安全机制，不能简单按单个 FileRef 强删。

### 2.3 FileStorage 已有抽象，但能力偏单文件 CRUD

相关文件：
- `backend/app/services/file_storage.py`

现状：
- FileStorage 抽象 save/load/delete/exists/get_size。
- LocalFileStorage 使用安全路径解析，复用 WorkspaceManager 的工作区根目录。
- 当前实现以 storage_key 定位文件，适合做第一阶段 Local Backend。

可复用：
- Storage Provider 的基本抽象已经存在。
- LocalFileStorage 可作为 MVP 的初始 Provider。

差距：
- 没有显式 Blob / Content Addressed Storage 接口。
- save 当前是按 key 写入单份内容，尚无不可变 Blob 语义。
- 缺少原子提交、临时写入后发布、Blob 元数据/校验等 Revision 提交所需能力。

建议：
- 保留 FileStorage 接口并逐步演进，不要再建立平行的 Storage Provider。
- 第一阶段可先实现不可变版本对象的存储 key；内容寻址去重可以作为后续优化，不必阻塞统一 Artifact。
- 后续补充原子写入/校验与 Blob 生命周期管理。

### 2.4 input / output / tmp 是执行环境布局，不应继续成为三种文件实体

相关文件：
- `backend/app/engine/tool/workspace.py`
- `docs/workspace.md`

现状：
- CloudLayout 使用 input（只读附件）、output（产物）、tmp（工作目录）三种目录角色。
- LocalLayout 是用户指定 root 的本地目录树。
- WorkspaceLayout 负责路径解析、角色校验和环境描述；Sandbox 负责执行。

判断：
- 这些目录是当前 Agent 执行环境的路径/安全策略，不应因此产生三种不同 Artifact 类型。
- 统一 Artifact 后，文件仍可记录在 Workspace 的普通目录树中；工具可继续按路径和策略限制访问。

建议：
- 保留 Layout 的环境描述和路径安全职责。
- 逐步弱化 output-only 写入规则，改为明确的 Workspace 路径写权限策略；但需要结合现有 Prompt、工具和 Sandbox 测试迁移，不能直接删除旧规则。
- input 附件的只读约束可作为文件/路径访问策略继续保留，不要求独立文件实体。

### 2.5 Session 删除目前承担 Workspace 清理职责

相关文件：
- `backend/app/services/session_service.py`

现状：
- Session 创建时（非 local 模式）自动创建 Session Workspace。
- Session 删除路径包含 Workspace 清理逻辑（应继续检查完整函数与关联调用，确认所有清理分支和失败策略）。

差距：
- 目标要求 Workspace 生命周期独立于 Session。
- 直接移除清理可能造成旧 Session Workspace 孤儿目录；继续级联删除又会违反新生命周期。

建议：
- 新旧 Workspace 分阶段兼容。
- 对新 Workspace Binding，删除 Session 只解除 Binding，不删除 Workspace。
- 旧 Session Workspace 在迁移完成前按旧策略或明确的保留策略处理。
- 数据迁移必须先建立 Workspace 元数据与 Session 目录映射，并验证文件清单和内容 Hash，再切换读取路径。
- 不要在同一个发布步骤中同时改目录身份、删除逻辑和存储布局。

### 2.6 Execution ResourceBinding 已有资源关联机制，但缺少 Workspace Revision 语义

相关文件：
- `backend/app/engine/execution/models.py`

现状：
- Execution 有 ResourceBinding，resource_type 可为 workspace，包含 resource_id、provider、provider_resource_id、fencing_token 和 lifecycle_state。
- 这是 Execution 与 Workspace 资源显式关联的良好基础。

差距：
- Execution 模型本身没有明确的 workspace_id / workspace_revision_id 快照字段。
- ResourceBinding 目前描述资源绑定和生命周期，不表达本次执行基于哪个 Workspace Revision 读取、提交到哪个 Revision。

建议：
- ResourceBinding 继续负责 Execution 与 Workspace Runtime/Provider 资源关联。
- 在需要时为 Workspace 使用上下文补充 workspace_id、base_revision_id、committed_revision_id 等信息；具体放在 ResourceBinding metadata、Execution context 还是独立 WorkspaceExecutionBinding，应在实现设计时选最小方案。
- 保留 fencing 机制，避免再造一套执行租约系统。

## 3. 建议复用与新增清单

| 领域 | 现有基础 | 建议 |
|---|---|---|
| 文件实体 | FileRef | 演进/兼容为 Artifact，不平行重建 |
| 文件业务引用 | FileUsage | 保留，用于消费者引用 |
| 存储抽象 | FileStorage / LocalFileStorage | 复用并扩展不可变版本/Blob 能力 |
| Workspace 路径策略 | WorkspaceLayout / CloudLayout / LocalLayout | 保留 |
| Workspace 身份 | 目前主要由路径推导 | 新增 Workspace 元数据和稳定 ID |
| Conversation 绑定 | Session ID 隐式决定目录 | 新增 WorkspaceBinding |
| 目录项 | 当前文件路径存在于物理目录 | 新增 Workspace Entry 元数据/Revision 清单 |
| 文件版本 | FileRef 当前内容 | 新增 ArtifactVersion |
| Workspace 快照 | snapshot 仍为预留 | 实现 WorkspaceRevision |
| 文件变更 | 部分文件操作和日志 | 新增统一 Change 事实记录 |
| Work 成果 | 尚需核实 Work 数据模型与文件调用 | 新增 Work-Artifact 关联 |
| Execution 资源 | ResourceBinding | 复用，补充 Revision 关联上下文 |

## 4. 推荐实施顺序

### Phase 0：补齐代码审查

在写迁移代码前，还需要检查：
- 所有 FileService / FileRef / FileUsage 调用点和 API。
- 上传、下载、消息附件、Workflow 输出和知识库导入路径。
- Workspace 创建、删除、扫描、读写、Sandbox bind mount 的所有调用点。
- Work 领域模型及 Work Result 的现有实现。
- 当前 MongoDB 索引和数据迁移/回填方式。
- 对应前后端文件列表、下载和结果展示页面。

### Phase 1：建立 Workspace 身份，不改变现有文件读写行为

- 新增 Workspace 元数据。
- 新增 WorkspaceBinding。
- Global Workspace / Project Workspace 创建和解析。
- Session 通过 Binding 获取 Workspace。
- 旧 Session Workspace 仍可兼容运行。

### Phase 2：统一 Artifact 与 Workspace Entry

- 确认 FileRef 到 Artifact 的兼容方案。
- 建立 Workspace Entry（路径、Artifact、当前 Version）。
- 让 Workspace Explorer 与 File Library 逐步读取统一模型。
- 旧 input/output/tmp 目录先通过适配层接入，不立即改变物理布局。

### Phase 3：版本、Revision 与 Change

- 新增 ArtifactVersion。
- 新增 WorkspaceRevision。
- 建立统一文件变更提交通道。
- 实现冲突检测、历史版本和回收站。
- 再逐步引入内容寻址和 Blob 去重。

### Phase 4：Work 与用户体验

- Work-Artifact 交付关联。
- Agent 声明成果协议。
- Work Results、Change Viewer、Artifact Library。
- 完成 Session 删除只解绑、不删除正式 Workspace 的行为切换。

## 5. 风险与注意事项

1. **双系统并存风险**：迁移期间 FileRef、Workspace 物理文件和 Artifact Entry 可能短期并存，必须定义唯一事实来源和回填校验。
2. **数据丢失风险**：Session 删除逻辑和文件强制删除必须在版本/Blob 引用保护到位前保持谨慎。
3. **路径语义风险**：CloudLayout 的 input/output/tmp 权限规则已注入 Agent Prompt，改变前必须更新工具行为、Prompt 和测试。
4. **本地 Workspace 风险**：LocalLayout 直接操作用户指定目录，不能未经安全审查就纳入与托管 Workspace 相同的写入/版本流程。
5. **并发风险**：当前文件锁和执行 fencing 各有职责，Workspace Revision CAS 不能仅依赖进程内锁。
6. **范围膨胀风险**：不要把跨 Workspace Reference、复杂 ACL、实时协同编辑或完整企业内容治理带入本轮实现。

## 6. 初步审查结论

当前最重要的架构缺口按优先级排列：

1. Workspace 从 Session 级目录身份转为独立持久化资源。
2. 建立 Conversation 与 Workspace 的显式 Binding。
3. 统一 FileRef / Workspace 物理文件为 Artifact 视图和引用模型。
4. 建立 Artifact Version 与 Workspace Revision 的版本事实。
5. 统一文件操作变更通道，并安全处理 Session 删除与回收站。
6. 最后实现 Work Results / Explorer / Change Viewer / Library 的体验闭环。

不要先做 UI，也不要先全面重写 FileService。应先把 Workspace ID、Binding 和旧数据迁移策略定清楚。


## 7. 2026-12-03 补充审查：并发协作设计与当前实现的差距

> 本节基于 `prototype/personal-project-workspace` 分支的定向代码复查，补充并发协作设计审查。它不是完整全仓实现审计，也未运行本地构建或测试。

### 7.1 当前实现中可复用的基础

| 现有实现 | 已具备能力 | 对新设计的价值 |
|---|---|---|
| `FileRef` / `FileUsage` | 稳定文件 ID、Owner、元数据、SHA-256、来源和消费者引用 | 可作为 Artifact 身份与引用模型的迁移基础 |
| `FileService` | 文件创建、读取、Owner 列表、软删除/强制删除、Usage 管理 | 可渐进演进，不应另建平行文件服务 |
| `FileStorage` / `LocalFileStorage` | 存储后端抽象和本地实现 | 可作为版本内容存储的起点 |
| `WorkspaceManager` | Session / Task 工作目录创建、路径安全解析、清理 | 可复用执行环境路径管理，但不能继续充当持久化 Workspace 身份 |
| `WorkspaceLayout` | Cloud / Local 路径策略、读写角色和 Sandbox 路径映射 | 保留环境与安全策略职责 |
| `file_mutation_lock` | 同一物理路径的进程内与跨进程互斥 | 保护单路径读改写临界区，避免并发工具调用造成文件损坏 |
| `ResourceBinding` | Execution 与 workspace 等运行资源的显式绑定、fencing 和生命周期 | 可扩展运行资源与持久化 Workspace / Revision 的关联 |

### 7.2 需要特别区分：现有文件锁不是产品级并发版本控制

当前 `file_mutation_lock` 的职责是对同一物理文件路径串行化写操作，避免两个工具在同一文件上读改写时互相覆盖或造成内容损坏。

它不能替代本设计的乐观并发控制：

- 两个 Working Copy 如果位于不同物理目录，文件锁不会识别它们实际修改的是同一个逻辑 Artifact。
- 文件锁没有记录修改开始时的 Base Version。
- 文件锁不会在提交时比较 Base Version 与当前正式版本。
- 文件锁不保留冲突候选，不生成合并建议，也不决定谁有权采纳。

因此两种机制应同时存在、职责不同：
- 文件锁：保护执行副本内的物理文件读改写安全。
- 版本检查 / CAS：保护共享 Artifact 正式版本的并发提交正确性。

### 7.3 当前关键缺口已由代码确认

1. **Workspace 身份仍然以 Session / Task 路径为中心。**
   - Cloud 路径由 `user_id/session_id` 或 `user_id/tasks/task_id` 推导。
   - Session 创建时创建 Session Workspace。
   - Session 删除时会清理对应 Workspace 目录和 Sandbox。
   - 尚未看到稳定 Workspace ID、Global / Project Workspace 元数据及 Conversation Binding 的实现。

2. **FileRef 还不是不可变版本化 Artifact。**
   - FileRef 保存单份当前文件内容的 storage_key、sha256 和元数据。
   - FileService 的创建流程为每个 FileRef 写入一个存储 key。
   - 当前没有 ArtifactVersion 历史、Workspace Entry、WorkspaceRevision 或统一 Change 事实记录。
   - FileUsage 是消费者引用，不等于目录项或 Work Result。

3. **FileStorage 仍是可变单 key CRUD。**
   - 当前接口为 save/load/delete/exists/get_size。
   - LocalFileStorage.save 对目标路径直接写入数据。
   - 尚未体现不可变内容版本、候选内容暂存、原子发布或基于 Revision 的提交能力。

4. **Execution ResourceBinding 没有版本快照语义。**
   - 当前包含 resource_type、resource_id、provider、provider_resource_id、fencing_token 和 lifecycle_state。
   - 未见 base_workspace_revision、committed_workspace_revision 等正式字段。
   - 不建议现在直接把这些字段全部塞入 ResourceBinding；应在运行时设计阶段选择最小关联方式。

5. **Working Copy / Candidate / Change Set 尚未形成产品和运行时闭环。**
   - 当前执行目录可作为未来 Working Copy 的物理承载候选，但它不等于具备 Base Version、提交、候选保留和采纳状态的 Working Copy。
   - 当前没有 Change Set 的依赖范围、整体校验和采纳语义。
   - 也没有统一的提交 API 或服务协调单文件与多文件变更。

6. **ProjectSpace 和冲突演示仍为前端模拟。**
   - `ProjectSpace.tsx` 中项目、成员、知识和 Artifact 均来自静态数组。
   - 发布成果仅更新本地 React 状态，没有调用后端发布服务。
   - 冲突入口是演示按钮，不是实际文件提交失败事件。
   - `SharedResourceConflictDemo.tsx` 用预设字符串模拟版本，Diff / Merge 并非真实文件差异算法；合并内容由演示逻辑拼接。
   - 原型中的“替换当前版本”等按钮没有接入真实权限检查和项目 Work 负责人授权。
   - 因此该原型可用于讨论交互，不可作为并发机制已实现的证据。

### 7.4 新设计对现有机制的修正

此前 Artifact & Workspace 设计中“自动版本”容易被理解为文件写入即更新正式版本。结合 Project 并发协作原则，需要明确区分：

- Working Copy 内部保存：只更新该修改者的工作内容，不创建 Project 正式版本。
- Candidate 形成：记录本次准备提交的候选内容和 Base Version。
- Candidate 提交检查：验证权限、Base Version 和 Change Set 一致性。
- 正式采纳：只有成功通过检查并完成必要授权后，才创建不可变 Artifact Version，并更新 Workspace 当前映射。
- 冲突候选：保留但不改变当前正式版本；后续合并候选必须基于最新正式版本重新检查。

建议在后续修订 `artifact-workspace-design.md` 时，将“自动版本”限定为“正式采纳后自动生成版本”，避免与 Working Copy 的自动保存混淆。

### 7.5 实施顺序建议（更新）

不建议直接开始做 ProjectSpace 冲突 UI，也不建议先把现有文件锁改成全局锁。建议顺序：

1. **先明确持久化 Workspace 身份与迁移边界**：Workspace ID、Owner / scope、Conversation Binding、旧 Session Workspace 映射。
2. **明确 Artifact 与 Workspace Entry 的身份关系**：复用 FileRef 的 ID / 元数据 / Usage，避免双重文件实体；目录路径由 Entry 管理。
3. **建立不可变 Artifact Version 和安全内容存储**：先支持版本内容独立保存，不必一开始做内容寻址去重。
4. **建立共享版本提交入口**：Candidate + Base Version + 原子 CAS；提交成功才更新当前版本。
5. **增加 Working Copy 与冲突候选保留**：执行副本关联逻辑 Artifact 和 Base Version。
6. **再实现 Change Set**：先支持同一 Workspace / 一致性域内多文件整体检查与采纳；跨存储域暂不承诺原子性。
7. **最后接入 Project UI**：共享 Artifact 列表、修改活动、候选状态、Diff、冲突处理和有权限者确认。

### 7.6 当前审查结论

现有项目不是从零开始：FileRef、FileUsage、FileStorage、WorkspaceLayout、WorkspaceManager、Execution ResourceBinding 都有复用价值。

但当前实现与目标产品能力之间仍有明显差距。最关键的不是再加一个文件锁或把演示按钮改成真实按钮，而是建立一条统一、可校验的正式内容提交链路：

`Working Copy → Candidate → Permission / Base Version Check → (Conflict Resolution) → Adopted Artifact Version`

Change Set 在此链路上负责将相互依赖的多个 Artifact 修改作为一个一致性单元处理。

本轮只补充审查文档，没有修改业务代码，也没有验证构建或测试。


## 8. 设计收敛：从持久化 Workspace 转向 Artifact 归属与运行时副本

2026-12-03 根据产品实际使用和多节点部署要求，重新审视此前“新增持久化 Workspace + WorkspaceBinding + WorkspaceEntry + WorkspaceRevision”的建议。此前方案容易把运行时目录管理扩大成一套用户不需要理解的业务对象。本轮修订后的方向见 [Artifact 文件与多节点协作设计](./artifact-workspace-design.md)。

### 8.1 修订后的核心判断

- 用户真正需要的是个人文件和 Project 文件，不需要先创建 Workspace。
- Artifact 是统一文件身份；通过 User / Project scope 表达归属和访问边界。
- Workspace 继续作为 Sandbox / Execution 的运行时目录，不作为 MVP 持久化文件聚合根。
- Conversation 根据其 User / Project 上下文解析文件范围，不新增通用 WorkspaceBinding。
- 不建设 WorkspaceEntry：路径直接作为 Artifact 可变元数据。
- 不建设 WorkspaceRevision：MVP 先通过 ArtifactVersion 和必要的 Change Set 满足版本与一致性需求。
- Change Set 只用于多个相互依赖的文件，不强制用于单文件修改。

### 8.2 多节点必要条件

1. Artifact ID 和 Version ID 必须稳定，不能由节点路径推导。
2. 数据库保存元数据和当前版本指针，作为并发提交的事实来源。
3. 文件内容写入所有执行节点可访问的持久化 Storage Provider。
4. Worker 本地磁盘只用于临时工作副本和缓存。
5. 单文件提交通过数据库 CAS / 条件更新实现；不能依赖本地文件锁。
6. 候选内容先持久化，再更新元数据指针；失败产生的孤儿内容异步清理。
7. 节点故障后，可从已提交 ArtifactVersion 重建工作副本；未持久化的临时改动不承诺自动恢复。

### 8.3 现有代码复用方向修订

| 现有模块 | 修订后职责 |
|---|---|
| FileRef / FileUsage | 演进为 Artifact 身份和引用关系 |
| FileService | 统一文件入口，增加版本和条件提交 |
| FileStorage | 提供不可变内容读写；增加共享对象存储 Provider |
| WorkspaceManager | 只管理 Session / Task / Execution Sandbox 运行目录 |
| WorkspaceLayout | 继续负责 Sandbox 路径、安全与读写角色 |
| file_mutation_lock | 只保护执行副本内物理文件读改写 |
| ResourceBinding | 绑定 Execution 运行资源；按需记录 Artifact / Base Version 引用 |

### 8.4 对此前审查结论的修正

此前 Phase 1 建议先新增持久化 Workspace 元数据和 WorkspaceBinding。该建议不再作为 MVP 前置步骤。

新的首要步骤是：
1. 确认 FileRef 到 Artifact 的身份演进与 scope 迁移。
2. 验证共享 Storage Provider 的多节点读写。
3. 实现 ArtifactVersion 和单文件 CAS 提交。
4. 将 Agent 文件工具统一接入隔离副本与候选提交。
5. 在单文件闭环稳定后再实现多文件 Change Set。

本修订属于设计建议，尚未修改业务代码；实施前仍需完成所有 FileRef / FileService / Workspace 调用点审查及数据迁移方案。
