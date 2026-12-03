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

### 7.3 原始载荷与数据生命周期

原始载荷可能包含 Slack 消息、邮件正文、评论、用户标识和敏感内容。平台应定义：

- 原始载荷最小化存储与保留期限。
- 敏感字段过滤、加密和访问控制。
- Connection 断开、用户撤权、租户删除后的数据处理。
- Event 元数据与原始载荷分离存储的策略。
- 诊断、审计和重放所需数据的最小范围。

不应默认永久保存所有外部消息正文。

## 8. Routine 生命周期与用户体验

Routine 是用户真正管理的自动化对象。建议至少支持：

- Draft：创建和配置中。
- Active：启用并接受触发。
- Paused：暂时停止触发，保留配置。
- Disabled / Archived：停止使用，保留必要历史。

生命周期操作包括创建、编辑、测试运行、启用、暂停、恢复、停用和查看运行历史。

编辑 Routine 时，需要明确对已创建但尚未执行的 Run 是否生效。建议 Routine Run 记录触发时使用的关键配置快照或版本引用，避免后续编辑悄悄改变历史运行含义。

用户至少应能查看：

- 为什么触发（时间、事件、条件和来源）。
- 哪个 Routine 匹配、由哪个 Bot 处理。
- Bot 做了什么、是否创建 Work、是否委派。
- 是否等待审批、成功、失败或被跳过。
- 失败原因、重试状态和必要的恢复入口。

通知与主动执行分开授权。允许 Bot 提醒用户，不等于允许 Bot 自动执行所有后续动作。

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

1. MVP 首批 Provider 是否确定为 GitHub、Slack 和通用 Webhook？
2. Connection 的所有者是 User、Organization，还是支持两者并存？个人授权如何安全地用于 Project Routine？
3. 一个 Connection 对多个 Project / Routine 的共享授权如何表达和撤销？
4. Routine Version / 配置快照需要保存到什么粒度？
5. 同一 Routine 对同一资源的并发策略：拒绝、排队、合并还是替换？
6. Event Store 与 Queue 是否采用单库 Outbox，还是独立消息系统？
7. Event 原始载荷保留期限和隐私策略如何确定？
8. Condition Trigger 的状态检查频率、成本和 SLA 如何配置？
9. Routine Run 与 Work 的关联是否需要支持一对多，还是先限制为零或一个主要 Work？
10. 用户如何配置 Bot 的主动提醒、主动建议和主动执行权限？

## 12. 当前结论

当前建议采用统一 Event System：外部事件先进入平台，再由平台按订阅和 Trigger 规则决定是否启动 Routine；Bot 负责业务判断和后续行动，Runtime 负责可靠性、权限和调度。

这一方向可以避免每个 Bot 各自维护外部监听器，也能支持一个事件分发给多个 Bot，并为后续 Goal Tracking 和主动服务保留扩展空间。

但 Routine 的完整产品生命周期、MVP Provider 范围、数据保留策略、并发语义和基础设施选型仍需后续评审。
