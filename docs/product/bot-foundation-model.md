# Bot 主体、资源与记忆模型

> 状态：产品方向已确认；工程实现方案待拆分。
> 更新：2026-12-18
> 关联设计：`bot-background-work-management.md`、`docs/workspace.md`、`docs/PERMISSIONS.md`。
>
> 本文定义目标产品模型，不代表当前代码已经实现。与现有实现文档冲突时，应区分“目标设计”和“当前实现”，不得把目标设计误认为现状。

## 1. 核心定位

将 Bot 视为一个真正承担工作的数字员工，而不是一个被动等待调用的工具或用户权限的简单代理。

用户可以把目标交给 Bot。Bot 能够理解目标、自主规划、执行工作、使用获准资源、积累工作经验，并与其他 Bot 和用户协作。

核心产品方向：

**User 委托工作，Bot 承担工作，Project 提供共同工作空间。**

产品采用：

**Single Chat Interface, Separated Execution, Unified Bot Identity**

- 每个 Bot 只有一个用户可见的 Main Chat。
- 简单交互在 Main Context 中处理。
- 复杂或耗时工作由同一个 Bot Runtime 在独立 Background Context 中执行。
- Background Context 不是新的 Bot，也不是用户可见的第二个聊天窗口。
- Bot 的身份、工作历史和长期能力不因执行切换而改变。

## 2. 三类主体

| 主体 | 定位 | 主要职责 |
|---|---|---|
| User / Organization | 工作委托者、管理者和资源所有者 | 配置 Bot、委托工作、管理个人或组织资源 |
| Bot | 工作承担者 | 自主规划和执行、维护工作历史、积累经验、与其他主体协作 |
| Project | 共同工作空间和项目边界 | 管理项目资源、项目成员、项目知识和项目工作范围 |

三者是不同的产品主体，不应混成一个概念：

- User 决定把什么工作交给 Bot，并管理资源和组织关系。
- Bot 是实际执行工作的主体。工作由哪个 Bot 承担，应当可以追踪。
- Project 是工作所处的项目空间，不是 Bot，也不是某个 Context。

Bot 可以参与多个 Project；一个 Project 也可以有多个 Bot 参与。

## 3. Bot 身份与工作历史

Bot 应有持续、稳定的身份，而不是每次执行时临时创建的 Agent 实例。

Bot 至少需要具备：

- 稳定身份和配置；
- 一个 Main Context；
- 独立的工作历史，可查询过去承担的工作；
- Bot Memory，用于积累跨任务可复用的经验和工作方式；
- 可使用的工具、技能和外部连接能力；
- 与 User、Project 及其他 Bot 的协作关系。

执行身份与工作身份保持统一：后台任务、Subagent 委派或 Routine 触发不会创建新的用户可见 Bot 身份。

Bot 的执行记录应保留执行 Bot、发起来源和关联工作，便于追溯。记录 Bot 身份不意味着每次普通操作都需要用户确认。

## 3.1 Bot 归属与使用范围

Bot 支持两种 Owner Scope，能力完全相同：

| 类型 | Owner | 使用范围 | 管理方式 |
|---|---|---|---|
| Personal Bot | User | 仅 Owner 本人使用 | 由个人创建和管理 |
| Organization Bot | Organization | 组织内获授权成员共同使用 | 由组织管理和分配 |

基本规则：

- Bot 的归属统一表达为 `owner_type: USER | ORGANIZATION` 与 `owner_id`，不为两种 Bot 建立两套实现。
- Personal Bot 在 MVP 中不支持分享给其他用户使用。这样可以保持“每个 Bot 一个 Main Context”的简单模型，也避免个人聊天和工作历史意外暴露。
- Organization Bot 是组织共享的工作主体。获授权的组织成员可以通过同一个 Bot Main Chat 委托工作；该 Main Chat 是组织范围的共享交互空间，不是每个成员各自的私有聊天。
- 使用 Organization Bot 时，必须记录每项工作的 requester（具体委托成员）和所属 Organization。组织成员是否能查看某项工作，仍受组织及项目访问范围约束；不能仅因其能使用 Bot，就自动获得其他成员所有工作记录的访问权。
- 如果未来要让 Personal Bot 被分享给其他用户，必须先重新设计 Main Context 的可见性和工作历史隔离，不能直接把当前 Personal Bot 主聊天开放给被分享者。
- Organization Bot 不依赖某个员工的个人账号长期存在；成员离开组织后，其后续访问由组织成员关系和资源权限决定。

