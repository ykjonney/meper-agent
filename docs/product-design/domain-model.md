# 领域模型总览

> 本文定义跨领域对象及其关系。专题细节分别见 Work、后台执行、Routine、Memory 和 Space 文档。

## 1. 核心对象

| 对象 | 定义 | 不是什么 |
|---|---|---|
| User | 个人用户与个人资源主体 | Bot |
| Organization | 组织资源与治理主体 | 某个员工账号 |
| Project | 协作范围，可关联 Bot 和 Project Space | Bot Owner 的替代物 |
| Bot | 用户交互与工作的统一主体 | 独立 Agent 与多个 Chat 的集合 |
| Context | 一段有边界的交互/执行上下文 | 文件空间或新的 Bot 身份 |
| Message | Context 中的消息，保留发送者与关联信息 | Work |
| Work | 持续目标、约束、完成标准和状态 | 进程、执行器或上下文 |
| Execution | 一次 Bot Runtime 运行过程 | Work 本身 |
| Routine | User / Organization 管理的自动化职责 | 一次 Run |
| Routine Run | Routine 一次触发后的执行实例 | Work 的同义词 |
| Space | 长期持久化文件空间 | Sandbox |
| Workspace | Bot / 人访问和操作 Space 的接口能力 | 独立持久化目录 |
| Sandbox | 隔离执行环境 | 长期文件存储 |

## 2. Bot 与 Owner Scope

Bot 只有两种 Owner Scope：

- Personal Bot：owner_type=USER，owner_id=user_id。
- Organization Bot：owner_type=ORGANIZATION，owner_id=organization_id。

Bot 可参与多个 Project。Project 通过成员关系或授权使用 Bot，不拥有 Bot。Bot 的能力不因 Owner Scope 改变；数据可见性、授权和治理规则由 Owner Scope 与实际访问授权决定。Bot 的生命周期状态为 Active、Disabled、Archived；删除是独立操作。

## 3. Bot 身份与配置\n\nBot 的基础配置分为四组：\n\n- **Identity**：名称、头像、描述。\n- **Behavior**：基础指令、响应风格和行为约束。\n- **Capabilities**：模型、Tools、Skills。\n- **Memory**：Bot Memory 及相关设置。\n\nWorkspace、Sandbox 和 Routine 不属于 Bot 基础配置属性，通过各自的归属和关联关系与 Bot 配合。权限也不作为 Bot 独立配置清单；资源访问由 Owner Scope、实际授权和当前 Context 的资源范围共同决定。\n\nMVP 支持空白创建和模板创建；复制现有 Bot 可后续支持。Personal Bot 与 Organization Bot 创建后不直接转换归属。配置变更默认只影响之后启动的 Execution；已启动的 Execution 保持启动时加载的配置，但动态授权状态仍须重新检查。\n\n停用 Bot 不接受新请求和自动触发，已运行任务默认继续，待处理消息保留；归档保留历史且允许恢复。删除 Bot 不应连带删除共享 Space 或 User / Organization 级连接。\n\n## 4. Context 类型

当前需要区分：

- **Main Context**：Bot 唯一的主交互上下文，对应唯一 Main Chat。
- **Background Context**：承载长时间、多步骤后台 Work 的上下文，不作为独立 Chat 展示。
- **Routine Context**：每次 Routine Run 独立创建的执行上下文。
- **Group Context**：群聊共同讨论的上下文，与 Bot Main Context 分离。

Bot-to-Bot 直接消息进入接收方 Main Context，不创建专属 Invocation Context。Inbox / Queue 是消息待处理机制，不是第二套 Chat，也不是 Work 列表。Organization Bot 只有一个共享 Main Chat；获得使用权限的成员进入同一 Main Context，消息默认对有权访问者可见，并保留发送者身份。

## 5. Message

消息至少保留 context_id、sender_type / sender_id、message_id、reply_to_message_id（如有）、消息内容与必要元数据、授权/来源范围及接收处理状态。

消息送达不代表请求已完成。Bot 忙时消息可排队，空闲时再领取处理。消息是否创建 Work 由接收 Bot 根据内容决定。

## 6. Work 与 Execution

- Work 由创建它的 Context 拥有，且只有一个 Owner Context。
- Work 记录 requester 及 User / Organization / Project 范围，便于权限判断和历史可见性控制。Organization Bot 的 Work 默认在所属 Organization / Project 范围内可见；敏感 Work 可以单独限制可见范围。
- Execution 关联一个 Work（若该次运行服务于 Work），记录运行状态、检查点和执行历史。
- 一个 Work 可以跨多个 Execution 推进。
- Main Context 可以请求后台 Context 创建 Work，但不会因此成为 Work Owner。
- 执行者或 Subagent 的变化不改变 Work 归属。

Work 的完整规则见 [Work 与 Task](./plan-domain.md)。

## 7. 权限边界

Bot 在所属 User / Organization 已有或已获授的资源范围内工作。资源访问检查应以实际主体、资源 ACL 和组织策略为准，不另建一套与用户权限平行的 Bot 权限模型。

委派时：
- 消息或任务描述可以传递目标、约束和必要输入。
- 不把发送方的资源权限凭证或授权范围转交给接收 Bot。
- 接收 Bot 使用自身授权访问资源；无权访问时应请求合适的授权或返回受限结果。
- Work 的业务约束不等同于资源 ACL。

危险操作的额外确认、审批和授权流程尚未形成 MVP 规范，见待决问题。

## 8. Memory 与 Space

- Bot Memory：Bot 可复用的长期工作经验。
- Project Memory：Project 范围内共享知识。
- Context 信息：当前对话或任务临时信息。
- User Memory：用户个人偏好与信息，其边界和与 Bot Memory 的关系仍待进一步明确。

Space 是文件持久化边界；Context 是信息和执行边界。多个 Context 可在授权范围内访问同一 Space，不因 Context 分离自动复制文件。

## 9. 核心关系

```text
User / Organization
       │ owns
       ▼
      Bot ───────── participates in ───── Project
       │
       ├── Main Context (one per Bot)
       ├── Background Context(s)
       ├── Routine Run → Routine Context
       └── internal Subagent / tool execution

Context ── owns ── Work ── progressed by ── Execution(s)
   │                                      │
   └── contains Message(s)                └── uses authorized Workspace / Sandbox
                                                  │
                                                  ▼
                                                Space
```

## 10. 不纳入当前核心模型的对象

不把以下对象作为 MVP 必须的独立领域实体：Primary / Specialist Agent、Agent Conversation、Invocation Context、Delegation Binding、Task Revision、Task Attempt、Plan Coordinator、Artifact 工作台。内部实现可以有运行实例或技术记录，但不能因此扩展为用户必须理解的产品概念。
