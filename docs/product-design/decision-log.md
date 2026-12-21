# 决策记录

> 只将用户明确确认的内容标为 Confirmed。未决事项见 [open-questions.md](./open-questions.md)。

## 当前有效决策

### D-01：企业为核心客户，同时支持个人使用
**状态：Confirmed**

产品需支持个人体验，也需具备 Organization、Project、权限边界和协作治理能力。

### D-02：Bot 是唯一用户级工作主体
**状态：Confirmed**

用户通过 Bot 工作。Agent / Subagent 是 Bot Runtime 内部的执行能力，不作为独立的用户级身份、主入口或独立 Chat。

### D-03：每个 Bot 只有一个 Main Chat / Main Context
**状态：Confirmed**

用户消息和其他 Bot 发来的直接消息进入接收 Bot 的 Main Context。保留发送者身份、消息 ID、回复关联和授权范围。Bot-to-Bot 消息不创建独立 Agent Context 或 Invocation Context。

### D-04：交互与后台执行分离，但 Bot 身份统一
**状态：Confirmed**

简单请求通常在 Main Context 中交互处理；复杂或耗时任务可以由同一个 Bot Runtime 在独立 Background Context 中执行。后台执行不是新 Bot，也不是第二个用户可见 Chat。是否后台执行、是否创建 Background Context 与是否创建 Work 是不同判断，不存在固定的创建链路。

### D-05：Context 是执行与信息隔离边界
**状态：Confirmed**

Main、Background、Routine、Group 等 Context 的对话历史和执行状态相互隔离；它们可以在授权范围内访问相同的 Space、Memory 或其他资源。Context 不是文件资源隔离边界。Context 之间通过显式消息传递或授权检索协作，不自动共享完整历史。

### D-06：Work 归属于创建它的 Context
**状态：Confirmed**

Work 是 Agent 按需创建的可选持续工作对象，唯一归属于实际创建它的 Context。Main Context 发起后台执行不意味着必然创建 Work，也不意味着 Main Context 自动成为后台 Work 的 Owner。Work 不因执行者、Subagent 或委派关系变化而转移归属。

### D-07：Work 是持续目标，Execution 是一次运行
**状态：Confirmed**

Work 描述目标、约束、完成标准和持续状态。Execution 记录一次运行过程。Execution 可以不关联 Work；一个 Work 可以跨多次 Execution 推进。Execution 成功不自动意味着 Work 完成。

### D-08：Work 是否创建由 Agent 自主决定
**状态：Confirmed**

Work 不是请求处理或后台执行的必经对象。Agent 根据实际执行需要决定是否创建，可在执行开始时或执行过程中创建。一次性、耗时或多步骤执行也可能不创建 Work；没有 Work 不影响 Execution 正常运行、记录和完成。

### D-09：Bot 与 User / Organization 的基础资源授权一致
**状态：Confirmed**

Bot 作为干活主体，在所属 User / Organization 已有或已获授的资源范围内工作。不额外建立一套与用户权限平行的 Bot Resource Permission。Bot-to-Bot 委派不传递发送方权限，接收 Bot 使用自己的授权范围。危险操作的额外授权细节暂缓。

### D-10：Personal Bot 与 Organization Bot
**状态：Confirmed**

Personal Bot 的 Owner 是 User；Organization Bot 的 Owner 是 Organization。两者能力相同。Bot 可参与多个 Project，Project 不拥有 Bot。Organization Bot 不依赖单个员工账号。

### D-11：Routine 属于 User / Organization
**状态：Confirmed**

Routine 由 User 或 Organization 管理，Bot 是执行者。Routine Run 有独立 Context。暂停 Routine 会取消尚未开始的 Run，正在执行的 Run 继续；配置修改只影响后续触发，不引入配置 Revision 作为前置概念。

### D-12：Routine 与 Event 分层
**状态：Confirmed**

Event System 负责接入、保存、规范化和路由事件；Trigger 表达触发条件；Routine 表达持续职责；Run 表达一次触发后的执行实例。收到事件不等于必然创建 Work。

### D-13：Personal Space / Project Space 是长期文件空间
**状态：Confirmed**

Space 是用户可见的持久化空间。Workspace 是访问和操作 Space 的能力/接口；Storage 提供持久化；Sandbox 提供隔离执行环境。

### D-14：MVP Space 采用 Space 级单写多读
**状态：Confirmed**

MVP 直接共享 Space，不默认创建独立文件副本。写入协调需跨 Worker 生效；普通文件采用乐观并发检查；代码优先使用 Git 的分支、提交和冲突处理能力。

### D-15：Project Memory 的治理方式
**状态：Confirmed（原则）**

Bot 可提出 Project Memory 更新，Runtime 负责管理写入；低风险内容可按规则自动接受，重要决策需要确认。Project Memory 不应由上下文压缩自动生成。

### D-16：原始历史与运行上下文分离
**状态：Confirmed**

原始消息和协作历史是可回溯事实来源，不被上下文压缩覆盖。Context 使用有限运行上下文；压缩只服务于后续执行，不替代原始历史。

### D-17：Routine 多 Trigger 默认 OR
**状态：Confirmed**

一个 Routine 可以配置多个 Trigger，默认任一 Trigger 命中即可触发 Routine。

### D-18：MVP 保持领域模型精简
**状态：Confirmed**

不强制引入独立 Task Revision、Attempt、Coordinator、复杂 DAG 或多层 Plan Runtime。只有出现明确业务需求时再扩展。

