# 产品战略基线

> 状态：**Baseline（持续细化）**
>
> 日期：2026-12-03
>
> 本文记录当前产品方向。已确认决策与待验证方案以 `docs/product-design/decision-log.md` 为准；本文描述目标产品，不代表相关能力已经在当前代码中实现。

## 1. 产品定位

**Personal Agent 产品体验，具备企业级协作、安全与治理能力。**

产品首先是用户可以长期使用的 Personal Agent：用户通过自然语言与 Agent 交流、委托任务、管理个人工作，并在需要时将工作带入 Project，与其他成员和 Agent 协作。

企业能力不是另一个独立产品，也不是把产品改造成传统工作流/项目管理平台，而是为个人 Agent 在企业环境中提供身份、权限、共享空间、安全、审计、治理和协作能力。

核心体验是：

`User ↔ Personal Agent → Personal Space / Project Space → Work → Result`

用户可以从普通对话开始；只有任务确实需要持续计划、执行、恢复或验收时，才建立 Work。Agent 是主要交互入口，空间承载长期文件和协作上下文。

## 2. 核心用户与产品入口

- **核心体验对象：个人用户及其 Personal Agent。**
- **核心商业/部署环境：企业环境。** 因此必须支持组织身份、权限、数据隔离、审计和治理。
- **主要入口：Agent / Conversation。** 用户不需要先创建 Project、Workflow 或 Work 才能开始使用 Agent。
- **空间入口：Personal Space 与 Project Space。** Space 是用户和 Agent 长期工作的文件空间。
- **执行方式：Agent 自主规划 + Runtime 可靠执行。** 需要确定性、可复用流程时使用 Workflow/DAG；不把所有普通任务都强制转换为 DAG。

## 3. 核心产品能力

### 3.1 Personal Agent

每个用户有默认 Primary / Personal Agent，也可以创建多个独立专业 Agent。专业 Agent 有自己的身份、Conversation 和 Memory；用户可以直接使用，也可以授权 Primary Agent 调用。

Agent 应能够：
- 理解自然语言目标和当前上下文。
- 在权限范围内使用 Skills、Tools、Connectors 和 Sandbox。
- 根据任务需要决定是否创建 Work、制定计划或委派专业 Agent。
- 在长程任务中持续推进、报告关键进展，并在受阻或需要授权时请求用户介入。
- 将需要长期保存的文件明确写入用户有权访问的 Space。

Agent 间调用默认需要授权。平台提供治理和约束，Agent 在授权范围内决定如何完成目标。

### 3.2 Personal / Project Space

Space 是用户和 Agent 长期工作的地方，产品体验类似一个可浏览、可管理的文件目录。

- **Personal Space**：个人长期文件空间，默认仅用户及授权 Agent 可访问。
- **Project Space**：项目成员与授权 Agent 共享的长期文件空间。
- 用户可以上传、下载、浏览、预览、创建、编辑、移动和删除文件。
- 多个 Conversation / Work 可以在权限允许时继续使用同一 Space 文件。
- Project Space 不意味着共享各 Conversation 的私人历史、Work 执行过程或 Agent 内部上下文。

用户不需要理解 Artifact、Blob 或 Git 才能管理文件。Artifact 可作为未来交付、发布、版本化和审阅能力的产品抽象，不是 MVP 文件空间的前提。

### 3.3 Work 与 Execution

Work 表达一个需要持续推进的业务目标、计划、责任和验收要求；Execution 表达一次实际运行。

- 简单即时任务可以直接在 Conversation 中完成，不强制创建 Work。
- Work 可以跨多个 Execution 延续。
- Execution 结束不必然代表 Work 完成。
- Work 有唯一 Owner Conversation；Project 关联不会改变 Work 的归属，也不会自动共享其执行状态。
- Agent 可以在目标、授权和安全边界内调整执行计划。
- Todo 是对未完成事项的轻量提醒，不另建一套与 Plan 重复的任务系统。
- 后台 Work 与后台 Shell Process 是不同概念：前者是产品层持续工作，后者是运行时进程管理。

### 3.4 企业协作与治理

企业能力用于安全地连接个人 Agent、Project 和组织资源：
- Organization / Project 成员身份与访问控制。
- Project Space 共享及成员/Agent 授权。
- Agent 委派和工具调用的权限检查。
- 高风险操作的审批与操作记录。
- 执行恢复、审计、可观测性、配额和策略约束。

权限不能由 Prompt 或 Agent 自我声明决定；每次资源访问和工具执行都由 Runtime 按主体、资源和策略重新检查。

## 4. 产品原则

