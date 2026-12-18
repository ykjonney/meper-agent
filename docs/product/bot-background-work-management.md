# Bot 后台任务发现、管理与历史恢复

> 状态：产品设计决策记录  
> 主题：Single Chat Interface, Separated Execution, Unified Bot Identity  
> 更新：2026-12-18
>
> 本文聚焦后台 Work 的发现、管理和历史恢复。Bot 主体、资源归属、权限继承和 Memory 的基础原则见 [Bot 主体、资源与记忆模型](./bot-foundation-model.md)。

## 1. 设计目标

Bot 对用户只有一个 Main Chat。复杂、耗时的工作由同一个 Bot Runtime 在后台执行，但后台执行不应把 Bot 拆成多个可见聊天，也不应要求用户理解或管理 Context。

本设计解决四件事：

1. 用户如何发现正在进行或需要自己处理的后台任务。
2. 用户如何查看任务目标、进展、结果和必要的执行记录。
3. 用户如何从 Main Chat 或历史入口查找并继续过去的工作。
4. 后台 Context、Work 和 Execution 在完成后如何保留与复用。

核心原则：

> 用户管理的是 Bot 完成的工作，而不是 Bot 创建了多少个 Context。

## 2. 核心概念与边界

### 2.1 Main Chat

- 每个 Bot 只有一个用户可见的 Main Chat / Main Context。
- Main Chat 是日常交互入口，负责接收请求、简单回答、委派后台任务、呈现重要进展和接收结果。
- Main Chat 不是长任务的执行容器。
- 用户可以在 Main Chat 继续普通交流，不需要等待后台任务结束。

### 2.2 Background Context

- 复杂、耗时的任务由同一个 Bot Runtime 在独立 Background Context 中执行。
- Background Context 不是新的 Bot，也不是用户可见的第二个聊天窗口。
- 后台推理、工具调用、Subagent 过程和完整执行日志默认不进入 Main Chat。
- Background Context 在任务结束后保留，供历史查询、审计和后续继续使用。
- 执行结束释放运行资源，不代表 Context 被销毁；保留历史不意味着持续运行或占用推理资源。

### 2.3 Work

- Work 表达持续目标、约束、完成标准、状态和重要结果，不是执行主体或运行环境。
- Work 归属于创建它的 Context，且只属于一个 Owner Context。
- Main Context 是任务请求方和结果接收方，不因此成为后台 Work 的 Owner。
- 每项 Work 还应记录 requester（具体委托人）及其所属 User / Organization / Project 范围。Requester 用于归属、检索和访问控制，不改变 Work 的 Owner Context。
- Bot 是执行主体；不能因为某个成员能够使用同一个 Organization Bot，就默认该成员可以查看其他成员委托的全部 Work。
- Personal Bot 的工作记录仅对 Bot Owner 可见；Organization Bot 的工作记录按组织、Project 及具体访问权限控制。组织共享 Main Chat 不等于所有后台工作历史无条件共享。
- 一个 Work 可以跨多个 Execution 持续推进。
- 一次 Execution 成功不自动意味着 Work 完成，是否完成由 Work 的完成标准决定。

### 2.4 Execution

- Execution 是一次具体运行，记录运行过程、检查点和执行历史。
- 同一个 Work 可以有多次 Execution。
- Execution 结束后释放运行资源；必要的执行记录保留在对应 Background Context 中。

## 3. Bot Home：后台任务的发现入口

不新增 Context 管理器，也不提供多个 Chat/Context 列表。用户通过 Bot Home 中的工作视图发现后台任务。

建议入口：

### 3.1 In Progress

展示当前仍在推进的后台 Work。

- 按最近活动或进展排序。
- 展示任务名称、简短目标、状态和最近进展。
- 不暴露 Context ID、内部执行者或底层运行结构。

### 3.2 Needs You

汇总需要用户介入的任务，例如：

- 等待审批或授权。
- 等待用户补充信息或澄清。
- 需要用户做出影响后续执行的决策。

