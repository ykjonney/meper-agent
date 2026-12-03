# Automation / Routine 与统一 Event System 设计

> 状态：**Product / Architecture Proposal**
>
> 日期：2026-12-03
>
> 本文记录当前讨论形成的产品边界与架构建议。统一事件入口和平台路由是当前推荐方向；MVP 范围、具体数据模型细节及基础设施选型仍需评审，不代表已经批准实施。

## 1. 目标与核心判断

Automation 不应被理解为“定时任务”。产品需要支持 Bot 在用户授权范围内持续承担职责，并在时间、外部事件或条件满足时主动开始一次新的处理。

长期产品方向可称为 **Bot Proactive Service（Bot 主动服务体系）**，覆盖：

- Schedule：定时或周期性执行。
- Event Listening：监听外部系统事件。
- Condition Monitoring：观察状态并在条件满足时触发。
- Goal Tracking：围绕长期目标跟踪进展。
- Proactive Follow-up：主动提醒、建议或发起后续工作。

核心原则：

1. **Routine 定义自动化意图**：何时触发、由哪个 Bot 处理、触发后要做什么。
2. **Event System 是平台公共基础设施**：可靠接收、保存、规范化、路由和分发外部事件。
3. **Bot 负责业务理解与行动决策**：理解事件意义、决定是否创建 Work、是否委派以及如何处理。
4. **Runtime 负责调度和治理**：授权校验、限流、并发控制、审批和执行生命周期。
5. **不对每个事件调用 LLM**：优先使用确定性规则完成过滤、匹配和路由，仅对符合条件的触发启动 Bot。

## 2. 概念边界

| 概念 | 职责 | 示例 |
|---|---|---|
| Connection | 平台连接外部服务的认证与授权关系 | 用户授权 GitHub Organization |
| Event Subscription | 平台向 Provider 注册或维护的监听关系 | 订阅某仓库的 PR 事件 |
| Event | 外部发生的事实信号 | PR #123 被更新 |
| Trigger | Routine 的启动匹配条件 | PR 更新且目标分支为 main |
| Routine | 触发后要执行的自动化定义 | 由 Developer Bot 审查 PR |
| Routine Run | 一次 Routine 被触发后的运行记录 | 本次 PR 审查触发记录 |

需要特别区分：

- Connection 解决“平台凭什么访问外部服务，以及能访问什么”。
- Event Subscription 解决“平台从外部服务接收哪些事件”。
- Trigger 解决“什么事件或条件满足时启动自动化”。
- Routine 解决“启动后 Bot 应该做什么”。
- Event 匹配成功不代表 Bot 自动拥有读取资源或执行写操作的权限。

一个 Connection 可以供多个已授权的 Routine 使用；多个 Routine 也可以共享同一外部监听。不要为每个 Bot 单独启动一套 GitHub Webhook、Slack Socket 或轮询进程。

## 3. Trigger 类型

产品层建议统一支持以下触发类型：

| 类型 | 触发来源 | 示例 |
|---|---|---|
| Schedule Trigger | 时间 | 每天早上汇总项目进展 |
| Event Trigger | 外部事件 | GitHub PR 创建、Review 提交、CI 失败；Slack 中 @Bot |
| Condition Trigger | 状态条件 | PR 24 小时未 Review；Issue 超过 SLA |
| Webhook / API Trigger | 外部系统主动调用 | 部署平台通知发布完成 |
| Manual / Conversational Trigger | 用户主动操作或对话 | 用户要求每周执行一次检查 |

Condition Trigger 可以作为用户可理解的产品能力，但底层不必对应独立的事件来源。它可以由事件驱动状态更新，再由定时检查补偿；也可以由周期性查询计算条件是否满足。

Trigger 是匹配规则，不是常驻监听进程。监听、轮询和条件计算由平台 Runtime 负责。