### Project 与 Bot 的关系

- Project 可以关联和使用 Bot，但不拥有 Bot。
- Personal Bot 和 Organization Bot 都可以参与多个 Project。
- Project-Bot 关系表示 Bot 被允许参与该 Project，不改变 Bot 的 Owner Scope。
- MVP 将 Project-Bot 关系保持为简单关联和参与授权，不引入 Bot Team、Bot Group 或复杂角色体系。
- Bot 在 Project 中执行工作时，必须遵循该 Project 的资源范围；离开 Project 或参与关系撤销后，后续访问重新检查权限。

## 4. Context、Work 与 Execution

Context 是信息与执行隔离边界，不是工作主体，也不是资源所有权容器。

### 4.1 Context

- Main Context：Bot 唯一的主交互上下文，接收用户消息和其他 Bot 发来的直接消息。
- Background Context：承载独立的长任务执行历史和临时工作信息。
- Routine Run、Group 等可以有自己的 Context。
- 不同 Context 默认不共享完整对话历史、临时推理信息和执行状态。
- Context 保留不意味着它持续运行或占用推理资源。

### 4.2 Work

- Work 表达目标、约束、完成标准、持续状态和重要结果。
- Work 不是执行程序、进程或运行环境，必须由 Bot Runtime 执行。
- Work 归属于创建它的 Context，且只有一个 Owner Context。
- 用户在 Main Chat 发起长任务时，Main Context 是请求方和结果接收方；后台 Context 创建并拥有该 Work。
- Work 可以跨多个 Execution 持续推进。

### 4.3 Execution

- Execution 是一次具体运行，记录执行状态、检查点和执行历史。
- 一个 Work 可以有多次 Execution。
- Execution 结束释放运行资源，不代表 Work 或 Context 历史被删除。
- Subagent 是 Bot 内部的执行与委派能力，不是新的用户可管理主体。

## 5. Space 与资源归属

**Context 隔离对话和执行过程；Space 管理持久化资源；权限决定哪些主体可以访问资源。**

Context 不应被设计成文件或资源隔离容器。

| 资源 | 归属 | 说明 |
|---|---|---|
| Personal Space | User | 用户的长期个人文件空间 |
| Project Space | Project | 项目成员和获授权 Bot 共同使用的项目资源 |
| Bot Memory | Bot | Bot 跨任务积累的工作经验和可复用知识 |
| Project Memory | Project | 项目架构、技术约定和重要决策 |
| Context 临时信息 | Context | 当前对话或任务的临时信息 |
| Work | 创建 Work 的 Context | 持续目标和工作状态 |
| Execution | 单次执行 | 运行过程和检查点 |

规则：

1. 文件归属于 User 或 Project 等资源所有者，不归属于 Context。
2. 多个 Context 可以按权限访问同一个 Space，不为每个 Context 默认复制一份文件。
3. Personal Context 默认使用用户的 Personal Space。
4. Project Context 默认使用对应 Project 授权范围内的 Project Space。
5. Routine Context 使用该 Routine 所配置并允许使用的资源。
6. 跨 Space 访问需要明确的资源授权。
7. Sandbox 是临时执行环境，按任务需要挂载被允许访问的 Space 或目录；Sandbox 销毁不影响持久化文件。
8. 文件并发修改必须避免静默覆盖。不同文件可并行修改；同一文件需要写入协调。代码项目优先使用 Git 自身的分支、提交和冲突处理能力。

## 6. Bot 与 User 的资源权限关系

当前产品原则：

**Bot 作为用户的数字员工，在用户可访问的工作资源范围内工作；Bot 与用户具有相同的基础资源访问权限。**

这意味着：

