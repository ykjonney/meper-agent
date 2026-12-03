# Work、Plan 与 Task 领域设计

> 状态：**Product Baseline（核心边界已确认；高级计划机制待验证）**
>
> 日期：2026-12-03
>
> 本文定义用户可见的 Work 与 Agent 规划能力。它优先描述产品语义，不要求每个概念都成为独立数据库实体。与底层 Execution、Step、Checkpoint、ToolInvocation 的关系见 [Domain Model Overview](./domain-model.md) 和 [Execution Model Proposal](../EXECUTION-MODEL-PROPOSAL.md)。

## 1. 核心判断

**Work 是一个需要持续推进的业务目标及其计划/任务状态；Plan 不必成为 Work 下面另一个强制的独立产品对象。**

用户从 Conversation 发起任务。Agent 判断任务是否需要持续跟踪：

- 简单、即时、低复杂度的请求，直接在当前交互中完成，不创建 Work。
- 需要多步骤推进、跨时间持续、等待用户/外部条件、可恢复或需要验收的任务，创建 Work。
- Work 创建时记录目标、约束、必要的任务清单和验收要求。
- Agent 可以根据执行情况调整任务清单和顺序，但不能擅自改变用户目标、明确约束、审批要求或验收标准。

Work 不是一次模型调用、一次 Execution、一个 Sandbox，也不是必须采用 DAG 的 Workflow。

## 2. 核心领域边界

| 概念 | 语义 | 是否 MVP 必须独立对象 |
|---|---|---|
| Conversation | 用户与 Agent 的交互历史；Work 的唯一归属边界 | 是 |
| Work | 需要持续推进的业务目标、计划、任务与验收状态 | 是 |
| Task | Work 中可跟踪的工作项 | 是（可先作为 Work 子资源） |
| Todo / Reminder | Agent 的轻量待办提醒，用于提示未完成事项 | 否，不等同于 Task |
| Execution | 一次实际运行，负责模型/工具执行、事件、Checkpoint 和恢复 | 是 |
| Step | Execution 内部执行步骤或运行事件的结构化表示 | 由 Execution Runtime 决定 |
| Workflow / DAG | 需要确定性执行、固定顺序或强制 Gate 的可复用流程 | 按需 |
| Verification | 根据验收标准和证据判断任务/Work 是否完成 | 能力必须有；MVP 可先轻量实现 |
| Agent Local Plan | Agent 为局部工作制定的内部计划 | 否，可先作为执行上下文 |

不要为了表达“先做 A 再做 B”而同时创建 Work Plan、Plan Version、Milestone、Task Revision、Task Attempt 等多层对象。只有当真实业务需要独立生命周期、并发控制或审计时，才将其提升为独立持久化模型。

## 3. Work 生命周期与归属

### 3.1 创建与归属

- Agent 根据目标复杂度、持续时间、阻塞可能性和验收需求判断是否创建 Work。
- 用户可以在产品交互中调整 Work 边界或明确要求创建/不创建。
- 每个 Work 必须且只能归属一个 Owner Conversation。
- Work 可以显式关联 Project，但关联 Project 不改变 Owner Conversation，也不自动共享 Work 的执行状态或私人上下文。
- Work 可以访问 Personal Space / Project Space 中被授权的文件；文件长期归属由 Space 决定，不由 Work 拥有。

### 3.2 生命周期

Work 的业务状态应表达用户关心的整体进度，例如：

- Active：正在推进。
- Blocked：因权限、审批、外部条件或用户输入而无法继续。
- Completed：满足最终验收条件。
- Failed：按当前策略无法继续，且没有可行的自动恢复路径。
- Cancelled：由有权主体取消。

Paused / Awaiting Approval 等具体状态是否单独呈现，可由产品交互决定；不要让 Work 状态复制 Execution 的技术状态。

### 3.3 Work 可以跨 Execution

Work 是持续目标，Execution 是一次运行。一个 Work 可以经历多个 Execution：

- 一次 Execution 正常结束，不代表 Work 完成。
- Execution 因等待审批、用户输入或外部条件结束时，Work 可以保持 Active 或 Blocked。
- 后续继续推进时，Runtime 创建新的 Execution，并读取 Work 当前目标、任务状态、Todo 提醒和必要上下文。
- Work 结束后保留结果、验收和关联文件，不再作为活动任务继续执行。