需要区分**业务策略**与**Routine 触发**：例如“CI 必须通过才能合并 PR”是仓库/组织的合并策略，应由 GitHub Ruleset、Branch Protection 或等价策略执行；它不是 Routine 的执行失败。CI 失败可以作为 Event Trigger，唤醒 Bot 分析原因，但 Bot 正常识别并报告 CI 失败属于正常业务结果。

## 4. 统一 Event System 架构

推荐采用“外部事件先进入平台统一 Event System，再由平台决定唤醒哪些 Bot”的模式。

```text
External Systems
  GitHub / Slack / Linear / Email / Webhook
          |
          v
Event Ingestion
  验签、身份识别、接收确认
          |
          v
Event Normalization
  统一事件信封，保留原始载荷引用
          |
          v
Event Store + Durable Queue
  持久化、去重、重试、消费状态
          |
          v
Event Router
  按 Tenant / Connection / Resource / Event Type 匹配
          |
          v
Trigger Evaluator
  条件过滤、合并、限流、授权前置检查
          |
          v
Activation Dispatcher
  为匹配的 Routine 创建 Routine Run 并调度
          |
          v
Bot Runtime
  理解事件、决定行动、创建 Work / Execution 或委派
```

### 4.1 Event Ingestion

- 接收 Provider Webhook 或平台主动拉取的事件。
- 对支持签名的 Provider 验证签名和时间窗口。
- 识别租户、Connection、Provider 和事件来源。
- 尽可能先持久化事件，再向 Provider 返回成功，避免“已确认接收但事件丢失”。
- 对不支持 Webhook 的 Provider，可由平台 Polling Worker 产生等价的内部事件。

### 4.2 Normalization

统一事件信封建议至少包含：

- `tenant_id`
- `connection_id`
- `provider`
- `provider_event_id`
- `event_type`
- `resource_type` / `resource_id`
- `occurred_at` / `received_at`
- `payload_ref`（原始载荷或规范化载荷的引用）
- 可选的 Provider 版本、事件序列号和关联 ID

规范化不应抹掉 Provider 特有信息。应保留原始载荷引用或必要字段，以便诊断和后续扩展。

### 4.3 Store、Queue 与 Router

- 事件应有持久化记录和可恢复的异步处理机制。
- Router 根据订阅关系和资源范围查找候选 Routine，不直接调用 LLM。
- 一个事件可能匹配多个 Routine，必须分别记录每个匹配目标的处理状态；不能用单一 `processed=true` 表示整个事件已处理。
- Routine Run 创建与事件分发之间需要可恢复机制，例如事务内 Outbox 或等价方案，避免事件已保存但触发记录未创建。
- 队列按实际吞吐和运维能力选型，不预设必须使用 Kafka。

### 4.4 Trigger Evaluator 与 Dispatcher

Evaluator 负责确定性判断：

- Provider / Event Type / Resource 是否匹配。
- 仓库、频道、分支、标签等过滤条件是否满足。
- 是否处于静默时间、是否超过触发频率限制。
- 是否需要合并短时间内的重复或相关事件。
- Routine 是否启用，Connection 和相关授权是否仍有效。
- 是否触发并发上限、预算和防重入策略。

通过评估后，Dispatcher 创建 Routine Run，并交给 Bot Runtime 调度。Bot 是否创建 Work 由任务性质决定，不由事件触发本身强制决定。

## 5. Event、Routine Run、Work 与 Execution

这几个对象表达不同事实：

| 对象 | 表达的事实 | 是否每次事件都创建 |
|---|---|---|
| Event | 外部系统发生了什么 | 对纳入平台处理的事件创建 |
| Routine Run | 某个自动化定义因触发而运行了一次 | 每次实际触发创建 |
| Work | 一段需要持续推进、恢复或验收的工作 | 否 |
| Execution | Agent / Runtime 的一次实际运行 | 由运行调度产生，可多次 |

示例：

