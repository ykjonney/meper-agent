# Artifact 文件与多节点协作设计

> 状态：**Proposed Design（产品方向待逐项确认）**
>
> 日期：2026-12-03
>
> **状态变更（2026-12-03）：Superseded for MVP。** 本文是此前 Artifact / Working Copy / Change Set 中心方案的历史记录。当前 MVP 以 Personal Space / Project Space 作为长期文件空间，直接共享 Space 并采用 Space 级单写多读；请以 [Space、Workspace、Storage 与 Sandbox 设计](./space-workspace-storage-design.md) 为准。本文中的 ArtifactVersion、Working Copy、Change Set 等能力可作为未来增强方向保留。

## 1. 设计结论

**产品层以 Artifact 作为统一文件/成果对象；Project 或 User 决定访问归属；Execution 使用隔离的临时工作副本；正式修改通过版本检查后采纳。**

MVP 不单独建设持久化 Workspace 业务实体，也不要求用户理解 Workspace、Revision、Blob、CAS、Git 等技术概念。

用户实际看到的是：
- 个人文件与成果；
- Project 共享文件与成果；
- Agent 正在修改的内容；
- 修改是否已提交、是否冲突、是否需要确认；
- 文件的当前版本和历史版本。

平台内部需要稳定 Artifact ID、不可变版本、共享持久化存储和原子提交检查，以支持多节点和并发执行。

## 2. 产品使用模型

### 2.1 文件放在哪里

文件按实际使用归属两类：

- **Personal Artifact**：属于用户个人，默认只有用户及其授权 Agent 可访问。
- **Project Artifact**：属于一个 Project，按 Project 成员权限访问。

不要求用户先创建 Workspace 再放文件。个人 Agent 使用个人文件；Project Conversation / Project Work 在权限允许时使用 Project 文件。

Project 未配置独立代码仓库或外部存储时，仍可直接使用平台管理的 Project Artifact。Git Repository 是可选的外部协作资源，不是 Project 文件系统的前提。

### 2.2 个人成果发布到 Project

发布不是把个人 Conversation、Work 或执行目录公开，也不是把原个人文件的权限直接改成项目共享。

发布时创建 Project 侧的 Artifact 和初始版本，记录来源 Artifact / Version。此后两边独立演进：
- 个人文件后续修改不自动改变 Project 版本。
- Project 文件后续修改不回写个人文件。
- 用户再次发布时，明确选择发布新版本或形成新的项目成果。

这样保持个人隐私边界，也避免两个权限域共享同一可写文件造成复杂授权。

### 2.3 文件夹与路径

文件夹主要用于用户组织文件，不需要单独的 Folder 领域实体。MVP 可将路径作为 Artifact 在所属范围内的可变元数据，并以所属范围 + 规范化路径建立唯一约束。

路径不是文件身份。重命名或移动不改变 Artifact ID，也不产生新的内容版本；操作应留下可追溯记录。

## 3. 最小领域模型

MVP 只需要以下持久化核心对象：

### 3.1 Artifact

代表一份有稳定身份、可被引用的文件或成果。

建议字段：
- `artifact_id`
- `scope_type`：`personal` / `project`
- `scope_id`：user_id 或 project_id
- `name`、`path`、`mime_type`
- `current_version_id`
- `created_by`、`created_at`、`updated_at`
- `status`：active / trashed

不另建 ProjectResource、WorkspaceFile、WorkspaceEntry 等同义文件对象。现有 FileRef 应优先演进或兼容为 Artifact 身份，避免两套文件实体长期并存。

### 3.2 ArtifactVersion

代表 Artifact 某一份不可变内容。

建议字段：
- `version_id`、`artifact_id`
- `content_key`（指向持久化存储中的不可变内容）
- `sha256`、`size`、`mime_type`
- `created_by`、`created_at`
- `change_summary`（可选）
- `source_execution_id` / `source_change_set_id`（可选来源）

正式版本不可原地覆盖。恢复旧版本时创建一个新版本并更新当前版本指针，而不是改写历史。

### 3.3 Change Set（仅用于相关的多文件修改）

Change Set 是一组需要一起检查和采纳的文件修改，不是新的文件存储、Workspace 或 Work。

只在多个文件存在依赖、需要保持一致时使用。单文件修改不必为了统一形式强制创建 Change Set。

建议记录：
- `change_set_id`
- `scope_type` / `scope_id`
- `created_by`、`source_work_id`、`source_execution_id`
- 每个文件的 `artifact_id`、`base_version_id`、候选内容引用
- 状态：draft / submitted / conflict / adopted / rejected / abandoned
- 提交说明与处理结果

Change Set 的候选内容在采纳前不改变 Artifact 当前版本。相互依赖的修改默认整体采纳；Agent 能证明部分修改互相独立时，可以拆成多个 Change Set。

### 3.4 不作为独立业务对象的内容