## 4. Task 与计划表达

### 4.1 Task 是可选的结构化分解

Work 可以包含简单 Task 列表，用于呈现关键步骤、责任和完成情况。不是每个 Work 都需要拆分 Task；短小任务可以只有目标和结果。

MVP Task 字段建议保持精简：

- 稳定 ID；
- 标题和简要说明；
- 状态；
- 可选依赖；
- 可选负责人 / Agent；
- 可选验收条件；
- 结果摘要和 Evidence 引用。

任务依赖优先支持简单的先后关系。高级 DAG、动态调度、跨 Work 依赖暂缓。

### 4.2 Agent 负责规划，Runtime 负责可靠性

Agent 可以：
- 决定是否创建 Work；
- 将目标拆成必要的 Task；
- 调整未完成 Task 的顺序、内容和依赖；
- 在授权范围内委派专业 Agent；
- 根据新证据重新规划；
- 提交任务完成声明和结果。

Runtime 负责：
- 持久化 Work 与 Task 的权威状态；
- 校验状态转换和用户权限；
- 记录执行关联、关键事件和 Evidence；
- 防止重复派发和并发状态覆盖；
- 在恢复时重建 Work 当前状态；
- 执行审批、工具权限和安全策略。

Agent 的计划可以变化，但已发生的 Execution、工具调用、副作用和已保存文件是事实，不能因重新规划而被抹除。

### 4.3 Replanning

重新规划是 Work 推进中的正常行为，不要求每次都生成完整 Plan Version。

当目标、约束、依赖、证据或执行结果发生实质变化时：
1. Agent 读取当前 Work 和 Task 状态。
2. 形成调整建议及原因。
3. Runtime 校验调整是否违反用户目标、权限和审批要求。
4. 更新未完成 Task；必要时保留历史变更记录。
5. 已完成 Task 和已发生执行事实不被静默改写。
6. 对正在执行且受计划变化影响的任务，先协调停止、等待或继续，不允许仅修改计划就假设旧 Execution 已停止。

只有未来需要复杂审计、并行工作副本或计划结构比较时，再引入不可变 Plan Version / Revision 体系。

## 5. Todo 与 Reminder

Todo 是 Agent 使用的轻量提醒机制，不是 Work Task 的替代品，也不是第二套长期任务管理系统。

- Todo 用于提醒 Agent 尚未完成的事项、下一步或离开前需要记住的状态。
- Todo 状态独立保存，不随模型上下文压缩而丢失。
- Runtime 在 Execution 正常结束前检查是否仍有未完成 Todo，并提醒 Agent 一次。
- 未完成 Execution 后续恢复时，入口读取 Todo 并提醒一次。
- 提醒不是强制门控；Agent 可以继续执行，也可以说明阻塞后结束。
- Todo 不应被自动解释为用户承诺、Work Task 或验收结果。

如果用户需要长期跟踪、分配、验收的工作项，应使用 Work Task，而不是只写入 Todo。

## 6. Execution、后台 Work 与 Shell Process

### 6.1 Execution

Execution 是一次实际运行边界，负责技术状态、模型与工具调用、Step、Checkpoint、事件、资源绑定和恢复。Execution 不是 Work，也不是 Task。

Task 可以关联多个 Execution；一次 Execution 也可能推进 Work 中多个相关 Task。MVP 不需要为每个模型调用或工具调用创建独立业务 Task。

### 6.2 同步与后台行为

- 默认情况下，Agent 在当前 Conversation 中推进 Work；用户在执行过程中输入新消息，通常表示打断/调整当前执行，而不是自动创建并行执行。
- 对耗时较长、用户不必持续等待的工作，Agent 可以建议或按已授权规则将后续工作作为后台 Work 继续推进。
- 用户也可以从一开始就启动独立后台 Agent Execution，不占用当前交互执行过程。
- 后台 Work 仍归属其 Owner Conversation；后台执行不改变 Work 的业务归属。
- 只有当任务确实已分离、状态和资源隔离明确时，用户才应在同一 Conversation 中继续进行不相关交互。

### 6.3 Shell Process 不是后台 Work

普通 Shell 命令的后台运行（例如启动服务、长时间编译或下载）是 Sandbox / Process Runtime 的进程管理行为。

