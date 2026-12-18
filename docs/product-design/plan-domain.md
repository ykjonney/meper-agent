# Work 与 Task Domain

## 1. Work 的定义

Work 表达一个需要持续推进的工作目标，包含目标与背景、约束和执行范围、完成标准、当前状态与重要决策、进展与结果引用，以及 requester、Owner Context 和 User / Organization / Project 范围。

Work 不是执行主体、进程、Runtime、Sandbox 或独立工作流程序。Work 必须由 Bot Runtime 执行。

## 2. 何时创建 Work

不要求每条消息都创建 Work。

简单问答、翻译、短文本、简单计算和无需持续跟踪的一次性操作，通常直接在 Main Context 交互完成。

多步骤任务、耗时任务、需要跨多次 Execution 推进或需要明确完成标准与状态的任务，通常创建 Work。是否创建由 Bot 根据用户目标判断；用户也可以明确要求创建或不创建。

## 3. Work 归属

**Work 唯一归属于创建它的 Context（Owner Context）。**

- Main Context 发起复杂任务时，后台 Context 创建并拥有 Work。
- Main Context 是 requester / 发起方和结果接收方，不是该后台 Work 的 Owner。
- Routine Run 在自己的 Routine Context 中创建 Work（如果确实需要持续 Work）。
- Bot-to-Bot 消息由接收 Bot 的 Main Context 处理；接收 Bot 若在该 Context 创建 Work，则 Work 归属于该 Main Context。
- Work 不因执行者、Subagent、委派关系或执行位置变化而转移归属。
- 一个 Work 只有一个 Owner Context。

Work 同时记录 requester 与所属 User / Organization / Project 范围，避免把“谁发起”与“谁拥有 Context”混为一谈。

## 4. Work 与 Execution

- Work 是持续业务目标；Execution 是一次运行。
- 一个 Work 可以有多个先后发生的 Execution。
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

Work 应有与目标相称的完成标准。完成声明需要有可检查的结果或 Evidence；验证强度按风险和任务性质确定。

MVP 先支持明确完成标准、记录关键输出或结果引用、基本结果检查；无法确认时不伪装为已完成。复杂的独立 Verification Policy、Verifier 编排和多级审批暂缓。

## 8. 取消与恢复原则

- 取消 Work 与取消当前 Execution 是不同操作。
- 取消请求需要传达到运行中的 Bot Runtime；已发生的外部副作用不能被假定自动回滚。
- Worker 崩溃、网络中断等技术故障应记录真实状态；外部副作用结果不确定时不能直接宣称失败或重试。
- Work 可以在后续 Execution 中继续推进，前提是重新核对当前状态与权限。

具体行为见 [后台执行](./background-agent-execution.md)。

## 9. 不采用的旧模型

当前 MVP 不采用以 Conversation 作为 Work 唯一归属边界的旧规则，也不要求独立 Work Run、Task Revision、Task Attempt、Coordinator、Plan Version 或复杂 DAG Runtime。
