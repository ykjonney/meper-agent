# Domain Model Overview

> 状态：**Product Domain Baseline（2026-12-03）**
>
> 本文定义当前产品领域边界。它描述目标模型，不代表所有对象已在代码中实现。技术执行细节见 Execution Model / Architecture；Space 文件持久化与挂载细节见 [Space / Workspace / Storage Design](./space-workspace-storage-design.md)。

## 1. Modeling Principles

1. **产品对象表达用户要完成什么，运行时对象表达系统如何执行。** Work 不等于 Execution；Space 不等于 Sandbox；Agent Definition 不等于 Agent Execution。
2. **不要为了概念完整而拆对象。** 只有当独立生命周期、权限、并发、审计或查询需求真实存在时，才把概念提升为独立持久化对象。
3. **关联、归属、可见和授权分离。** 关联 Project 不会自动改变 Work 归属或资源权限；Agent 被绑定不代表自动获得调用权限。
4. **边界优先于树形结构。** Project、Conversation、Work、Space 和 Execution 各自有不同边界，不应强制组成单一父子树。
5. **用户体验不暴露内部基础设施。** 用户管理 Personal / Project Space 文件，不必理解 Artifact、Storage Provider、FUSE 或 Sandbox。
6. **已确认决策、建议和暂缓方案必须区分。** 高级对象可以保留为演进方向，不作为 MVP 的强制前提。

## 2. Domain Areas

| Domain | Core Concepts | Responsibility |
|---|---|---|
| Identity & Organization | User、Organization、Team、Membership、Principal | 用户身份、企业租户、组织成员和治理边界 |
| Agent | Agent Definition、Version、Access、Delegation Binding | Primary / Personal Agent、专业 Agent 的身份、配置、能力和委派 |
| Conversation | Conversation、Message、History、Context Session | 用户可见交互历史与模型执行上下文 |
| Project | Project、Project Membership、Project Context | 跨 Conversation 的项目协作边界 |
| Space & Files | Personal Space、Project Space、Directory、File | 长期文件归属、目录管理、共享和访问 |
| Work | Work、Task、Todo Reminder、Evidence、Verification | 持续目标、必要任务、进度和完成验收 |
| Execution | Execution、Step、Lease、Checkpoint、Event、ToolInvocation、ResourceBinding | 一次实际运行、调度、恢复和外部副作用 |
| Workspace / Storage / Sandbox | Workspace Access、Storage Provider、Sandbox、Worker Mount | Space 文件访问、持久化和隔离执行环境 |
| Memory & Context | Personal Memory、Project Memory、Context Snapshot | 长期记忆、项目知识和执行上下文构建 |
| Governance | Policy、Grant、Approval、Audit、Quota | 有效权限、审批、安全、审计和企业治理 |
| Artifact / Delivery | Artifact、Version、Review、Publish | 未来成果交付、审阅和发布能力；不是 MVP 文件系统前提 |

这些是领域责任边界，不要求每一行都拆成独立微服务或数据库集合。

## 3. Identity, Organization and Project

### 3.1 User and Organization

User 是个人身份和 Personal Space 的归属主体。Organization 是企业租户和治理边界，负责组织成员、策略、配额、安全和审计。

Personal Agent、Personal Space 和个人 Conversation 可以在不依赖某个 Project 的情况下存在。用户明确分享或授权后，资源才进入组织/项目协作范围。

### 3.2 Project

Project 是跨 Conversation 的协作边界，组织项目目标、背景、成员、Project Memory 和 Project Space。

Project 不拥有其成员的私人 Conversation 历史、个人 Agent 内部上下文，也不自动拥有成员的 Personal Work。

Project 可与 Work 建立显式关联，但关联不改变 Work 的 Owner Conversation、所有权或默认权限。

## 4. Agent Domain

### 4.1 Primary / Personal Agent and Specialists

每个用户有默认 Primary / Personal Agent，作为主要交互入口；用户可以创建多个独立专业 Agent。

- Primary Agent 理解用户目标、协调个人工作，并在授权范围内调用专业 Agent。
- 专业 Agent 有自己的身份、Conversation 和 Memory；用户可直接使用，也可由 Primary Agent 调用。
- 专业 Agent 不是 Primary Agent 的子对象，具有自己的 Owner、Access 和生命周期。
- Primary / Specialist 是产品角色，不是两套不兼容的 Agent 实现或固定类型枚举。

### 4.2 Ownership and Access

Agent 支持 Personal Owner 和 Organization Owner。Owner、Visibility、Access、Publisher、Executor 必须保持语义独立。

Agent Definition 可复用；每次实际执行需要明确 Agent Identity、Initiating Principal、Delegating Principal 和 Execution Authority。Agent 身份不自动带来资源访问权。

### 4.3 Delegation

Agent 可以自主判断是否委派，以及选择哪个已配置且获准使用的专业 Agent。委派目标来自显式 Delegation Binding；MVP 不要求运行时动态发现未知 Agent。

Delegation Binding 是配置关系；Delegation 是一次实际发生的运行时委派。每次委派重新评估权限、Work 范围和组织策略。子 Agent 只接收最小必要上下文，不自动继承父 Agent 的完整历史、Memory 或权限。

详见 [Agent Domain](./agent-domain.md)。

## 5. Conversation and Context

Conversation 是用户与 Agent 的交互历史和 Work 归属边界。

- 一个 Conversation 可以只有普通聊天，也可以包含多个 Work。
- 普通聊天不强制创建 Work、Objective 或 Plan。
- 用户可见 History 与模型实际使用的 Execution Context 分离；二者可以从相同历史开始，但之后独立演化。
- Context Compression 不得改写或覆盖原始 History。
- Agent 需要历史信息时按权限和相关性 Recall，不应每轮把完整 History 重新注入 Prompt。
- 不同 Conversation 的私人历史和 Agent 上下文默认隔离。