- 用户能够访问 Personal Space，Bot 在代表用户工作时也能访问。
- 用户在某个 Project 中具有资源访问权限，Bot 参与该 Project 时可以在相同授权范围内工作。
- 不额外建立一套与用户权限并行、需要用户重复维护的 Bot Resource Permission。
- Context 和 Work 不拥有独立资源权限；它们只限定当前任务的工作范围。
- Bot-to-Bot 委派不会把发送方的资源权限转移给接收方。接收 Bot 使用自己的工作身份及其所属用户/组织的资源访问范围。

需要区分：

- **资源访问权限**：Bot 能否访问用户本来就能访问的资源。
- **任务工作范围**：本次工作应该使用哪些资源、目录或工具。这是任务约束，不是另一套资源 ACL。
- **执行身份**：实际由哪个 Bot 执行，供历史追溯和审计。

危险操作的额外用户授权、审批和确认流程暂不在本轮设计范围内，后续单独讨论，不因此阻塞基础资源模型。

## 7. Memory 的共享边界

Memory 是可复用知识，不等同于对话历史，也不等同于文件。

当前方向：

- **Bot Memory**：Bot 在工作中积累的经验、常用方法、已验证的工作习惯和跨任务有价值的知识。
- **Project Memory**：项目范围内的架构事实、技术约定、重要决策及其依据。
- **Context 临时信息**：当前任务中的阶段性结论和临时状态，默认不自动升级为长期 Memory。

共享规则：

- 同一 Bot 的不同 Context 可以读取该 Bot 有权使用的 Bot Memory。
- 同一 Project 内的 Context 可以读取该 Project Memory，但仍受 Project 访问权限约束。
- 一个 Context 的临时信息不会自动成为其他 Context 的上下文。
- 有长期价值的结论可以被提议沉淀到 Bot Memory 或 Project Memory；不应在每次任务结束时无差别保存全部内容。
- Project Memory 沿用既有原则：Agent 提议，Runtime 管理；低风险信息可按规则自动接受，重要决策需要确认。

用户个人偏好是否单独形成 User Memory，以及 User Memory 与 Bot Memory 的去重、优先级和更新规则，仍需进一步定义；MVP 不应因此先引入复杂的多层记忆管理系统。

## 8. Bot-to-Bot 协作

Bot-to-Bot 协作是工作主体之间的协作，不要求创建 Group Chat。

- Bot A 向 Bot B 发送消息，消息进入 B 自己的 Main Context。
- B 按普通消息处理，但必须保留发送 Bot 身份、消息 ID、回复关系和授权来源。
- Bot A 的资源访问权限不会因发送消息而转移给 Bot B。
- B 根据消息内容决定直接回答，还是创建属于 B 所处理 Context 的 Work。
- 接收 Bot 正忙时，消息可以排队；不需要为每条 Bot-to-Bot 消息创建专属 Context。
- Group Chat 是多个参与者共同讨论的可选协作方式，不替代 Bot-to-Bot 直接消息。

## 9. 目标架构关系

```text
User / Organization
  ├── owns Personal Space
  ├── configures and delegates work to Bots
  └── participates in Projects
        └── Project
              ├── owns Project Space
              ├── owns Project Memory
              └── grants project participation

Bot
  ├── stable identity
  ├── Main Context
  ├── Background Contexts
  │     └── Work
  │           └── Executions
  ├── Bot Memory
  └── can access authorized Spaces

Context
  ├── isolated conversation / temporary state
  └── references authorized resources
        ├── Personal Space
        ├── Project Space
        ├── Bot Memory
        └── Project Memory
```

## 10. 当前实现与目标设计的差距

以下是检查现有文档后发现的差距，不代表现有实现一定需要一次性推倒重做。