- Shell Process 可以属于某个 Execution。
- 它不自动创建 Work，也不自动拥有独立的产品级目标、计划和验收状态。
- Execution 结束时如何保留、监控或终止进程，由 Sandbox Runtime 策略决定。
- 后台 Work 是产品层持续推进的工作；后台 Shell Process 是运行时仍在运行的进程。两者不能混用。

## 7. Verification 与完成条件

Agent 的“已完成”声明不自动等于 Work / Task Completed。

- Work 以用户目标和最终验收条件为准。
- Task 可以有局部验收条件。
- Agent 提交结果和 Evidence；Runtime 根据风险决定是否需要自动检查、独立验证器或人工确认。
- 普通低风险任务可以采用轻量验证。
- 代码修改可使用测试、Lint、Review 等证据。
- 生产环境操作和关键业务决策需要更严格的权限检查、审批和结果验证。
- 验收失败时，Work 可以继续调整计划、重试或进入 Blocked；不能仅因 Execution 成功就标记 Work 完成。

## 8. Agent Delegation 与 Workflow

### 8.1 Delegation

Agent 可以将 Work 中的局部任务委派给已显式绑定且获准使用的专业 Agent。委派默认不创建新的 Work；目标 Agent 的局部计划和执行属于委派执行上下文。

父 Agent 仍对 Work 的最终目标和验收负责。子 Agent 的结果必须以结构化结果、Evidence 和可访问的 Space 文件交接；不能假设父子 Agent 自动共享完整对话或权限。

### 8.2 Workflow / DAG

Agent 负责理解目标、规划和动态调整；Workflow / DAG 负责需要确定性顺序、可复用步骤、强制 Gate 或稳定集成的流程。

MVP 只在真实需要时使用 Workflow，不要求所有 Work 都转换成 DAG。高级 DAG 调度、复杂并行分支和自动成本优化属于后续能力。

## 9. MVP 范围

### 必须支持

- Agent 根据任务需要创建或不创建 Work。
- Work 唯一归属 Owner Conversation，可显式关联 Project。
- Work 目标、状态、关键 Task、简单依赖和结果摘要持久化。
- Work 可以跨 Execution 延续；Execution 结束不自动结束 Work。
- Agent 可以在边界内调整未完成任务。
- Todo 作为独立轻量提醒持久化，并在 Execution 边界提醒。
- Work / Task 完成有基本 Evidence 与风险分级验证。
- 支持用户打断、阻塞、审批等待和后续恢复。
- 区分后台 Work 与后台 Shell Process。

### 暂缓（不代表产品不做）

- Work Run 作为独立业务聚合层。
- 独立 Work Plan / Plan Version / Milestone 复杂版本体系。
- Task Identity / Revision / Attempt 三层持久化模型。
- 同一 Task 多个并行顶层 Attempt、竞争式 Agent 评估。
- 任意嵌套 Local Plan 和多层 Plan 聚合。
- 高级 DAG、自动调度和跨 Work 依赖。
- 完整的变更集、计划 Diff 和计划回滚 UI。

这些能力只有在并行执行、审计、复杂重规划或规模化调度确实需要时再引入。当前架构可以保留扩展点，但不应让这些对象成为 MVP 核心闭环的前置条件。

## 10. 待验证问题

1. 哪些 Work 状态需要直接呈现在用户 UI，哪些属于内部状态。
2. Work 中 Task 的最小字段和完成验证默认策略。
3. Agent 将当前 Work 转入后台时的用户确认与通知规则。
4. 用户打断当前执行时，哪些 Shell Process 应继续、暂停或终止。
5. Work 关联 Project 后，Project 成员可见哪些 Work 元数据，是否需要显式分享。
6. 多 Agent 同时参与一个 Work 时，任务分配和结果交接的最小结构。
7. 在什么业务场景下需要 Work Run、Plan Version、Task Revision 和 Attempt 独立持久化。

## 11. 与历史设计文档的关系

此前 [Plan Runtime Integration & Recovery Protocol](./plan-runtime-integration.md) 详细设计了 Work Run、Plan Version、Task Revision、Task Attempt、Coordinator、Outbox / Inbox 等机制。该文档保留为高级持久化与恢复机制的候选技术方案，但不再定义 MVP 必须采用的产品对象层级。

实现时应先保证 Work、Task、Execution 的事实边界和可靠恢复，再按实际复杂度逐步引入更细的持久化模型。
