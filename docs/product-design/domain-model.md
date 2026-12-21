# 领域模型总览

> 本文定义跨领域对象及其关系。专题细节分别见 Work、后台执行、Routine、Memory 和 Space 文档。

## 1. 核心对象

| 对象 | 定义 | 不是什么 |
|---|---|---|
| User | 个人用户与个人资源主体 | Bot |
| Organization | 组织资源与治理主体 | 某个员工账号 |
| Project | 协作范围，可关联 Bot 和 Project Space | Bot Owner 的替代物 |
| Bot | 用户交互与工作的统一主体 | 独立 Agent 与多个 Chat 的集合 |
| Context | 一段有边界的交互/执行信息与历史范围 | 文件空间或新的 Bot 身份 |
| Message | Context 中的消息，保留发送者与关联信息 | Work |
| Work | Agent 按需创建的持续目标、约束、完成标准和状态 | 进程、执行器或上下文 |
| Execution | 一次 Bot Runtime 执行过程 | Work 本身 |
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

## 3. Bot 身份与配置

Bot 的基础配置分为四组：

- **Identity**：名称、头像、描述。
- **Behavior**：基础指令、响应风格和行为约束。
- **Capabilities**：模型、Tools、Skills。
- **Memory**：Bot Memory 及相关设置。

Workspace、Sandbox 和 Routine 不属于 Bot 基础配置属性，通过各自的归属和关联关系与 Bot 配合。权限也不作为 Bot 独立配置清单；资源访问由 Owner Scope、实际授权和当前 Context 的资源范围共同决定。

MVP 支持空白创建和模板创建；复制现有 Bot 可后续支持。Personal Bot 与 Organization Bot 创建后不直接转换归属。配置变更默认只影响之后启动的 Execution；已启动的 Execution 保持启动时加载的配置，但动态授权状态仍须重新检查。

停用 Bot 不接受新请求和自动触发，已运行任务默认继续，待处理消息保留；归档保留历史且允许恢复。删除 Bot 不应连带删除共享 Space 或 User / Organization 级连接。

## 4. Context 类型与职责

当前需要区分：

- **Main Context**：每个 Bot 唯一的主交互上下文，对应唯一 Main Chat，是用户与 Bot 的统一聊天入口。
- **Background Context**：Runtime 为后台执行活动建立的独立上下文，保存该活动所需的信息、消息、执行历史和中间结果；不是独立 Chat，也不要求关联 Work。
- **Routine Context**：每次 Routine Run 独立创建的执行上下文。
- **Group Context**：群聊共同讨论的上下文，与 Bot Main Context 分离。

Background Context 按执行活动的上下文连续性组织，而不是按 Work 划分。一个 Background Context 可以关联零个、一个或多个 Work，并可经历多次 Execution。相关目标可以共享 Context；独立目标、不同访问范围、隐私边界或生命周期要求应隔离到不同 Context。

Context 的创建、持久化和隔离由 Runtime 管理。Agent 根据当前请求和执行活动的连续性判断是否延续已有 Background Context；Runtime 根据该判断和系统约束创建或复用 Context。Work 是否存在、存在几个，不决定 Context 是否创建或复用。

Bot-to-Bot 直接消息进入接收方 Main Context，不创建专属 Invocation Context。Inbox / Queue 是消息待处理机制，不是第二套 Chat，也不是 Work 列表。Organization Bot 只有一个共享 Main Chat；获得使用权限的成员进入同一 Main Context，消息默认对有权访问者可见，并保留发送者身份。

## 5. Message

消息至少保留 context_id、sender_type / sender_id、message_id、reply_to_message_id（如有）、消息内容与必要元数据、授权/来源范围及接收处理状态。

用户消息首先进入 Bot 的 Main Context。Main Context 中的 Agent 理解消息意图，并判断它是独立请求、对现有后台活动的补充、状态查询、控制指令，还是对后台问题的回复。Agent 判断关联关系；Runtime 负责将相关消息传递给指定 Background Context。无法可靠判断关联对象时，应向用户澄清。

Context 之间不自动广播消息或共享完整历史。跨 Context 传递应保留来源、消息关联和必要授权信息。Main Context 可以按需查询 Background Context 的状态、摘要、关键决策和执行历史；不默认将完整日志加载到 Main Context。Background Context 可以向 Main Context 反馈结果、重要事件和需要用户处理的问题。

## 6. Work 与 Execution

- Work 是可选的持续工作管理对象。是否创建由 Agent 根据实际执行需要自主决定；请求处理流程、后台执行和 Context 创建都不强制要求先创建 Work。
- 简单请求、一次性执行或完整执行周期都可能没有 Work。Agent 也可以在执行过程中判断需要持续管理目标时再创建 Work。
- Work 由创建它的 Context 拥有，且只有一个 Owner Context；归属不随执行者、Subagent 或委派关系变化。
- Work 记录 requester 及 User / Organization / Project 范围，便于权限判断和历史可见性控制。Organization Bot 的 Work 默认在所属 Organization / Project 范围内可见；敏感 Work 可以单独限制可见范围。
- Execution 可以不关联 Work；若该次运行服务于某个 Work，则建立关联。一个 Work 可以跨多个 Execution 推进。
- Main Context 可以发起后台执行请求，但不因此自动创建 Work，也不因此成为后台 Work 的 Owner。
- 执行者或 Subagent 的变化不改变 Work 归属。

Work 的完整规则见 [Work 与 Task](./plan-domain.md)。

## 7. 权限边界

Bot 在所属 User / Organization 已有或已获授的资源范围内工作。Main Context 与 Background Context 使用同一个 Bot 身份和权限主体，不为后台 Context 创建新的 Bot 权限主体；但各 Context 的信息可见范围仍相互独立。Bot 对资源的实际访问仍受资源 ACL、Owner Scope、Project 范围和组织策略约束，不能因为 Context 复用而扩大信息可见范围。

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

Space 是文件持久化边界；Context 是信息和执行边界。多个 Context 可在授权范围内访问同一 Space，不因 Context 分离自动复制文件。Context 之间不自动共享完整对话历史；必要信息通过显式传递或授权检索获取。Memory 更新遵循独立的 Memory 治理规则，不因 Context 间传递消息而自动写入长期 Memory。

## 9. 核心关系

```text
User / Organization
       │ owns
       ▼
      Bot ───────── participates in ───── Project
       │
       ├── Main Context (one per Bot)
       ├── Background Context(s) ── contains multiple Execution(s)
       ├── Routine Run → Routine Context
       └── internal Subagent / tool execution

Context ── optionally owns ── Work
   │                           │
   ├── contains Message(s)     └── progressed by Execution(s)
   │
   └── has isolated information/history boundary

Execution ── uses authorized Workspace / Sandbox ── Space
```

## 10. 不纳入当前核心模型的对象

不把以下对象作为 MVP 必须的独立领域实体：Primary / Specialist Agent、Agent Conversation、Invocation Context、Delegation Binding、Task Revision、Task Attempt、Plan Coordinator、Artifact 工作台。内部实现可以有运行实例或技术记录，但不能因此扩展为用户必须理解的产品概念。