- Slack 中有人 @Bot 询问一个简单问题：创建 Routine Run，Bot 可以直接回复，不必创建 Work。
- GitHub PR 更新触发代码审查：创建 Routine Run；如果审查需要持续执行、等待 CI 或用户审批，可以创建 Work。
- 事件触发后需要专业能力：Bot 可以在授权范围内委派给 Specialist Bot。
- 需要写评论、合并 PR 或修改外部资源等敏感动作：仍走现有工具权限与审批机制。

Routine Run 是自动化触发和运行历史，不是 Work 的别名，也不是 Execution 的别名。一次 Routine Run 可以产生零个或一个主要 Work，也可能调度多个 Execution；具体关联规则仍需在详细模型中确定。

## 6. 多 Bot 分发与权限

一个事件可以匹配多个 Routine，一个 Routine 可以订阅多个事件。

例如 PR #123 更新后：

- Developer Bot 的 Routine 启动代码审查。
- Project Bot 的 Routine 更新项目进展。
- Research Bot 没有匹配订阅，因此不启动。

必须分开检查三层权限：

1. **事件接收权限**：Connection 是否允许平台接收该 Provider、仓库或频道的事件。
2. **资源读取权限**：被唤醒的 Bot 是否仍有权读取对应 PR、Issue 或消息。
3. **动作执行权限**：Bot 是否有权发表评论、修改 Issue、触发部署等。

事件匹配不能自动扩大 Bot 的资源权限。委派给其他 Bot 时，仍需检查 Delegation Binding、调用授权和目标 Bot 的有效权限。

多租户场景可以共享底层接入服务和队列，但必须在 Connection、Tenant、Project、Routine 和资源授权之间校验关系。不能只依赖事件载荷中的 `tenant_id`。

## 7. 事件语义与可靠性

### 7.1 Event 是信号，不是当前状态事实

外部事件可能重复、延迟、乱序，事件载荷也可能已经过时。

- Event 表示“某件事发生过”。
- Provider API 是读取当前资源状态的来源。
- Bot 在执行重要动作前，应重新读取必要的最新状态。
- 不能仅凭旧 Webhook 载荷执行高影响副作用操作。
- 若工具调用因中断而结果未知，应按 UNKNOWN 处理，先查询核实，不应盲目重试。

### 7.2 必须考虑的可靠性能力

- 去重：优先使用 Provider Event ID；无稳定 ID 时定义业务幂等键。
- Durable Queue：事件进入队列后可在 Worker 故障后恢复。
- Retry / Dead Letter：区分可重试错误与永久错误，支持失败隔离。
- Ordering / Version Check：对有版本或序列号的资源检测乱序和过期事件。
- Replay：支持受控重放，重放必须避免重复副作用。
- Rate Limit：按 Provider、Connection、Tenant、Routine 等维度限制。
- Coalescing：短时间内多个相似事件可以合并为一次 Bot 激活，但保留事件关联。
- 并发与防重入：避免同一 Routine 对同一资源并发执行冲突动作。
- 可观测性：记录接收、路由、匹配、调度、执行和失败阶段。

重试投递不等于重做业务动作。对外部写操作仍需幂等键、状态查询或审批保护。

**失败范围边界：**这里的 Retry / Dead Letter 针对事件接收、持久化、路由、调度和执行链路的技术/运行异常，不针对 AI 得出的业务结论。AI 发现 CI 失败、代码缺陷、风险或违规，是正常业务结果；只有 Bot 因模型服务异常、工具调用异常、Runtime/Sandbox 故障、超时或中断等原因未能正常完成任务，才属于执行失败。业务策略拒绝某项操作（例如 CI 未通过而拒绝合并）也是策略正常生效，不是 Routine Failed。

### 7.3 原始载荷与数据生命周期

原始载荷可能包含 Slack 消息、邮件正文、评论、用户标识和敏感内容。平台应定义：

- 原始载荷最小化存储与保留期限。
- 敏感字段过滤、加密和访问控制。
- Connection 断开、用户撤权、租户删除后的数据处理。
- Event 元数据与原始载荷分离存储的策略。
- 诊断、审计和重放所需数据的最小范围。