| 领域 | 当前文档/实现描述 | 目标设计差距 | 影响 |
|---|---|---|---|
| Workspace | `docs/workspace.md` 使用 `{user_id}/{session_id}` 目录布局 | Workspace 仍偏向 Session 级，而目标是 User/Project 级持久化 Space | 需要先定义 Space 标识、挂载和迁移方案 |
| 多节点存储 | Workspace 文档假设单机工作区，flock 为 advisory lock | 尚未定义共享存储、跨 Worker 写协调和对象存储后端 | 多节点部署前必须解决 |
| 权限 | `docs/PERMISSIONS.md` 描述 User RBAC 和资源 own/all 检查 | 尚未描述 Bot 代表 User 工作时的身份解析、Project 参与关系和授权传递 | 需要明确请求身份与执行身份 |
| Memory | 现有文档尚未形成 Bot Memory / Project Memory 的完整统一设计 | 缺少 Memory 数据模型、检索、更新和冲突处理规则 | 长期知识能力需要独立设计 |
| Context | 现有执行模型主要围绕 Session、Task、Execution 和 LangGraph thread | 需要映射 Main Context、Background Context、Routine/Group Context 的产品语义 | 需要领域模型映射，不能简单把 Session 改名为 Context |
| Bot 身份 | 现有文档和代码仍大量使用 Agent、Subagent、Session 等旧模型 | 产品层需要统一 Bot 身份，内部执行能力可以继续复用 Agent/Subagent 实现 | 需要渐进式兼容和迁移 |
| Bot 归属与共享 | 现有文档尚未统一表达 Personal Bot / Organization Bot 和 Project 参与关系 | 目标模型已明确两种 Owner Scope；Personal Bot 暂不分享，Organization Bot 支持组织内授权成员共同使用 | 需要补充 requester 归属和组织范围的工作历史访问检查 |

## 11. 实施建议

不要一次性重构全部领域。建议按依赖关系分阶段：

### P0：产品与领域模型定稿

- 确定 Bot、Context、Work、Execution、Space、Memory 的边界。
- 明确 Main Context 与 Background Context 的消息和结果关联。
- 将已确定的 Bot Owner Scope、Project 参与关系和执行身份映射到数据模型。
- 将旧 Agent/Session/Task 模型映射到目标领域模型。

### P1：持久化 Space

- 从 Session 级工作目录演进到 User / Project 级 Space。
- 定义 Space 元数据、目录挂载、文件 API 和权限检查。
- 明确跨 Worker 访问、写入协调、故障恢复和备份。
- 评估对象存储支持及文件系统适配层；技术选型单独验证。

### P2：Context 与后台 Work

- 建立 Main Context 与 Background Context 的映射。
- 后台 Work 由 Bot Runtime 执行，保留原 Owner Context。
- 接入任务历史查询、恢复和结果回传。
- Bot-to-Bot 消息进入接收方 Main Context，并保留来源信息。

### P3：Memory

- 先实现 Project Memory 和 Bot Memory 的最小闭环。
- 建立 Memory 提议、审核/自动接受、检索和更新机制。
- 再评估是否需要独立 User Memory。

### P4：产品体验与协作增强

- Bot Home、Work History、任务详情。
- Bot 间委派、直接消息和可选 Group Chat。
- 危险操作授权另行设计。

## 12. 开发就绪性结论

**产品方向已经足以指导领域拆分和技术预研，但还不足以直接启动完整重构实现。**

可以立即开展：

- 现有 Agent / Session / Task / Workspace 模型盘点；
- 目标领域模型与旧模型映射；
- Space 持久化方案验证；
- Context / Work / Execution 的数据关系设计；
- Bot 执行身份与 User 权限继承的技术设计。

在大规模实现前，仍需明确以下关键问题：

1. Organization Bot 的 Main Context 作为组织共享交互空间时，成员可见范围、工作历史检索和私有委托记录如何落实到权限检查？
2. 每项 Work、Routine Run 和后台 Execution 如何记录 requester、Bot 执行身份及所属 Organization / Project，并在查询时执行访问控制？
3. Project 中的 Bot 参与关系如何建立和撤销；成员离开 Project 或权限变化后，Bot 后续访问如何处理？
4. Main Context 与 Background Context 的消息关联、并发和恢复协议如何落到现有 Session/Execution 模型？
5. Space 的跨节点存储与写入协调方案如何选择和验证？
6. Bot Memory 与 Project Memory 的数据结构、检索范围、更新冲突和删除规则如何定义？

其中 1–3 是多人使用场景下的访问边界和执行身份前置问题；4–5 是执行与存储的关键工程前置问题；6 可以在基础领域模型确定后单独推进。

在这些问题没有完成前，不应宣称整个产品架构已经达到全面开发就绪；但也不必等待所有未来能力都设计完毕才开始 P0 领域盘点和技术验证。
