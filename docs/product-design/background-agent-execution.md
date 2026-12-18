# 后台 Agent Execution

## 1. 目标

用户只看到一个 Bot 和一个 Main Chat。复杂或耗时工作可以在后台持续执行，但执行身份仍是同一个 Bot Runtime。

后台执行不是新建用户可见 Agent / Bot，不创建第二个 Main Chat，也不是把 Work 当作独立进程交给调度器执行。普通后台 Shell Process 也不等同于 Agent Execution。

## 2. 两种执行场景

### Interactive Execution

在 Bot 的 Main Context 中处理普通消息、简单任务、澄清、查询 Work 状态和呈现结果。默认保持主上下文交互顺序，避免同一上下文内多个模型执行互相覆盖。

### Background Agent Execution

复杂或耗时任务在独立 Background Context 中执行。Bot Runtime 持续理解目标、规划步骤、调用工具、观察结果、处理异常并在必要时调整方案。长任务默认后台执行。

同一个 Bot Runtime 身份贯穿交互与后台执行；内部可委派 Subagent，但不改变 Bot 的用户可见身份。

## 3. Context 与 Work 创建

- Main Context 接收用户请求并判断是否需要后台执行。
- 后台 Context 承载后台推理与执行状态。
- 后台 Context 创建并拥有对应 Work。
- Work 归属于创建它的 Context，不归属于 Main Context，也不归属于某个 Worker。
- Work 可跨多次 Background Agent Execution 持续推进。
- Background Context 在任务结束后保留必要状态与历史；Execution 结束释放运行资源，不代表 Context 或 Work 自动删除。

## 4. 主聊天中的可见信息

Main Chat 不复制后台完整推理、工具日志或所有中间消息。只呈现对用户有价值的信息：启动通知及目标摘要、关键进展、需要用户澄清或处理的阻塞事项、需要用户授权的事项（详细授权规范暂缓）、最终结果与交付物引用。

用户可继续与 Bot 交流。Bot 可以查询后台 Context、Work 和 Execution 的状态，回答“最近做了什么”“进度如何”等问题。

## 5. 消息与并发

- 同一 Main Context 的交互消息默认串行处理。
- 用户新消息可以触发当前交互让出或中断；精确策略待定。
- 后台 Context 与 Main Context 分离，可在 Runtime 资源与配额限制下并行。
- Bot-to-Bot 直接消息进入接收方 Main Context；Bot 忙时可排队，空闲时领取。
- Routine Run 使用独立 Routine Context，不进入 Main Context 的执行队列。

## 6. Shell Process 与 Agent Execution

后台 Shell Process 适用于启动后无需 Agent 持续观察和调整的命令。Background Agent Execution 适用于需要模型持续判断、处理异常、调整方案或跨工具推进的任务。

两者可以由同一 Sandbox / Worker 基础设施承载，但产品语义、生命周期和状态必须区分。

## 7. 取消、故障与恢复

- 取消 Execution：停止当前运行；不能假设外部副作用回滚。
- 取消 Work：停止其后续推进，并处理当前 Execution；Work 进入 Cancelled。
- Execution 失败不必然使 Work Failed；Work 可在状态核对后继续。
- 工具返回业务失败结果属于执行结果，不等同于工具调用异常。
- 网络、认证、服务端故障、Worker 崩溃等属于技术异常；如果副作用结果未知，应记录为 Unknown 并先核对外部状态。
- 取消信号需要传播到 Runtime、工具调用和可控子进程；不可中断的外部调用需要在返回后核对结果。

## 8. 状态与记录

至少区分 Work 的持续业务状态、Execution 的单次运行状态、Context 的可恢复状态和 Shell Process 的进程状态。

用户需要能查到 Bot 最近做过什么，即使后台执行细节没有出现在 Main Chat。活动查询以可追溯的 Message、Work、Execution、Routine Run 记录为依据，不强制另建复杂 Activity 聚合领域对象。

## 9. 未决事项

并发上限、排队优先级、Main Context 新消息打断策略、Background Context 关闭与归档、Execution 超时与自动恢复等统一列于 [未解决问题](./open-questions.md)。