不应默认永久保存所有外部消息正文。

## 8. Routine 产品模型与用户体验

Routine 是用户或组织创建并长期管理的一项自动化职责：配置触发条件，以及触发后由哪个 Bot 执行什么任务。

**Routine 是用户管理的完整对象；Trigger 是 Routine 内部配置的启动条件。** 用户主要操作 Routine，不需要分别管理 Event、Event Subscription 或底层监听进程。

### 8.1 Routine 配置界面

建议采用围绕单个 Routine 的设置页面，包含：

- 基本信息：名称、描述、启用状态、适用范围/仓库或项目、创建者。
- 触发器：添加一个或多个 Schedule、GitHub、Slack、Microsoft Teams、Sentry、Linear、Webhook、PagerDuty 等触发器。
- 执行配置：选择执行 Bot、任务指令及必要的执行策略。
- 记忆：配置运行时可使用的相关记忆或上下文。
- 工具或 MCP：配置该 Routine 可使用的工具能力；配置本身不自动授予工具或 Connector 权限。
- 运行历史：查看每次触发的来源、执行结果和失败原因。

设置与运行历史可以作为同一 Routine 下的两个主要页面/Tab。Routine 的启用开关控制是否接受新的触发。

### 8.2 Trigger 配置

一个 Routine 可以配置多个 Trigger，默认采用 **OR 关系**：任意一个启用的 Trigger 满足条件，就可以触发该 Routine。

例如“代码审查助手”可以同时配置：
- GitHub：拉取请求创建。
- GitHub：拉取请求更新。
- GitHub：收到 Review。
- Manual：用户手动运行。

每个 Trigger 自己保存必要的 Provider、资源范围和过滤条件，例如仓库、分支、事件类型。多个 Trigger 不需要拆成多个 Routine。若未来需要“多个条件同时满足”，再显式增加 AND / 条件组合能力，不把它作为 MVP 默认语义。

### 8.3 Routine 所有权与执行者

Routine 属于 User 或 Organization；Bot 只是执行者。Scope（例如 Personal / Project / Organization）表达使用和可见范围，不自动改变 Owner。

例如，用户在 Project 中创建 Routine：
- Owner 是 User。
- Scope 是该 Project。
- Executor 是用户授权使用的 Developer Bot。

Project 关联不会自动转移 Routine 所有权，也不会自动扩大 Bot、Connection 或资源权限。

### 8.4 生命周期与修改语义

Routine 的最小生命周期：
- Draft：创建和配置中，不接受自动触发。
- Active：启用，接受触发。
- Paused：暂停接受新触发。
- Archived：停止使用，保留必要历史记录。

产品行为：
- Update：修改当前配置；修改只影响后续触发。
- Pause：取消尚未开始的 Run；已经开始执行的 Run 继续。
- Resume：恢复接受新触发，不补跑暂停期间错过的事件。
- Archive：停止接受新触发，取消尚未开始的 Run；已经开始的 Run 继续。
- Delete：优先采用归档/软删除语义，避免破坏运行历史和审计关联。

Routine 不需要独立 Revision 领域对象。配置编辑直接更新当前配置即可。若将来确实需要变更审计或回滚，可按实际需求增加普通审计记录或配置历史，不应提前引入完整版本系统。

### 8.5 Run 的执行边界

Run 的执行边界保持简单：
1. Event 到达并持久化。
2. 平台根据当前 Routine / Trigger 配置判断是否匹配。
3. 匹配后创建 Routine Run，进入 Pending。
4. Run 真正开始时读取当时的 Routine 执行配置，并进行权限检查。
5. 一旦进入 Running，本次执行使用启动时读取的配置；之后 Routine 修改不影响它。

因此，Routine 修改只影响后续触发；已经开始的执行不受影响。尚未开始的 Pending Run 不应被当作已开始的任务。若在 Pending 期间 Routine 被暂停或归档，则按上述规则取消；若只是普通配置更新，MVP 可在 Run 开始前使用最新配置并重新验证触发条件。

