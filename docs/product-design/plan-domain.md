# Work 与 Task Domain

## 1. Work 的定义

Work 是 Agent 按需创建的持续工作管理对象，表达一个需要持续推进的工作目标，包含目标与背景、约束和执行范围、完成标准、当前状态与重要决策、进展与结果引用，以及 requester、Owner Context 和 User / Organization / Project 范围。

Work 不是执行主体、进程、Runtime、Sandbox 或独立工作流程序。Work 必须由 Bot Runtime 执行，但 Work 本身不是每次执行都必须存在的对象。

## 2. 何时创建 Work

是否创建 Work 由 Agent 根据实际执行需要自主决定。请求处理流程、后台执行方式和 Context 创建都不强制要求先创建 Work；Agent 可以在执行开始时或执行过程中判断是否需要建立持续工作记录。

- 简单问答、翻译、短文本、简单计算和无需持续跟踪的一次性操作，通常不需要 Work。
- 一次性但耗时、多步骤的执行也不必然需要 Work。
- 需要跨多次 Execution 持续推进、明确管理目标和约束、跟踪完成标准或长期保持状态时，通常适合创建 Work。
- 整个执行周期没有创建 Work 也是有效情况，Execution 仍可正常运行、记录和完成。

用户表达的目标和要求是 Agent 判断的输入，不把 Work 创建变成用户必须显式操作的产品步骤。

## 3. Work 归属

**Work 唯一归属于创建它的 Context（Owner Context）。**

- Work 可以由 Main Context、Background Context 或 Routine Context 中的 Agent 创建，取决于实际创建它的 Context。
- Main Context 发起后台执行，不意味着 Main Context 必然创建 Work；如果后台 Agent 在 Background Context 中创建 Work，则该 Background Context 是 Owner Context。
- Main Context 是请求方 / 发起方和结果接收方，不会因为发起后台执行自动成为后台 Work 的 Owner。
- Routine Run 在自己的 Routine Context 中创建 Work（如果 Agent 判断确实需要）。
- Bot-to-Bot 消息由接收 Bot 的 Main Context 处理；接收 Bot 若在该 Context 创建 Work，则 Work 归属于该 Main Context。
- Work 不因执行者、Subagent、委派关系或执行位置变化而转移归属。
- 一个 Work 只有一个 Owner Context。

Work 同时记录 requester 与所属 User / Organization / Project 范围，避免把“谁发起”与“谁拥有 Context”混为一谈。

## 4. Work 与 Execution

- Work 是持续业务目标；Execution 是一次运行。
- 一个 Work 可以有多个先后发生的 Execution。
- Execution 可以不关联任何 Work；若该次运行服务于一个或多个 Work，应建立明确关联。
- Execution 可成功、失败、中断或取消；这些结果本身不直接决定 Work 是否完成。
- Work 只有在满足自身完成标准并经过必要验证后才标记完成。
- Execution 记录输入、工具调用、关键输出、检查点和错误；Work 保留跨 Execution 的目标、约束、重要决策、状态与结果引用。
- 技术重试、Worker 恢复不应无故创建新的 Work。

## 5. Work 状态

MVP 采用精简状态：

- active：正在推进。
- blocked：等待外部输入、用户决策或依赖条件。
- completed：完成标准满足。
- cancelled：明确取消。
- failed：无法继续且已结束。

等待审批等具体阻塞原因作为状态原因/事件记录，不必为每种原因创建顶层状态。暂停与恢复的交互细节待进一步明确。

## 6. Task 与 Todo

Task 只在 Work 确实需要可追踪的子目标时使用，不要求每个 Work 都拆 Task。MVP 不强制 Task Revision、Attempt 或复杂 Plan 层级。

Todo 是轻量提醒/状态标记，不等同于 Task，也不代表 Work 的验收完成。未完成 Todo 可在后续执行时重新注入上下文。

## 7. 验收与 Evidence

Work 应有与目标相称的完成标准。完成声明需要有可检查的结果或 Evidence；验证强度按风险和任务性质确定。若目标或约束在执行中调整，Agent 可以根据用户要求更新 Work，并通知相关执行活动重新评估；变更应保留记录，已完成操作不会因目标调整自动回滚。

MVP 先支持明确完成标准、记录关键输出或结果引用、基本结果检查；无法确认时不伪装为已完成。复杂的独立 Verification Policy、Verifier 编排和多级审批暂缓。

## 8. 取消与恢复原则

- 取消 Work 与取消当前 Execution 是不同操作。
- 取消请求需要传达到运行中的 Bot Runtime；已发生的外部副作用不能被假定自动回滚。
- Worker 崩溃、网络中断等技术故障应记录真实状态；外部副作用结果不确定时不能直接宣称失败或重试。
- Work 可以在后续 Execution 中继续推进，前提是重新核对当前状态与权限。

具体行为见 [后台执行](./background-agent-execution.md)。

## 9. 不采用的旧模型

当前 MVP 不采用以 Conversation 作为 Work 唯一归属边界的旧规则，也不要求独立 Work Run、Task Revision、Task Attempt、Coordinator、Plan Version 或复杂 DAG Runtime。