该入口是任务的一个筛选视图，不是独立 Inbox 或第二套待办系统。

### 3.3 Recent Activity

展示最近发生且对用户有价值的工作事件，例如：

- 后台任务启动或完成。
- 重要阶段性结果。
- 任务失败、阻塞或需要关注的异常。
- 用户审批或决策后的状态变化。

不要求把每次模型调用、工具调用或内部状态变化都展示给用户。

### 3.4 Work History

提供跨时间、状态和来源的历史工作检索入口。

- 可以按关键词、时间、状态和来源筛选。
- 可以从 Main Chat 用自然语言查询历史工作。
- 每条记录可追溯到对应的 Work、Routine Run、Group 工作或其他来源。
- 历史入口统一用户查找体验，不要求底层数据模型统一。

以上入口是同一批工作数据的不同视图，不代表需要新增四套领域对象。底层继续由 Chat、Work、Routine Run、Group 等各自的数据模型和生命周期承载。

## 4. 后台任务详情

点击后台任务进入任务详情页或详情面板，而不是进入另一个 Chat。

建议展示：

1. **目标与约束**：任务要完成什么、关键约束和验收标准。
2. **当前状态**：进行中、等待用户、已完成、失败、已取消等用户可理解的状态。
3. **进展摘要**：已完成的关键阶段、当前阶段和下一步。
4. **产出与结果**：报告、文件、链接、结论及其他交付物。
5. **需要用户处理的事项**：审批、澄清或决策入口。
6. **必要的执行记录**：供用户追溯关键执行过程，但默认不展示全部内部日志。

默认不展示：

- 完整模型推理内容。
- 所有工具调用原始参数和输出。
- Subagent 内部讨论。
- 与用户目标无关的内部运行事件。

用户希望补充要求、改变目标或继续交流时，仍然回到 Bot 的 Main Chat。任务详情不是第二个聊天窗口。

Main Chat 可以呈现任务启动通知、重要进展摘要、需要用户处理的事项和最终结果；后台执行细节不自动灌入 Main Chat。

## 5. 历史任务的查找与继续

### 5.1 从 Main Chat 查找

用户可以自然语言提出：

- “最近做了什么？”
- “之前那份竞品报告进展如何？”
- “继续上周的代码重构任务。”

Bot 应通过有权限访问的 Work History 和关联 Background Context 检索目标工作，再返回摘要或继续操作。

### 5.2 继续已有 Work

当用户意图是继续、补充或更新原有目标时：

1. 检索并确认对应的历史 Work。
2. 读取其目标、约束、完成标准、重要决策、历史结果和相关文件。
3. 在原 Owner Context 中恢复该 Work。
4. 创建新的 Execution 继续推进。
5. 更新 Work 的状态和结果。
6. 将必要的进展和最终结果返回 Main Chat。

Work 完成后仍然可以被重新打开并继续。新的 Execution 不会覆盖或抹去此前 Execution 的历史。

### 5.3 创建独立的新 Work

当用户提出的是一个相关但独立的新目标时，默认创建新的 Background Context 和新的 Work。

新 Work 可以引用旧 Work 的结果、文件或结论，不需要复用旧 Context 的全部历史。

判断原则：

| 用户意图 | 建议处理 |
|---|---|
| 补充、更新、修订原有成果 | 恢复原 Work 和原 Background Context |
| 延续原目标，完成尚未完成的部分 | 恢复原 Work 和原 Background Context |
| 基于旧成果开展独立的新目标 | 新建 Background Context 和 Work，按需引用旧结果 |

不要仅仅因为两个任务主题相关，就把它们放入同一个 Background Context。Context 应保持相对聚焦，避免无关历史持续累积。

## 6. 归档、取消与删除

需要区分任务控制和数据生命周期操作：

- **取消**：停止尚未完成的工作。取消不等于删除历史。
- **归档**：从活跃任务视图中移走，但仍可在历史中搜索和查看。
- **删除**：删除用户可见的任务记录及其关联数据；底层执行数据、审计数据和文件的实际清理范围需要遵循平台的数据保留策略。

