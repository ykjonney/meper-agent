# 后台 Agent Execution

## 1. 目标

用户只看到一个 Bot 和一个 Main Chat。Bot 可以在 Main Context 中交互处理请求，也可以在独立 Background Context 中持续执行。执行身份始终是同一个 Bot Runtime。

后台执行不是新建用户可见 Agent / Bot，不创建第二个 Main Chat，也不是把 Work 当成独立进程交给调度器执行。普通后台 Shell Process 也不等同于 Agent Execution。

## 2. 执行、Context 与 Work 是三个独立维度

- **Execution**：一次具体的 Bot Runtime 执行过程，是实际推理、工具调用和执行推进的基本单位。
- **Context**：组织消息、执行信息和历史的边界。Main Context 用于用户交互；Background Context 用于独立后台执行活动。
- **Work**：可选的持续工作管理对象，记录目标、约束、完成标准和持续状态。

三者没有固定的一一对应关系：

- Execution 可以不关联 Work；一次请求或整个执行周期都可能没有 Work。
- Agent 根据实际执行需要自主决定是否创建 Work，不由 Main Context 或 Runtime 强制创建。
- 一个 Background Context 可以关联零个、一个或多个 Work。
- 一个 Context 可以经历多次 Execution；一个 Work 也可以跨多次 Execution 推进。
- Background Context 不因没有 Work 而失去存在意义，Work 也不决定是否需要后台执行或创建 Background Context。

Work 由创建它的 Context 拥有。Agent 在某个 Context 中创建 Work 时，该 Context 即为 Owner Context；Work 不因后续执行者或委派关系变化而转移归属。

## 3. 执行方式与 Context 创建

Bot 收到消息后，由 Agent 理解请求并在 Runtime 约束下决定如何处理：直接回答、在 Main Context 中执行、委派 Subagent，或采用后台执行方式。是否后台执行与是否创建 Work 是两个独立判断。

Runtime 根据执行方式和隔离需要决定是否创建 Background Context。Background Context 的创建不以 Work 存在为前提。Agent 根据执行活动的上下文连续性判断是否延续已有 Background Context；Runtime 负责创建、复用、持久化和隔离，并执行必要的系统约束。

Context 复用原则：
- 同一段连续工作优先复用原 Context。
- 同一目标的补充要求、相关子目标、暂停后恢复和多次 Execution，通常复用原 Context。
- 独立目标应创建新 Context。
- 即使目标相关，若访问范围、隐私边界或生命周期要求不同，也应创建独立 Context。
- 已结束的 Context 可以被重新引用。若是原活动的继续，可复用原 Context 并创建新的 Execution；若是基于旧结果开展独立新工作，则创建新 Context 并引用旧结果。

## 4. Main Context 与 Background Context 的消息协作

用户消息首先进入 Bot 的 Main Context。Main Context 中的 Agent 判断消息意图及其与现有后台活动的关联关系：

- 独立新请求：在 Main Context 处理，或根据需要启动新的执行活动。
- 对后台活动的补充要求：关联到对应 Background Context。
- 状态或历史查询：按需查询对应 Context、Execution 和 Work。
- 修改或停止请求：识别目标活动后，将控制意图传递给对应 Runtime。
- 对后台提问的回复：依据原问题与回复关联信息传递给提出问题的 Background Context。
- 无法确定关联对象：向用户澄清，不猜测、不广播。

用户不需要切换 Chat 或手动管理 Context。消息关联不等于合并 Context；跨 Context 传递时保留原始消息、发送者身份、Message ID、回复关系、来源和必要授权范围。

Main Context 不自动向所有 Background Context 广播新消息。Background Context 也不自动读取 Main Context 后续产生的全部消息。

## 5. 上下文信息与访问边界

- Context 之间不自动共享完整对话历史。
- Background Context 可以接收 Agent 判断为相关的用户消息、任务约束、决策和必要上下文；不复制 Main Context 的完整历史作为默认机制。
- Main Context 可以按需查询 Background Context 的状态、摘要、关键决策、中间结果和详细历史；不默认将完整执行日志加载进 Main Context。
- Background Context 可以向 Main Context 反馈结果、重要发现、阻塞和需要用户处理的问题，但不能直接改写 Main Context 的原始聊天历史。
- 长期偏好和知识是否写入 User / Bot / Project Memory，遵循独立 Memory 规则，不因跨 Context 消息传递而自动写入。

