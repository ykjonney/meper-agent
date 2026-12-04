# Bot Home 产品设计

> 状态：产品设计阶段；本文记录已确认的产品决策、当前建议和待讨论事项，不代表全部进入 MVP。
>
> 更新日期：2026-12-04
>
> 关联文档：[Bot Inbox 与异步协作设计](./BOT-INBOX-COLLABORATION.md)、[统一执行对象模型提案](./EXECUTION-MODEL-PROPOSAL.md)

## 1. 设计目标与产品定位

Bot Home 是用户了解、使用和管理某个 Bot 的统一工作界面。Bot 是用户长期协作的对象，而不是需要用户配置和管理的 Agent 执行实例。

产品采用 Bot-first 的交互方式：

- 用户进入 Bot 后，直接进入该 Bot 唯一的主会话入口。
- Bot 的群聊、自动化任务和后台任务可以拥有各自独立的上下文，不要求都在主会话中执行。
- 用户通过 Bot Home 了解跨场景的工作状态、待处理事项和历史结果。
- 用户不需要理解 Context、Execution、Worker 等底层概念，也不需要管理多个 Chat。

核心原则：

> 一个 Bot，一个统一的用户入口；多个独立的工作上下文；由 Runtime 管理实际执行。

## 2. 已确认的产品决策

### 2.1 Bot 与主会话入口

- 每个 Bot 面向用户只有一个主会话入口。
- 点击 Bot 默认直接进入主会话，不先进入独立 Dashboard。
- 不提供类似传统聊天产品的多个 Chat 列表，让用户按主题创建和切换多个会话。
- 主会话是用户与 Bot 日常交流的持续入口，不意味着所有 Bot 工作都必须在主会话上下文中执行。
- Bot 可以在主会话中承接用户请求、展示结果，并提供其他工作上下文的入口或链接。

### 2.2 Bot 与 Agent

- Bot 是产品层的长期协作主体，具有身份、能力、配置、记忆和授权。
- Agent 是底层智能执行能力，负责理解目标、规划、调用工具、观察和调整。
- 产品层 Bot-first，不要求将底层 Agent 领域模型全部改名。
- 用户不应被迫管理 Agent、Session、Execution 等内部对象。

### 2.3 不同工作场景拥有独立 Context

一个 Bot 可以参与多个工作场景。不同场景拥有各自独立的上下文和历史，不因为属于同一个 Bot 就合并成一份对话历史。

| 场景 | Context 归属与用途 | 产品入口 |
|---|---|---|
| 用户日常交流 | Main Context，承载 Bot 主会话 | Bot 默认页面 |
| 人与多个 Bot 群聊 | Group Context，承载群聊消息和讨论历史 | 从群聊入口进入 |
| Routine 每次触发 | Routine Run Context，承载本次触发的处理过程 | Routine / Run 详情 |
| 独立后台任务 | Background Task Context，承载独立任务过程 | 从工作概览或历史进入 |
| Bot Inbox 消息 | 默认不单独创建 Context；按已确认规则由接收 Bot 空闲时在主会话通道处理 | Inbox 状态可有限展示 |

特别说明：

- Group Context 和 Routine Run Context 不在 Bot 主会话中执行。
- Inbox 与 Group Chat 不同。Inbox 是 Bot 间消息的排队入口；Group Chat 是人和多个 Bot 共同讨论的独立场景。
- 不同 Context 独立，不代表必须拥有独立常驻进程或固定 Worker。
- Context 是产品和数据上的隔离边界；Execution 是实际运行边界。Runtime 决定是否并行、排队或恢复。

### 2.4 跨 Context 连续性

已确认原则：

> Bot 具有跨 Context 的信息连续性，但不具有默认跨 Context 的执行控制权。

具体规则：

1. **信息可查询**：Bot 可以检索自己有权限访问的其他 Context 的历史、摘要和工作结果。
2. **上下文隔离**：不同 Context 的消息、临时状态和执行过程默认独立。
3. **Memory 可共享**：经过沉淀的长期 Memory 可以跨 Context 使用，但必须遵守 Memory scope 和权限。
4. **资源按权限共享**：Space Files、Work Results 和 Evidence 通过授权及明确引用共享。
5. **执行不自动干预**：一个 Context 的信息不能自动改变另一个 Context 的执行计划、状态或权限。
6. **主动协作需授权**：跨 Context 委托、修改或触发工作，必须符合授权规则。