Runtime 必须以原子方式处理 Pause 与 Run Claim 的竞态：Pause 先生效则 Pending Run 不能开始；Run 先成功进入 Running，则继续执行。不能依赖 Worker 本地缓存的 Routine 状态。

### 8.6 Routine Run 状态与 Work

Routine Run 是一次触发运行记录，不等于 Work 或 Execution。

最小状态建议：
- Pending：已匹配，等待调度。
- Running：已经开始执行。
- Succeeded：执行链路正常完成；业务结果可以是“发现问题”“没有发现问题”“条件不满足”或“策略拒绝操作”。
- Failed：Routine 自身的触发处理或执行链路发生异常，未能正常完成。
- Skipped：执行前发现已不满足触发条件或不再适用（是否保留为独立状态仍待确认）。
- Cancelled：在开始前因 Pause / Archive 等操作取消。

需要审批时复用现有 Work / Execution 审批机制。Routine Run 可以展示等待审批等派生信息，但不另建一套 Routine 专属审批状态机。

Bot 可以直接处理简单事件而不创建 Work；只有需要持续推进、恢复或验收的任务才创建 Work。运行历史至少展示触发来源、匹配的 Trigger、执行 Bot、开始/结束时间、结果及失败原因。

### 8.7 执行状态与业务结果分离

Routine Run 至少需要表达两个独立维度：**执行状态**和**业务结果**。不能用 Run 的 Succeeded / Failed 表示业务对象是否符合要求。

| 场景 | Run 执行状态 | 业务结果 |
|---|---|---|
| Bot 正常审查 PR，发现 CI 失败 | Succeeded | 发现 CI 问题 |
| Bot 正常审查 PR，发现代码缺陷 | Succeeded | 发现代码问题 |
| Bot 正常检查，未发现问题 | Succeeded | 未发现问题 |
| CI 未通过，合并策略拒绝合并 | 若 Routine 正常完成则 Succeeded | 操作被策略拒绝 |
| GitHub API 限流，重试后完成 | Succeeded | 按实际分析结果记录 |
| GitHub 授权过期，无法读取 PR | Failed（或等待重新授权，具体状态待定） | 结果未完成 |
| 模型服务、Tool、Runtime 或 Sandbox 异常导致任务无法完成 | Failed | 结果未完成或部分完成 |
| 执行中断，外部写操作结果未知 | 不能直接判定成功或失败；需核实副作用状态 | UNKNOWN / 待核实 |

执行失败应记录失败阶段、错误类别、是否可重试、重试次数、最后错误及关联事件/工具调用。AI 对业务问题的识别、分类和建议应记录在业务结果中，不进入失败统计。

重试只用于可恢复的执行链路异常。对于授权失效等需要用户介入的问题，应暂停后续执行并提示重新授权；对于结果未知的外部副作用，先查询 Provider 当前状态，不得盲目重放。

## 9. MVP 范围候选（待确认）

以下只是建议分层，不是已经批准的 MVP 承诺。

### P0 候选：建立最小可靠闭环

- Connection 的基础授权和状态管理。
- Event Ingestion、规范化、持久化和异步分发。
- Routine、Trigger、Routine Run 的最小模型。
- Schedule Trigger 与通用 Webhook。
- 优先验证 GitHub Webhook：PR、Issue、Push 等基础事件。
- 优先验证 Slack Events：@Bot 等明确交互事件。
- 基础资源过滤、去重、重试、租户隔离和权限检查。
- 运行记录、失败原因和暂停 / 恢复。

### P1 候选：提高可用性与覆盖面

- Polling Provider。
- Condition Trigger 和周期性状态检查。
- 事件合并、乱序处理与资源版本检查。
- Routine 测试运行、手动重放和失败恢复。
- Slack 关键词、Reaction 等更丰富事件。
- Linear、Sentry、PagerDuty 等更多 Connector。

### P2 候选：主动服务体系