以下概念不作为 MVP 的持久化业务实体：
- **Workspace**：保留为 Sandbox / Execution 的运行时工作目录概念，不作为用户文件的归属实体。
- **WorkspaceBinding**：Conversation 的文件范围由其所属 User / Project 上下文解析；特殊跨范围访问通过显式授权或文件引用处理，不先建设通用 Binding 对象。
- **WorkspaceEntry**：路径和 Artifact 关系直接保存在 Artifact 元数据中。
- **WorkspaceRevision**：不维护整个目录树的全局快照；文件内容版本和必要的 Change Set 足以支持 MVP。
- **ProjectResource**：不与 Artifact 重复建模。
- **独立 Change 领域对象**：MVP 可通过 ArtifactVersion、路径变更记录和 Change Set 历史满足追踪，不先建设泛化事件对象。

若未来出现真正需要整体目录快照、复杂挂载或多范围组合工作区的用户场景，再引入相应模型，不预先实现。

## 4. Agent 和用户如何修改文件

### 4.1 执行时使用独立工作副本

Agent 不直接修改共享正式版本。Runtime 为本次执行准备隔离的工作目录：
- 从指定 Artifact 当前版本读取内容。
- 记录本次修改的 Base Version。
- Agent 在自己的 Sandbox / Execution 工作副本中读写。
- 其他 Agent 或用户可以同时建立自己的副本。

工作副本是运行时文件，不等于新的 Artifact，也不自动成为项目共享内容。

### 4.2 提交候选

Agent 或用户提交修改时，Runtime 将候选内容写入持久化存储，再尝试更新正式版本。

单文件提交的核心检查：

`Artifact.current_version_id == submitted.base_version_id`

- 相等：在权限检查通过后，以原子条件更新创建新 ArtifactVersion 并更新 current_version_id。
- 不相等：不更新当前版本，候选内容保留，进入冲突处理。
- 内容未变化：不创建重复内容版本。
- 同一候选重复提交：使用幂等提交标识，避免重试创建重复版本。

### 4.3 冲突处理

冲突后：
1. 保留当前正式版本。
2. 保留提交者的候选内容及 Base Version。
3. 展示当前版本与候选版本的差异。
4. 可由 Agent 生成合并候选，但不得将建议自动当作正式版本。
5. 有相应权限的人确认采纳，或选择保留当前版本、另存为新 Artifact。
6. 最终采纳前重新检查最新 current_version_id 和权限；若期间又有新版本，必须重新比较。

按内容类型选择策略：
- 文本/代码：提供 Diff；可生成自动合并候选，语义冲突需人工判断。
- Office/结构化文件：未来由格式适配器提供结构化比较；MVP 可保留候选并人工选择。
- 图片、PDF、视频及其他二进制：MVP 不承诺自动合并，提供版本选择或另存为新 Artifact。

人和 Agent 使用同一套基础版本检查与候选保留规则。

## 5. 多文件一致性与 Change Set

Change Set 仅在多个文件必须共同成立时使用。

### 5.1 同一一致性范围

若一组 Artifact 的元数据位于同一支持事务的数据库一致性范围：
1. 先把候选内容上传为不可变对象。
2. 在数据库事务中检查所有 Artifact 的 Base Version。
3. 检查权限及必要审批。
4. 全部检查通过后，一次性更新所有 current_version_id，并记录采纳结果。
5. 事务失败时不更新任何正式版本；已上传但未被引用的候选对象由后台清理。

### 5.2 跨存储或跨仓库

不承诺跨独立数据库、外部 Git Repository、Office 服务等进行分布式原子提交。

此类工作应拆分为多个可独立采纳的 Change Set / 阶段，并清楚展示部分成功、待处理和失败状态。不要把分布式事务引入 MVP。

## 6. 多节点运行与存储

### 6.1 持久化事实不在执行节点本地

多节点部署下：
- 数据库保存 Artifact、Version、权限范围和当前版本指针。
- 共享对象存储保存不可变文件内容。
- Worker / Sandbox 本地磁盘只用于缓存、临时工作副本和运行中数据。
- 不把本地绝对路径、容器路径或节点名称写成 Artifact 的持久化身份。

MVP 可以使用现有 LocalFileStorage 支持开发和单节点运行；多节点生产部署必须配置所有 Worker 可访问的共享对象存储或等价共享持久化存储。仅有各节点本地磁盘不能满足跨节点恢复。

### 6.2 节点迁移与故障恢复

Execution 被调度到任意节点时，Runtime 根据 Artifact ID 和 Base Version 从共享存储准备工作副本。

节点故障后：
- 已采纳版本不受影响。
- 已提交并持久化的候选内容可以在其他节点恢复处理。
- 尚未持久化的临时修改可能丢失；长任务应在 Checkpoint / 提交边界持久化必要进展。
- 恢复后重新检查 Base Version，不能假设原节点上的状态仍然有效。

不需要 Workspace 固定绑定某个 Worker，也不需要先建设复杂的 Workspace Placement / Migration 业务模型。

### 6.3 提交并发安全

单文件提交依赖数据库条件更新（CAS）或等价原子操作，不依赖进程内锁或某个节点的文件锁。

多文件 Change Set 在同一事务域内使用数据库事务和条件检查。对象存储写入采用不可变 key；先上传候选对象、后提交元数据引用，失败产生的孤儿对象可异步清理。