Main Context 与 Background Context 使用同一个 Bot 身份和权限主体。Context 不创建新的 Bot 权限主体，但各 Context 的信息可见范围独立；资源访问仍按 Bot 的实际授权、资源 ACL、Project 范围和组织策略检查。相关消息或结果的传递不能扩大接收 Context 原本不具备的资源访问范围。

## 6. 并发与消息顺序

- 同一个 Bot 可以同时存在多个 Execution，并在不同 Context 中并行运行。
- 不同 Background Context 可在 Runtime 资源、配额和并发策略限制下并行；后台执行不应阻塞 Main Context 的正常交互。
- 同一 Context 内需要保持消息处理和状态变更的一致性与可控顺序，不允许多个 Execution 无协调地并发修改同一 Context。
- 同一 Context 内需要 Agent 理解和处理的消息按序进入处理队列；状态通知可更新状态或摘要，不要求每个事件都触发 Agent Execution。
- Main Context 正在进行同步交互执行时，普通新消息默认排队，待当前执行结束后处理；明确的停止或干预指令可以触发相应控制，不把普通新消息自动视为打断。
- Bot-to-Bot 消息进入接收方 Main Context，按其消息处理队列规则处理。

## 7. 后台通知与 Main Chat 呈现

后台执行信息分层呈现，避免 Main Chat 变成执行日志流：

1. **重要事件**：任务启动、需要用户处理、阻塞、完成和失败等，进入 Main Chat。
2. **普通进度**：更新后台活动状态或进度摘要，不必每次生成聊天消息。
3. **详细执行历史**：保留在对应 Background Context，用户或 Agent 按需查询。

后台需要用户回答时，通过 Main Chat 提问。用户回复后，Main Context 根据问题与回复的关联信息将答复传回原 Background Context。一个后台活动等待用户回复，不应阻塞其他 Context 的执行。

## 8. Background Context 生命周期

Execution 结束只表示一次运行结束，不代表 Background Context 或 Work 自动销毁。

- 执行活动进行中：Context 保留，可经历多次 Execution。
- 等待用户输入或外部条件：Context 保留，之后可恢复。
- 暂时没有后续执行：Context 保留，不要求立即清理。
- 活动结束：Context 标记为 Ended，历史保留。
- 用户之后要求延续原活动：可复用原 Context 并启动新的 Execution。
- 用户基于旧结果开展独立新工作：创建新 Context，并显式引用旧结果。
- 归档、保留期限和最终清理策略尚未确定，见 [未解决问题](./open-questions.md)。

## 9. Shell Process 与 Agent Execution

后台 Shell Process 适用于启动后无需 Agent 持续观察和调整的命令。Background Agent Execution 适用于需要模型持续判断、处理异常、调整方案或跨工具推进的任务。

两者可以由同一 Sandbox / Worker 基础设施承载，但产品语义、生命周期和状态必须区分。

## 10. 取消、故障与恢复

- 取消 Execution：停止当前运行；不能假设外部副作用回滚。
- 取消 Work：停止其后续推进，并处理当前 Execution；Work 进入 Cancelled。
- Agent 根据用户补充要求可以调整 Work 的目标或约束，并通知相关后台执行活动重新评估；变更需要保留记录。已完成操作不会因目标变更自动回滚。
- Execution 失败不必然使 Work Failed；Work 可在状态核对后继续。
- 工具返回业务失败结果属于执行结果，不等同于工具调用异常。
- 网络、认证、服务端故障、Worker 崩溃等属于技术异常；如果副作用结果未知，应记录为 Unknown 并先核对外部状态。
- 取消信号需要传播到 Runtime、工具调用和可控子进程；不可中断的外部调用需要在返回后核对结果。

## 11. 状态与记录

至少区分 Work 的持续业务状态、Execution 的单次运行状态、Context 的可恢复状态和 Shell Process 的进程状态。

用户需要能查到 Bot 最近做过什么，即使后台执行细节没有出现在 Main Chat。活动查询以可追溯的 Message、Work、Execution、Routine Run 记录为依据，不强制另建复杂 Activity 聚合领域对象。

## 12. 未决事项

并发上限、排队优先级、Bot-to-Bot 消息去重与重试、Background Context 保留期限与清理、Execution 超时与自动恢复等统一列于 [未解决问题](./open-questions.md)。