Context Session、Execution Checkpoint 和 History 的精确映射属于运行时设计，不应反向改变 Conversation 的产品语义。

## 6. Work and Task

### 6.1 Work

Work 表达需要持续推进的业务目标及其必要任务、计划和验收状态。

- 简单即时任务直接在 Conversation 完成，不创建 Work。
- 需要持续推进、阻塞处理、恢复或验收时创建 Work。
- 每个 Work 必须且只能归属一个 Owner Conversation。
- Work 可以显式关联 Project，但不改变 Owner Conversation。
- Work 可以跨多个 Execution 延续；Execution 结束不代表 Work 完成。
- Agent 可以在用户目标、约束、审批和权限范围内调整未完成任务。

MVP 不强制建立独立 Work Run、Work Plan 或 Plan Version 层。

### 6.2 Task and Todo

Work 可包含必要的精简 Task 列表和简单依赖。不是每个 Work 都需要 Task 分解。

Todo 是 Agent 的轻量提醒，不等同于 Work Task，不是第二套任务管理系统；Todo 状态独立保存，不随上下文压缩丢失，并在 Execution 结束/恢复边界提醒。

### 6.3 Verification

Agent 完成声明不自动代表 Task 或 Work 完成。Agent 提交结果与 Evidence，Runtime 根据风险要求轻量自动检查、独立验证器或授权人工确认。

详细边界见 [Work / Plan Domain](./plan-domain.md)。

## 7. Space, Workspace, Storage and Sandbox

### 7.1 Space

产品提供 Personal Space 和 Project Space。Space 是用户和 Agent 可以长期工作的文件空间，支持目录和文件管理。

- Personal Space 默认属于用户个人。
- Project Space 由项目成员和获授权 Agent 共享。
- 文件可以被多个 Conversation / Work 使用，只要调用主体具备权限。
- 文件写入 Space 表示长期保存；留在 Sandbox 临时目录的内容按 Runtime 生命周期处理。

### 7.2 Workspace and Storage

Workspace 是访问和操作 Space 文件的工作能力/接口，不是 Worker 本地目录，也不是单次 Execution 临时目录。

Storage 提供长期持久化。Worker 本地磁盘只可作为缓存或临时盘，不能成为唯一数据来源。业务数据库管理 Space、成员、权限、配额和 Provider 等元数据，不复制维护第二套完整文件树事实。

### 7.3 Sandbox and Worker

Sandbox 是隔离执行环境，可以销毁和重建。Sandbox 只挂载被授权的 Space 或子目录，不获得 Storage 凭证或宿主机根目录。

Worker 承载 Sandbox 和受 Runtime 管理的 Workspace Mount Client。Worker 故障不应导致已持久化 Space 文件丢失。

### 7.4 MVP Concurrency

MVP 直接共享授权 Space，采用同一 Space 单写、多读；不建设完整 Working Copy、Change Set、Diff / Merge。写入协调必须跨 Worker，用户 UI 编辑也纳入统一写入范围。无法确认旧写入者已被可靠隔离时，不转移写入权。

技术候选与协议见 [Space / Workspace / Storage Design](./space-workspace-storage-design.md)。

## 8. Execution Domain

Execution 是一次实际运行边界，记录技术执行状态、Step、Lease、Checkpoint、Event、ToolInvocation、资源绑定和恢复事实。

- 一个 Work 可以跨多个 Execution。
- 一个 Execution 可以由 Primary Agent 或专业 Agent 执行。
- Delegation 可创建独立 Agent Execution；父子执行共享必要的 Work 目标和交接结果，但不默认共享完整上下文或权限。
- Worker 故障恢复同一 Execution，不自动创建新的 Work。
- Tool Invocation 的未知副作用状态必须显式处理；UNKNOWN 不能盲目重试。
- Execution 状态不能替代 Work 业务状态。

Execution 的权威模型和恢复协议见 [Execution Model Proposal](../EXECUTION-MODEL-PROPOSAL.md) 与 [Execution Architecture](../EXECUTION-ARCHITECTURE.md)。

## 9. Memory and Governance

### 9.1 Memory

Memory 按作用域隔离。MVP 优先 Project Memory：Agent 提议新增、修订或失效，Runtime 管理权限、证据、去重、冲突、状态、版本和持久化；低风险提议可按规则自动接受，重要决策需要授权用户确认。

Memory 不等于原始 Conversation History，也不等于 Execution Checkpoint。

### 9.2 Governance

权限在运行时根据主体、资源、操作和策略计算。Agent Prompt、Skill 描述、Delegation Binding 或 Project 关联都不能单独授予权限。

需要审批的操作保存具体参数快照。批准后 Runtime 重新检查权限、授权有效期、策略和参数；参数变化时原审批失效。用户拒绝某个操作不等于取消整个 Work，Agent 可以调整计划但不能绕过拒绝。

## 10. Deferred Concepts and Evolution

以下概念保留为未来能力，不是当前 MVP 的前置条件：

- Artifact 交付、发布、版本、审阅和独立工作台。
- Working Copy、Base Version、Change Set、Diff / Merge 和实时协同编辑。
- Work Run、Plan Version、Task Revision、Task Attempt、AttemptGroup。
- 高级 DAG、复杂并行调度和跨 Work 依赖。
- 动态 Agent Discovery、Agent Marketplace 和复杂多 Agent 协商。
- 多种 Sandbox Provider、VM / Kubernetes / 物理机环境。
- 高级企业策略、成本治理和合规能力。

暂缓表示不在当前 MVP 实现，不代表产品不做。只有真实用户需求、并发规模或审计要求证明必要时，才逐步提升为独立模型。
