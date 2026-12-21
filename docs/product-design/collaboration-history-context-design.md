# 协作历史、Context 与 Memory

## 1. 原始历史与运行上下文

原始消息历史是可回溯事实来源。Context 的模型输入受上下文窗口和任务需要限制，可以通过压缩、摘要和按需检索构建，但不能覆盖或替代原始历史。

- Main Chat 保留用户与 Bot 的原始消息。
- Bot-to-Bot 消息进入接收 Bot 的 Main Context，并保留发送方身份、消息 ID 和回复关联。
- Group Context、Background Context、Routine Context 各自保留自己的消息/执行历史。
- Context 之间不自动共享完整对话历史；按权限显式传递必要信息或检索引用。
- 没有正在运行的执行时，新消息进入历史，不必单独触发模型压缩；后续执行时再构建上下文。

## 2. Context 构建与信息传递

运行时根据当前任务选择当前 Context 的近期消息、已有压缩内容、Work 的目标与重要决策，以及通过授权检索得到的历史、文件和 Memory。

压缩内容服务于后续推理，应尽量保留重要结论、来源、观点归属、未解决事项和进展。压缩不等于正式 Decision，也不自动写入 Memory。

Context 之间的信息传递遵循以下规则：

- Main Context 中的 Agent 判断用户消息是否与某个后台活动相关；Runtime 将相关消息传递给指定 Background Context。
- Background Context 不自动读取 Main Context 后续产生的全部消息，也不订阅 Main Context 的完整消息流。
- Main Context 可以按需查询 Background Context 的状态、摘要、关键决策、中间结果和详细历史；完整执行历史不默认加载进 Main Context。
- Background Context 可以向 Main Context 反馈结果、重要发现、阻塞和需要用户处理的问题，但不能直接改写 Main Context 的原始聊天历史。
- 传递消息、约束、结果或引用时，保留来源、发送者身份、Message ID、回复关联和必要授权范围。消息关联不代表两个 Context 合并。
- 长期偏好或知识是否写入 Memory，遵循独立 Memory 规则，不因跨 Context 传递而自动写入。

## 3. Memory 分层

- **Bot Memory**：Bot 可跨 Work 复用的工作经验、稳定操作偏好和已验证知识。不得自动吸收 Organization Bot 使用者的私人对话、私人文件内容或敏感任务细节。
- **Project Memory**：Project 范围内可供授权成员与 Bot 复用的项目知识。Bot 可以提出更新，Runtime 管理写入；低风险内容可按规则自动接受，重要决策需确认。
- **User Memory**：用户个人偏好与个人信息。其与 Bot Memory 的边界、用户控制方式和组织场景适用规则尚未最终确定。
- **Context 临时信息**：当前对话、Work 或 Run 的任务输入和中间状态。默认不自动提升为长期 Memory。

## 4. Memory 写入原则

- 不在每次任务结束时无差别写入长期 Memory。
- 只有可复用、稳定且符合对应 Scope 的信息才适合沉淀。
- 记忆更新应保留来源，避免推断覆盖明确事实。
- 不同 Scope 的记忆不能因 Bot 参与 Project 而混写。
- 权限撤销、来源删除、信息过期和冲突合并的具体规则仍待定义。

## 5. Organization Bot 共享协作边界

Organization Bot 只有一个共享 Main Chat。获得 Bot 使用权限的成员进入同一个 Main Context；消息默认对有权访问该 Main Chat 的成员可见，并保留发送者身份。Bot 使用授权复用 Organization 成员角色体系，并在 Bot 层增加使用授权；使用权限不自动包含 Bot 配置管理权限。

Work 默认在所属 Organization / Project 范围内可见；敏感 Work 可以单独限制可见范围。Project 通过关联或授权使用 Organization Bot，不拥有 Bot。Bot 在不同 Project 中使用对应 Project Context 和 Project 资源范围，基础 Bot 配置不自动复制或覆盖。

Main Context 与 Background Context 使用同一个 Bot 身份和权限主体，不为后台 Context 创建新的 Bot 权限主体；但 Context 的信息可见范围仍独立。资源访问按 Bot 实际授权、资源 ACL、Project 范围和组织策略检查。跨 Context 传递信息不能扩大接收 Context 原本不具备的访问范围。

## 6. 历史查询与活动回溯

用户应能查询 Bot 最近做过什么、当前 Work 进度和历史结果。查询应聚合可访问的 Message、Work、Execution、Routine Run 等记录，而不是依赖 Main Chat 是否展示了每个后台步骤。

后台通知分层呈现：
- 任务启动、需要用户处理、阻塞、完成和失败等重要事件进入 Main Chat。
- 普通进度更新后台活动状态或摘要，不必每次生成聊天消息。
- 详细执行日志保留在对应 Background Context，按需查询。

后台任务需要用户回答时，通过 Main Chat 提问；用户回复根据原问题与回复关联信息传回对应 Background Context。一个后台活动等待用户回复，不应阻塞其他 Context 的执行。

Project 关联不意味着 Project 成员自动获得个人 Main Chat、私人 Work 或私人 Memory 的访问权。Organization Bot 的共享 Main Chat 可见性已明确：有使用权限的成员共享同一 Main Context；Work 则按 Organization / Project 范围及敏感工作限制规则控制可见性。

## 7. 需要保持的边界

- Context 是信息和执行边界，不是文件存储边界。
- Project Memory 是项目知识，不是聊天摘要。
- Memory 不替代原始历史。
- Activity 查询是历史记录的检索体验，不必成为新的核心领域对象。
- 权限过滤必须发生在检索和上下文构建阶段，不能只在 UI 隐藏结果。