### 2.5 Memory 的跨 Context 使用

- Bot Identity、Instructions、Capabilities 和 Permissions 属于 Bot 层配置，供其不同工作场景使用。
- 不同 Context 的原始对话历史默认隔离，不自动互相注入。
- 当前 Context 中的临时要求只在当前工作范围内生效，不自动成为长期偏好。
- 群聊讨论、Routine 判断和后台任务结果不会自动写入长期 Memory。
- 值得长期保留的结论可以被提议沉淀为 Memory；沿用“Agent 提议，Runtime 管理”的维护模式。
- Memory 的来源、证据、去重、冲突、权限、状态和审批仍由 Runtime 管理；重要决策按风险策略请求有权限用户确认。

### 2.6 Routine Run 的结果可被主会话查询

- Routine 是长期职责和触发配置；Routine Run 是每次触发后的运行实例。
- 每个 Routine Run 有独立 Context，不污染 Bot 主会话。
- 主会话可以查询 Routine Run 的状态、摘要和结果。
- 需要详细信息时按需读取 Run 详情，不默认注入完整执行历史。
- 用户希望继续处理 Run 结果时，可以在主会话发起新的工作并明确引用原结果。
- 简单 Run 结果不强制创建 Chat 或 Work。

### 2.7 Space Files 与 Work Results 的共享

**Space Files**

- 文件归属 Personal Space 或 Project Space，不归 Bot 或某个 Context 所有。
- Bot 和不同 Context 只能访问其获得授权的 Space 资源。
- 文件路径、消息引用或其他 Context 提供的链接不自动授予访问权。
- 不同 Context 可以在权限允许时读取同一文件。

**Work Results / Evidence**

- 工作成果可以被其他 Context 明确引用，作为后续工作的输入或依据。
- 引用成果不等于共享原 Work 的执行状态或所有权。
- 其他 Bot 或 Context 不能因为引用成果而改变原 Work 的状态或冒充其 Owner。
- 跨 Project / Conversation 协作仍以实际 Artifacts、Evidence、Verification 和明确授权为依据。

## 3. Bot Home 信息架构

Bot Home 采用“主会话为主，工作信息为辅”的结构，不设计成必须先经过的独立仪表盘。

### 3.1 默认主页面：Main Chat

用户点击 Bot 后直接进入主会话。

主会话区域包括：

- Bot 名称和当前状态。
- 持续的主会话消息流。
- 消息输入框及附件入口。
- 当前主会话执行的轻量状态。
- 与主会话相关的 Work 进展、结果和待用户处理事项。
- 指向其他 Context（例如群聊、Routine Run、后台任务）的入口或结果引用。

普通问答和简单操作不强制创建 Work。只有确实需要持续推进、跟踪进度或跨 Execution 的目标，才按需创建 Work。

### 3.2 工作概览

工作概览是主会话的辅助区域，可以在桌面端侧栏展开/收起；移动端可通过工作页或抽屉访问。

包含：

#### In Progress（正在进行）

汇总该 Bot 在不同 Context 中正在推进的持续工作，例如：

- 主会话中的持续 Work。
- Group Context 中的持续工作。
- Routine Run 中需要持续推进的工作。
- 独立后台任务。

每条记录显示目标、来源场景、关键进展和状态。点击后进入对应 Context 或 Work 详情。

不把每个普通聊天请求、每次模型调用或每条 Inbox 消息都显示为 Work。

#### Needs You（需要你处理）

汇总真正需要用户采取行动的事项，例如：

- 工具操作审批。
- 缺少关键信息，需要用户澄清。
- 需要用户授权访问文件或外部服务。
- 工作遇到需要用户决策的阻塞。

Needs You 不等同于 Inbox。普通 Bot-to-Bot 消息排队不自动成为用户待办。审批和澄清沿用既有机制，不另造一套处理流程。

#### Recent Activity（最近活动）

展示跨 Context 的重要变化，例如：

- 工作完成及交付结果。
- Routine Run 的重要发现。
- 群聊中的重要结论或待跟进事项。
- Bot 间委托的关键处理结果。
- 执行失败、异常和需要关注的事件。

不要求展示所有内部模型调用、中间推理和工具步骤。详细记录按需进入原始详情。

### 3.3 Work History（工作历史）