- 任意网页或外部资源 Watch。
- 多事件关联和复杂条件规则。
- Goal 驱动的持续跟踪。
- 更丰富的主动建议、跟进和主动执行策略。

## 10. 技术实现候选（未选型）

可以从简单、可运维的组合开始：

| 能力 | 候选方案 | 说明 |
|---|---|---|
| 业务配置与运行记录 | PostgreSQL 或现有业务数据库 | Connection、Routine、Trigger、Run 和事件元数据 |
| 队列 | Redis Streams、RabbitMQ 等 | 按吞吐、投递语义和运维能力选择；早期不必强制 Kafka |
| 大型原始载荷 | S3 兼容对象存储 | 只保存必要载荷，数据库保存引用和索引 |
| 异步执行 | Worker Pool | 处理接收后事件、条件评估和 Routine 调度 |
| 调度 | 现有 Scheduler 或独立调度 Worker | Schedule 与周期性 Condition 检查 |
| 可靠分发 | Transactional Outbox 或等价机制 | 避免数据库提交与队列发布之间丢失触发 |

技术选型需要结合当前仓库已有的数据库、队列、Worker 和部署形态做代码审计与运行验证。本文不预设必须引入新的中间件。

## 11. 待决问题

以下问题仍需讨论；已确认的 Routine 归属、Pause / Update 语义、Trigger OR 关系及不引入独立 Revision 对象不再列为待决项。

### 11.1 产品范围与授权

1. MVP 首批 Provider 是否确定为 GitHub、Slack 和通用 Webhook？
2. Connection 的所有者是 User、Organization，还是支持两者并存？个人授权如何安全地用于 Project Routine？
3. 一个 Connection 对多个 Project / Routine 的共享授权如何表达和撤销？
4. Routine 创建者离开组织、失去 Project 权限或 Bot 被停用后，Routine 应暂停、转移 Owner，还是要求重新指定执行者？

### 11.2 运行与并发

5. 同一 Routine 对同一资源的并发策略：拒绝、排队、合并还是替换？
6. Routine Run 与 Work 的关联是否需要支持一对多，还是先限制为零或一个主要 Work？
7. Run 的超时、最大重试次数、退避策略和总运行预算如何设定？哪些错误可自动重试，哪些必须等待用户处理？
8. 普通配置更新后，Pending Run 在开始时使用最新配置并重新验证触发条件；这一语义是否作为最终规则？
9. `Skipped` 是否需要作为独立 Run 状态，还是记录为未触发/忽略原因即可？

### 11.3 事件与数据可靠性

10. Event Store 与 Queue 是否采用单库 Outbox，还是独立消息系统？
11. Event 原始载荷保留期限和隐私策略如何确定？
12. 同一 Provider Event ID 的去重窗口、无 Event ID 时的幂等键，以及人工 Replay 的防副作用规则如何确定？
13. Condition Trigger 的状态检查频率、成本和 SLA 如何配置？

### 11.4 用户体验与治理

14. 用户如何配置 Bot 的主动提醒、主动建议和主动执行权限？
15. 哪些 Run 结果需要通知用户：仅失败/阻塞/需决策，还是允许 Routine 单独配置成功通知？
16. Routine 的测试运行、手动触发、重放和失败恢复，哪些进入 MVP？
17. 业务策略（例如 CI 必须通过才能合并）由 Provider 原生策略还是平台 Policy 管理？平台是否只负责在 Bot 尝试操作时执行策略检查？

## 12. 当前结论

当前建议采用统一 Event System：外部事件先进入平台，再由平台按订阅和 Trigger 规则决定是否启动 Routine；Bot 负责业务判断和后续行动，Runtime 负责可靠性、权限和调度。

这一方向可以避免每个 Bot 各自维护外部监听器，也能支持一个事件分发给多个 Bot，并为后续 Goal Tracking 和主动服务保留扩展空间。

但 Routine 的完整产品生命周期、MVP Provider 范围、数据保留策略、并发语义和基础设施选型仍需后续评审。