### D-19：Bot 生命周期与基础配置模型
**状态：Confirmed**

Bot 是长期存在的工作主体，拥有独立身份、行为定义、执行能力和长期记忆。Bot 生命周期采用 Active、Disabled、Archived 三种业务状态；删除是独立操作，不作为日常生命周期状态。

- 创建方式：MVP 支持空白创建和模板创建；复制现有 Bot 可后续支持。
- 配置分组：Identity（名称、头像、描述）、Behavior（基础指令、响应风格和行为约束）、Capabilities（模型、Tools、Skills）、Memory（Bot Memory 及相关设置）。
- Workspace、Sandbox、Routine 不作为 Bot 基础配置属性，通过各自的归属和关联关系与 Bot 配合。
- 配置变更默认只影响之后启动的执行；已启动的执行继续使用启动时加载的配置。动态授权和连接状态仍须按执行时策略重新检查。
- Personal Bot 与 Organization Bot 的归属在创建时确定，不直接转换 Owner Scope；需要另一归属时通过创建新 Bot 并复用配置实现。
- 停用后不接受新的用户请求和自动触发；已运行任务默认继续，待处理消息保留，恢复后再处理。
- 归档用于退出日常使用并保留历史；允许恢复。
- 删除 Bot 时不得连带删除其使用的共享 Space、Workspace 或 User / Organization 级外部连接。Bot 自有 Memory 随 Bot 删除；关联 Routine 停用或解除关联；运行中任务需按删除流程处理，历史与审计按数据保留策略处理。

### D-20：Organization Bot 的共享使用与 Project 关联
**状态：Confirmed**

- Organization Bot 只有一个共享 Main Chat。获得 Bot 使用权限的成员进入同一个 Main Context；消息默认对有权访问该 Main Chat 的成员可见，并保留发送者身份。
- Bot 使用授权复用 Organization 成员角色体系，并在 Bot 层增加使用授权；使用 Bot 不自动意味着可以修改 Bot 配置或管理其生命周期。
- Work 默认在所属 Organization / Project 范围内可见；敏感 Work 可以单独限制可见范围。Work 的可见性与参与权限不是 Main Chat 可见性的简单复制。
- Organization Bot 归 Organization 所有。Project 通过关联/授权使用 Bot，不拥有 Bot；Bot 可参与多个 Project。
- Project 使用 Bot 时使用对应 Project Context 和 Project 资源范围；Bot 基础配置不因 Project 自动复制或覆盖。

### D-21：Background Context、Execution 与 Work 解耦
**状态：Confirmed**

- Main Context 是 Bot 唯一的用户聊天入口；Background Context 是 Runtime 为后台执行活动建立的独立上下文，不是独立 Chat。
- Execution 是一次具体执行；Context 组织交互信息与执行历史；Work 是 Agent 按需创建的可选持续工作对象。三者没有固定的一一对应关系。
- Agent 自主决定是否创建 Work。执行周期可以没有 Work；Background Context 可以关联零个、一个或多个 Work，并包含多次 Execution。
- Background Context 按执行活动的上下文连续性组织，而不是按 Work 划分。Agent 判断是否延续已有活动，Runtime 负责创建、复用、持久化和隔离。
- 同一段连续工作通常复用 Context；独立目标，或具有不同访问范围、隐私边界、生命周期要求的活动应隔离到不同 Context。已结束 Context 可继续使用，也可由新 Context 引用其结果。
- 用户消息首先进入 Main Context。Agent 判断消息意图和后台活动关联关系；Runtime 负责传递。无法判断时向用户澄清，不广播给所有后台 Context。
- Context 之间不自动共享完整历史。Main Context 可按需查询后台状态和历史；Background Context 接收相关消息并向 Main Context 反馈结果和重要事件。
- Main 与 Background Context 使用同一 Bot 身份和权限主体，但信息可见范围独立；跨 Context 信息传递保留来源和授权边界。
- 同一 Bot 可在不同 Context 中并行执行；同一 Context 内的消息处理和状态变更保持有序与一致。
- 后台通知分为重要事件、普通进度和详细执行历史；分别进入 Main Chat、更新活动状态/摘要、保留在 Background Context。
- Execution 结束不销毁 Context。活动结束后保留历史；用户可在 Main Chat 中重新引用，Agent 判断复用原 Context 继续执行，或创建新 Context 并引用旧结果。

## 已被替代的历史方向

以下旧设计不再作为当前方案，也不应在专题文档中继续作为并列模型：

- 独立 Primary / Personal Agent 与多个 Specialist Agent：由统一 Bot 身份模型替代。
- Agent 独立身份、独立 Main Conversation、Agent Definition / Access / Delegation Binding 作为用户核心产品模型：由 Bot + Main Context + Runtime 内部委派替代。
- Work 以 Conversation 作为唯一归属边界：由 Context 作为 Work Owner 边界替代。
- 通过父 Agent、Work、子 Agent、Organization 等权限交集计算委派权限：由 Bot 按自身 User / Organization 授权范围工作、委派不转移权限替代。
- Personal Workspace 作为包含会话、Agent、Work 和文件的聚合对象：由 Space / Context / Work 各自承担职责替代。
- Task Revision / Attempt / Coordinator / Outbox 等复杂 Plan Runtime：暂缓，不属于 MVP 基线。

旧决策编号不再作为当前规范引用；如需追溯历史，以 Git 历史为准。