提供跨来源的统一历史查询入口，支持关键词、自然语言查询和基本筛选。

历史来源可以包括：

- Main Context。
- Group Context。
- Routine Run。
- Background Task。
- Bot Inbox 消息及其处理结果。
- Work 和 Execution 的重要结果、状态与异常。

设计约束：

- 各来源保留自己的原生数据模型和生命周期。
- 不新增统一 Activity 领域对象。
- 统一的是用户查询和追溯体验，不是底层数据模型。
- 每条记录应能跳转到对应的原始 Context、Work、Run 或执行详情。
- 用户可以询问“最近做了什么”“有什么新事件”“哪些事情需要我处理”，Bot 应能查询有权限访问的历史并汇总回答。

### 3.4 Files

Files 提供用户查看和管理 Bot 有权访问的 Space 文件的入口。

MVP 以普通文件管理体验为主：

- 浏览目录和文件。
- 上传、下载、预览和编辑。
- 查看文件所属 Space 和访问权限。
- 从工作结果跳转到对应文件。

不把文件简单归为 Bot 私有文件，也不要求用户区分 File、Artifact 和 Execution Output 等内部概念。

### 3.5 Settings

Settings 与日常工作界面分离，负责稳定配置：

| 配置区 | 内容 |
|---|---|
| Identity | 名称、头像、角色、Instructions |
| Capabilities | Skills、Tools、MCP、模型配置 |
| Collaborators | 可协作的其他 Bot、委托关系 |
| Permissions | Space 访问权、工具权限、操作审批策略 |
| Memory | 查看和管理 Bot 的长期记忆 |
| General | 其他基础设置 |

配置某 Bot 可以联系或委托另一个 Bot，不代表自动获得对方的资源访问权。

## 4. 关键交互流程

### 4.1 用户日常交流

1. 用户点击 Bot，直接进入 Main Chat。
2. 用户发送消息。
3. Bot 在 Main Context 中处理。
4. 简单请求直接回答；持续目标按需创建 Work。
5. 结果在主会话展示，文件保存到有权限的 Space。

### 4.2 群聊

1. 用户进入或创建 Bot Group。
2. 群聊拥有独立 Group Context 和消息历史。
3. 参与 Bot 在群聊上下文中交流和执行，不把群聊消息混入各自 Main Context。
4. 群聊产生的成果可以被明确引用或保存到有权限的 Space。
5. 有长期价值的决策可以提议沉淀为 Memory，但不自动把所有讨论写入 Memory。
6. Bot Home 可以汇总群聊中的重要工作状态和事件，并提供返回群聊的入口。

### 4.3 Routine 自动化任务

1. Routine 按 Schedule 或 Event Trigger 触发。
2. 每次触发创建独立 Routine Run 和对应 Context。
3. Run 在自己的上下文中处理，不占用或污染 Main Context。
4. Run 的重要状态、结果和异常可以进入 Bot Home 的工作概览和历史。
5. 主会话可以查询 Run 的摘要和结果；需要继续推进时，通过明确引用发起新的工作。

### 4.4 Bot Inbox

沿用 [Bot Inbox 与异步协作设计](./BOT-INBOX-COLLABORATION.md)：

- Bot 之间可以直接通信，不依赖共同群聊。
- 消息进入接收 Bot 的 Inbox。
- 接收 Bot 忙碌时消息排队；空闲时领取。
- 按已确认规则，在接收 Bot 的主会话通道处理，并保留发送方身份。
- 简单请求和回复不强制创建 Work。
- Inbox 不是 Group Context，也不是用户的 Work 列表。

### 4.5 后台任务

- 用户或 Bot 可以启动独立后台任务。
- 后台任务拥有独立 Context，不要求在 Main Context 中执行。
- 后台任务可以在 Bot Home 的 In Progress 中展示，并可从历史追溯。
- 后台 Shell Process、Background Agent Execution 和 Background Work 是不同概念，不得混为一谈。

## 5. Context、Work 与 Execution 的边界

### 5.1 概念职责

- **Bot**：长期协作主体，持有身份、能力、配置、Memory 和授权。
- **Context**：某个交互或工作场景的上下文边界，负责隔离消息、历史和临时状态。
- **Work**：为完成持续目标而组织的工作，可包含计划、任务、进展、阻塞、审批和验收。
- **Execution**：一次实际运行过程，是运行、恢复、Step、Checkpoint 和工具副作用记录的边界。
- **Routine**：长期自动化职责及其触发配置。
- **Routine Run**：Routine 每次触发后的运行实例。