现有 `file_mutation_lock` 继续保护单个执行副本内的物理文件读改写，不承担跨节点 Artifact 版本竞争控制。

### 6.4 Storage Provider

保留现有 FileStorage 抽象并渐进扩展：
- Local filesystem：开发和单节点部署。
- Shared object storage：多节点生产部署。
- Future provider：按实际需求扩展。

业务层只使用 Artifact ID / Version ID，不依赖 Provider 的物理路径。Storage key 由服务端生成，不接受用户路径直接拼接。

## 7. 权限与可见性

- 访问 Personal Artifact 需要个人资源权限。
- 访问 Project Artifact 需要 Project 成员权限及对应资源操作权限。
- Agent 执行时携带明确的用户/Agent/Project 授权上下文。
- 创建工作副本时检查读取权限；提交时重新检查写入和采纳权限。
- Work 负责人不自动获得所有 Artifact 的写入或采纳权限。
- Agent 可以提出合并候选；最终采纳由策略允许的主体完成。
- 权限撤销后，新的读取和提交必须重新检查；不能因旧工作副本存在而继续获得访问权。

MVP 不建设复杂文件级 ACL、任意跨 Project 共享引用和自动权限继承图。

## 8. 与现有代码的演进

| 现有代码 | 建议 |
|---|---|
| `FileRef` | 优先演进为 Artifact 身份，保留稳定 file_id 的兼容映射 |
| `FileUsage` | 保留为文件消费者引用/生命周期依据，不等同于权限授权 |
| `FileService` | 继续作为统一入口，逐步增加 Version 和条件提交 |
| `FileStorage` | 保留接口，增加不可变内容写入/读取能力 |
| `WorkspaceManager` | 保留为 Session / Task / Execution Sandbox 目录管理，不作为持久化文件归属服务 |
| `WorkspaceLayout` | 保留 Sandbox 路径、安全边界和读写角色语义 |
| `file_mutation_lock` | 保留执行副本内的物理文件并发保护 |
| `ResourceBinding` | 继续绑定 Execution 运行资源；只在恢复确有需要时记录 Artifact / Base Version 引用，不把整个文件领域塞进 Binding |

迁移期间不能同时让旧 FileRef CRUD 和新 Artifact Version 提交路径各自成为事实来源。必须逐步切换所有上传、下载、消息附件、Workflow 输出和 Agent 文件工具，确保读写入口统一。

## 9. MVP 实施顺序

1. **统一文件身份**：确认 FileRef 兼容迁移为 Artifact，明确 Personal / Project scope。
2. **共享持久化存储**：在保留 Local provider 的同时，定义并验证多节点共享 Storage Provider；明确节点本地盘仅为临时盘/缓存。
3. **不可变版本**：引入 ArtifactVersion，所有内容修改通过新版本，不原地覆盖。
4. **原子提交**：建立 Base Version 检查和数据库条件更新；先完成单文件并发闭环。
5. **执行副本**：让 Agent 在隔离 Sandbox 副本中修改，提交时产生候选；支持候选持久化与跨节点恢复。
6. **冲突体验**：展示当前版本、Base Version、候选内容和 Diff；支持保留、合并候选、另存。
7. **多文件 Change Set**：只在单文件流程稳定后，实现同一数据库一致性范围内的整体采纳。
8. **Project UI 接入**：把模拟冲突入口替换为真实提交失败事件和服务端状态。

## 10. 明确暂缓

- 通用持久化 Workspace / WorkspaceBinding / WorkspaceRevision 聚合。
- 跨 Workspace 共享同一可写 Artifact。
- 跨数据库或跨外部仓库分布式原子提交。
- 所有文件格式的自动合并。
- 在线 Office 实时协同编辑。
- 完整 Git Branch / Commit 产品抽象。
- 文件级复杂 ACL、分享链接和企业内容治理。
- Workspace 固定节点、迁移编排和全局分布式锁。

暂缓不代表产品永久不做；只有真实场景证明必要时再引入。

## 11. 需要后续验证的产品问题

1. Personal Artifact 发布到 Project 时，是否总是复制为独立项目 Artifact，还是某些明确授权场景允许引用原文件。
2. Project 内普通文件的默认可见范围是否始终为全体项目成员，是否需要少量受限文件能力。
3. 用户手动编辑文件时，MVP 是通过下载后上传新版本，还是提供平台内编辑器。
4. Work 负责人、资源写入者与最终采纳者不同的场景，默认如何提示和授权。
5. 哪些文件类型值得在 MVP 提供真实 Diff，而不仅是版本选择。

## 12. 核心边界

- Project / User：决定文件的产品归属和访问范围。
- Artifact：稳定的文件/成果身份。
- ArtifactVersion：不可变内容版本。
- Change Set：可选的多文件一致性提交单元。
- Work：目标、计划、负责人和验收。
- Execution / Sandbox：运行边界和临时工作副本。
- Storage Provider：持久化字节的基础设施。

**产品不要求用户管理 Workspace；运行时可以有 Workspace 目录，但文件身份、权限和持久化事实由 Artifact 模型负责。**