1. **Personal Agent 优先。** 不要求用户先进入复杂的项目管理或工作流界面。
2. **Chat-first，但不把一切都塞进聊天。** Conversation 是入口和交流历史；Work、Space 文件和执行详情有各自的边界。
3. **Space 是长期工作空间。** 用户和 Agent 可以持续访问和维护其中的文件。
4. **简单任务保持简单。** 不为每条消息创建 Work、Plan、Artifact 或 Execution 业务对象。
5. **产品概念优先于技术概念。** 用户不需要理解 Sandbox、Storage Provider、Git 或 Artifact 才能完成常见文件操作。
6. **权限与关联分离。** 关联 Project、提及 Agent 或引用文件不自动授予访问权限。
7. **可靠执行。** 长程 Work 需要可观测、可恢复和可审计；Sandbox 可销毁，Space 数据必须持久。
8. **MVP 聚焦但不封死演进。** 暂不实现不等于产品不做；保留高级协作、版本、市场、多 Agent 和更多 Sandbox Provider 的扩展空间。

## 5. 核心对象边界

| 对象 | 职责 |
|---|---|
| User / Organization | 用户身份、企业租户和治理边界 |
| Agent | 具有独立身份、配置、能力和记忆的智能助手 |
| Conversation | 用户与 Agent 的交互历史；Work 的唯一归属边界 |
| Personal Space | 用户长期文件空间 |
| Project | 跨 Conversation 的项目协作边界 |
| Project Space | 项目成员和授权 Agent 共享的长期文件空间 |
| Work | 持续目标、计划、责任和验收 |
| Execution | 一次实际运行及其事件、Checkpoint 和恢复事实 |
| Sandbox | 隔离执行环境，可销毁和重建 |
| Workspace | 访问 Space 文件的工作能力/接口 |
| Storage | Space 文件与目录的持久化基础设施 |
| Skill / Tool / Connector | Agent 可使用的能力及其授权入口 |
| Memory | 按 Personal / Project 等作用域管理的长期知识 |

这些对象不构成单一树形结构。Project 是共享边界，Conversation 是 Work 归属边界，Execution 是运行边界，Space 是长期文件边界。

## 6. MVP 核心闭环

MVP 优先验证用户能否持续使用 Personal Agent，并让 Agent 在授权范围内完成工作、保存结果和进入项目协作。

### 必须覆盖

- Primary / Personal Agent 与基础专业 Agent 使用。
- Conversation 连续交互和上下文管理。
- 简单任务直接完成；必要时创建 Work 和执行计划。
- Work 与 Execution 的基本生命周期、关键进度、阻塞和恢复。
- Personal Space / Project Space 的目录和文件管理。
- Agent 在 Sandbox 中访问被授权的 Space 文件。
- 多节点共享持久化存储的基础能力，Worker 本地盘不作为唯一数据来源。
- 基础成员权限、工具授权、必要审批和操作记录。
- Project Memory 的提议、审核、版本和持久化机制。

### MVP 暂缓，但保留扩展点

- 多人/多 Agent 独立 Working Copy、Base Version、Change Set、Diff / Merge。
- 同一 Space 内多写入者并发修改。
- 实时协同编辑和高级文件审阅。
- 完整 Git 工作流产品化。
- 公共插件/Skill/Agent 市场。
- 高级 DAG、复杂 Workflow 编排和多 Agent 群体协作。
- Kubernetes、VM、物理机等更多 Sandbox Provider。
- 丰富的多模态工作台和高级企业治理。

暂缓不代表产品不做。MVP 的文件并发策略以 Space 单写、多读为基础，避免提前建设完整版本冲突体系。

## 7. 长期演进原则

后续可以在稳定的 Space / Workspace / Storage 边界上增加：
- 文件版本历史、回收站、快照和恢复。
- Working Copy、并发修改、Change Set、Diff / Merge。
- Git Repository 与 Project Space 的可选关联。
- Artifact 交付、发布、审阅和成果工作台。
- 高级 Workflow / DAG、多 Agent 协作。
- Skill 生命周期和能力市场。
- 主动服务、Routine、事件触发和通知。
- 多种 Sandbox Provider 与企业级策略治理。

这些能力应按真实用户需求逐步建设，不应提前成为 MVP 文件管理的前置条件。

## 8. 设计状态与文档规则

- **Confirmed**：用户已明确确认的产品/领域决策。
- **Proposed**：当前推荐但仍需验证的方案。
- **Open**：尚未决策。
- **Deferred**：明确暂缓到后续阶段，不代表产品不做。
- **Superseded**：已被后续决策替代，仅保留历史依据。

产品决策记录在 [Decision Log](./decision-log.md)。Space、Workspace、Storage、Sandbox 的当前设计以 [Space / Workspace / Storage Design](./space-workspace-storage-design.md) 为准。旧 Artifact 文件与并发协作文档若与其冲突，按历史方案或未来增强能力理解，不作为 MVP 当前约束。