默认行为：

- Work 完成后自动进入历史记录，不要求用户手动归档。
- 归档是用户主动整理列表的操作。
- 删除不能只是删除 Work 文档而留下无法解释的孤立 Context 或关联数据。
- 删除的级联范围、审计保留和文件清理策略属于后续数据生命周期设计，不在本产品交互决策中提前固化。

## 7. 多人使用与工作历史隔离

Bot 身份可以由组织内多人共同使用，但工作历史必须保留具体委托人和访问边界。

- Personal Bot 在 MVP 中仅由 Owner 使用，因此其 Main Chat、Work History 和 Bot Memory 都处于个人范围。
- Organization Bot 可以由获授权的组织成员共同使用。其 Main Chat 是组织共享交互空间；用户应理解在该空间发送的消息可能对其他有权限的组织成员可见。
- 每项 Work、Routine Run 和 Background Execution 都应保留具体 requester，以及所属 Organization / Project（如适用）。
- Organization Bot 的成员不能仅凭“可以使用 Bot”这一事实，自动读取其他成员的私人委托记录或无权访问的 Project 工作。
- 任务列表、历史检索和详情页必须按访问权限过滤，不能只按 Bot ID 查询后直接返回全部结果。
- Bot Memory 只沉淀跨任务可复用的工作经验、方法和知识，不自动吸收委托人的私人对话、个人文件内容或敏感任务细节。
- Project Memory 仍属于 Project；只有有权访问该 Project 的成员和 Bot 才能使用。
- 如果未来支持 Personal Bot 分享，需要先设计共享 Main Context 的可见性、委托人隔离和历史访问规则，不能直接开放现有个人主聊天。

这套规则的目标是：**共享 Bot 身份和工作能力，不等于共享每个使用者的全部工作记录与私人信息。**

## 8. 已确认的产品决策

- 每个 Bot 只有一个用户可见 Main Chat。
- Main Chat 是交互入口，不是长任务的执行场所。
- 后台任务在独立 Background Context 中执行，执行身份仍是同一个 Bot Runtime。
- Background Context 在 Execution 结束后保留。
- 用户不管理或浏览 Context 列表；通过任务和历史入口发现后台工作。
- 任务详情不是第二个 Chat。
- 用户可以从 Main Chat 自然语言检索历史工作。
- 继续原目标时，优先恢复原 Work 和原 Background Context，并创建新的 Execution。
- 相关但独立的新目标，默认创建新的 Background Context 和 Work；按需引用旧结果。
- 完成的 Work 可以重新打开并继续。
- 归档、取消和删除具有不同语义。

## 9. 后续需要细化的内容

以下不应视为已经确定的实现方案：

- Background Context 的创建、关闭和资源回收时机。
- 一个 Background Context 是否允许承载多个 Work，以及何时值得这样做。
- Work 与 Background Context 的关联数据结构和检索策略。
- 任务详情中执行记录的可见粒度与权限控制。
- 删除时 Context、Execution Events、文件和审计记录的具体保留策略。
- Work 重新打开后的状态转换、完成历史和版本呈现方式。
- In Progress、Needs You、Recent Activity 和 Work History 的具体 UI 排序、筛选和分页规则。

## 10. 设计检查清单

后续产品和技术设计应满足：

- 不因后台任务引入第二个 Bot 身份或第二个用户可见 Chat。
- 不因 Organization Bot 共享使用而默认共享所有 Work History 或委托人的私人数据。
- 所有 Work History 查询都必须考虑 requester、Organization / Project 范围和访问权限。
- 不把 Background Context 暴露为会话列表。
- 不把 Work 当作执行进程或独立执行程序。
- 不把一次 Execution 的成功等同于 Work 完成。
- 不把相关性误认为必须共享同一个 Context。
- 不把历史保留误认为后台持续运行。
- 不把所有执行日志默认塞入 Main Chat。
- 用户始终可以从 Main Chat 继续与 Bot 交流，并通过统一历史入口找回过去的工作。