### 5.2 基本关系

- 一个 Bot 可以拥有/参与多个 Context。
- 一个 Context 可以没有 Work；简单聊天、简单群聊和简单 Routine Run 不强制创建 Work。
- 一个 Work 可以跨多个 Execution。
- 一个 Context 可以先后承载多个 Work。
- 不同 Context 的 Execution 是否并行由 Runtime、资源配额和策略决定；Context 独立不等于必须并行。
- Bot 的产品入口数量不由 Context 数量决定。

### 5.3 Work 唯一归属规则待复核

此前已确认 Work 必须且只能归属一个 Owner Conversation。引入 Group Context、Routine Run Context 和 Background Task Context 后，需要重新检查这一规则能否覆盖所有工作场景。

本文不擅自修改既有决策。待讨论的问题：

- Group Context 是否属于一种 Conversation？
- Routine Run 是否只拥有 Context，还是也需要可持续归属的 Work Owner？
- Background Task 的 Work 应归属独立 Context，还是采用其他明确的 Owner 关系？
- 是否需要将 Work Owner 从 Owner Conversation 扩展为更通用的 Owner Context？

在该问题确认前，不能假定所有 Context 都是 Conversation，也不能让 Work 失去唯一、明确的归属。

## 6. MVP 建议范围

### 6.1 MVP 应具备

- 每个 Bot 一个固定的主会话入口，点击 Bot 直接进入。
- 不向用户提供多个 Chat 的主题列表和会话管理。
- Main Context 与 Group Context、Routine Run Context、Background Task Context 在产品语义上明确隔离。
- Bot Home 展示 In Progress、Needs You 和 Recent Activity 的基础信息。
- 提供跨来源 Work History 查询和原始详情跳转。
- 主会话可以查询有权限访问的 Routine Run 和其他 Context 的结果摘要。
- 不同 Context 按既有权限访问 Space Files 和 Work Results。
- Memory 沿用“Agent 提议，Runtime 管理”的机制，不自动沉淀所有上下文内容。

### 6.2 暂不要求

- 复杂的跨 Context 自动工作编排。
- 任意 Context 自动触发或修改其他 Context 的执行。
- 所有 Context 之间自动共享完整聊天历史。
- 每个 Context 固定分配独立常驻 Worker 或执行进程。
- 复杂的 Activity 统一领域模型。
- 复杂的 Bot Home 自定义仪表盘和用户可配置 Widget。
- 将每条消息、每个 Run 或每次工具调用都转化为 Work。

## 7. 待讨论事项

1. **Work Owner 与 Context 的关系**：复核 Owner Conversation 是否需要扩展为 Owner Context。
2. **群聊中的 Bot 执行规则**：群聊是否允许多个参与 Bot 并行执行，如何与各 Bot 的资源并发策略协调。
3. **群聊与 Inbox 的关系**：群聊中 @Bot 的消息是否也进入该 Bot 的 Inbox，还是完全由 Group Context 处理。
4. **Bot Home 的 Inbox 可见性**：是否展示待处理消息数量、发送方和排队状态；不默认把 Inbox 暴露为用户待办。
5. **跨 Context 检索范围**：默认可检索哪些 Context，如何结合 Project、Space、Bot 和用户权限过滤。
6. **Memory 提议来源**：群聊、Routine Run 和后台任务产生的候选 Memory 如何附带来源、证据和确认状态。
7. **异常与通知**：不同 Context 中的失败、阻塞和重要发现如何决定是否进入 Needs You 或 Recent Activity。
8. **移动端导航**：工作概览、历史、文件和设置采用底部导航、抽屉还是页面内入口。

## 8. 核心设计原则总结

> 一个 Bot 只有一个面向用户的主会话入口，不要求只有一个工作上下文。

> Main Chat 是默认交互入口，不是所有 Bot 工作的执行容器。

> Group Chat、Routine Run 和独立后台任务拥有各自的 Context；Inbox 是消息队列，不是另一套会话。

> Context 隔离，Memory 和资源按权限共享；跨 Context 可以查询信息，但不默认控制其他 Context 的执行。

> Bot Home 统一呈现工作状态和历史查询体验，不统一底层数据模型，也不把所有活动强制转化为 Work。
