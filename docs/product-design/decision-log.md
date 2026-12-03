# Product Design Decision Log

> 状态：持续维护。
>
> 本文只记录已经明确确认或当前推荐的决策。尚未拍板的内容放在 Open Questions 中，不得误读为既定约束。

## Decision records

### PD-001：核心客户定位为 Enterprise

- **状态：Confirmed**
- **决策：** 产品核心客户定位为企业客户。
- **影响：** Organization、权限、安全、审计、治理和多成员协作是产品设计的一等约束，而不是后期附加功能。

### PD-002：主要产品入口为 Agent

- **状态：Confirmed**
- **决策：** Agent 是用户发起和推进工作的主要入口。
- **影响：** Agent 必须能连接协作上下文、Work 和 Artifact；产品不能退化为仅供开发者配置 Agent 的控制台。

### PD-003：DAG 采用 Hybrid 定位

- **状态：Confirmed**
- **决策：** Agent 负责目标导向理解与规划；Workflow/DAG 负责确定性、可复用、可验证的流程控制。两者协同。
- **影响：** 不能把所有任务都强制转成 DAG，也不能让 Agent 取代需要确定性保证的流程。

### PD-004：产品核心体验由 Agent、Collaboration、Artifact 三项能力组成

- **状态：Superseded（由 PD-049 替代）**
- **历史方案：** 曾以 Agent、Collaboration、Artifact 三项能力作为产品核心表达。
- **变更原因：** 当前产品定位更明确为 Personal Agent 体验，Personal Space / Project Space 承载长期文件工作；协作和成果管理是围绕 Agent 工作展开的能力，不再作为与 Personal Agent 并列的产品主入口。

### PD-005：MVP 聚焦核心闭环，但保留长期演进空间

- **状态：Confirmed**
- **决策：** MVP 必须足够聚焦，但不能通过错误的领域边界或不可扩展设计封死高级能力。
- **影响：** 文档必须区分 MVP、Deferred 和 Out of Scope；架构为 Marketplace、高级 DAG、多 Agent、多种 Sandbox、丰富 Agent Studio 与企业治理预留合理扩展点。

### PD-006：Agent 支持 Shared 使用模型

- **状态：Confirmed**
- **决策：** 同时支持 Personal Agent 和 Organization Agent；Agent 可被分享或授权给其他成员使用。
- **影响：** Agent Owner、Visibility、Access、Publisher 和 Executor 必须区分。

### PD-007：Agent Definition 与 Work 执行关系为 Work-scoped

- **状态：Confirmed**
- **决策：** 同一 Agent Definition 可以承担多个 Work；每个 Work 有独立执行状态、上下文和恢复信息。
- **影响：** Agent 定义、Assignment、Work Run 和 Runtime Instance 不应混为一个对象。

### PD-008：Agent 创建入口同时支持 Studio 与自然语言会话

- **状态：Confirmed**
- **决策：** Agent 可通过 Agent Studio 创建，也可在自然语言交互中创建。
- **影响：** 两种入口应复用同一 Agent Domain 模型和生命周期。

### PD-009：Agent Version 使用 Manual Upgrade

- **状态：Confirmed**
- **决策：** 已发布版本不可变；新 Work 默认使用最新 Published Version；已启动 Work 默认固定启动时版本，升级由用户显式发起。
- **影响：** 版本升级必须可审计，并记录升级前后版本与配置差异。

### PD-010：Space 创建 Agent 的默认 Owner 为 Personal

- **状态：Confirmed**
- **决策：** 用户在 Space 中创建 Agent 时，默认 Owner 为当前用户；创建时应明确展示所有权。
- **影响：** 在 Space 中创建或使用 Agent，不自动意味着 Agent 归 Organization 所有。

### PD-011：Agent Memory 采用 Scoped 模型

- **状态：Confirmed**
- **决策：** Agent Memory 按作用域隔离，而不是为一个 Agent 建立跨用户、跨项目的无差别共享记忆。
- **影响：** Personal、Project、Space、Work 等 Scope 的读写策略必须明确；私人记忆不能因共享 Agent 而泄漏给其他用户。

### PD-012：Agent Identity 采用 Hybrid 模型

- **状态：Confirmed**
- **决策：** Agent 拥有独立身份；具体操作可代表用户或组织执行，执行时必须明确操作主体和授权上下文。
- **影响：** 后续必须定义有效权限计算、委托链、审计主体和防止 confused deputy 的机制。

### PD-013：Personal Workspace 是独立工作环境

- **状态：Superseded（由 PD-044、PD-045 替代）**
- **历史方案：** 曾建议 Personal Workspace 作为承载个人 Work、Interaction、Artifact、Agent 和会话入口的独立工作环境。
- **变更原因：** 当前产品模型明确采用 Personal Space / Project Space 作为用户可见的长期文件工作空间；Conversation、Work 和 Agent 仍按各自领域边界管理，不再把它们合并为一个 Personal Workspace 聚合对象。

### PD-014：Agent 委派采用显式绑定，不要求动态发现

- **状态：Confirmed**
- **决策：** Agent 的委派目标来自显式 Delegation Binding。平台提供通用 Agent，用户可以手动绑定其他 Agent；运行时 Agent 在已绑定且当前获准的目标范围内自主决定是否委派及选择目标，不要求运行时发现未知 Agent。
- **背景与理由：** MVP 优先保证委派关系可理解、可配置和可治理，避免提前引入动态发现、候选检索与路由系统。
- **影响：** Delegation Binding 是配置期关系；Agent Pool 实体、动态 Agent Discovery 和智能路由暂缓，不代表未来不做。

### PD-015：Delegation Binding 与 Delegation 是不同对象

- **状态：Confirmed**
- **决策：** Delegation Binding 表示长期配置的可委派关系；Delegation 表示某次实际发生的委派执行。Binding 不构成永久父子关系，也不改变 Agent Ownership。
- **影响：** 同一目标 Agent 可以被多个 Source Agent 绑定；运行时 Delegation 必须关联来源 Binding，并记录实际目标版本。

### PD-016：Delegation Binding 支持基础用途与版本配置

- **状态：Confirmed**
- **决策：** Binding 至少支持 Purpose、Enabled 和 Version Policy；MVP 的版本策略支持 Latest Published 与 Pinned Version。复杂条件路由、评分和优先级暂缓。
- **影响：** Agent Studio 可以显式管理委派目标及用途；实际 Delegation 创建时必须解析并固定具体 Agent Version。

### PD-017：Platform、Personal 与 Organization Agent 复用同一领域模型

- **状态：Confirmed**
- **决策：** Platform Agent、Personal Agent 和 Organization Agent 使用同一套 Agent Domain 模型，通过 Owner、Publisher 等属性区分。
- **影响：** 平台通用 Agent 是可复用的 Agent Definition / Template，不是特殊 Agent 类型；Clone 后的自定义 Agent 是独立定义。

### PD-018：委派执行必须重新进行权限评估

- **状态：Confirmed**
- **决策：** Delegation Binding 不等于充分授权。每次委派仍需根据父执行主体、Work、目标 Agent、组织策略和本次委派请求计算有效权限；Agent 引用或绑定 Capability 不自动获得其执行权限。
- **影响：** 子 Agent 不得因自身权限较宽而突破父执行、Work 或组织策略的限制；Delegation Context 传递不等于权限传递。

### PD-019：组织治理与个人 Agent 配置权分离

- **状态：Proposed**
- **决策：** Agent Owner / Manager 管理自身 Agent 的委派绑定；Organization Admin 通过组织级 Policy 约束组织内委派行为，但不因管理员身份自动取得个人 Agent Definition 的修改权。
- **影响：** Agent Configuration、Agent Access 和 Organization Governance 必须分离。组织策略对执行的限制仍可覆盖个人配置允许的范围。

### PD-020：Agent 需要目标导向规划能力，Todo 是轻量提醒

- **状态：Confirmed（由 PD-050 校准）**
- **决策：** Agent 必须具备目标理解、必要任务分解、动态调整和完成验收能力；但不要求将 Plan 设计为独立且强制的多层产品对象。Work 承载持续目标及必要的 Task 状态；Todo 是独立轻量提醒，不等同于 Task。
- **影响：** 简单任务不创建 Work；复杂或长程任务创建 Work。MVP 不强制 Work Run、Plan Version、Task Revision 和 Attempt 等对象。

### PD-021：Task 完成采用风险分级验证

- **状态：Confirmed**
- **决策：** Task 完成不能仅依赖 Agent 自我声明；Agent 提交 completion claim 和 Evidence 后，按风险分级 Verification Policy 验收。低风险任务可采用轻量自动检查，高风险操作或关键决策可要求确定性验证器或授权人工确认。
- **影响：** Task 需要可追溯的 Acceptance Criteria、Evidence 和 Verification Result。Work 最终完成还必须满足 Work 自身的 Acceptance Criteria，不能仅以 Todo 全部勾选作为依据。

### PD-022：Task Identity、Revision 与 Runtime State 三层分离

- **状态：Deferred（非 MVP 必须模型）**
- **历史方案：** Task 采用稳定身份、不可变定义版本和可变运行状态三层模型。
- **当前适用性：** MVP 先采用精简 Work / Task 模型，保留必要的状态变更历史即可。只有复杂审计、并行修改或计划版本比较确有需要时，再引入独立 Task Revision 和 lineage。

### PD-031：一个 Task 默认最多允许一个活动 Attempt

- **状态：Deferred（MVP 不建立独立 Attempt 对象）**
- **历史方案：** 一个 Task 同时最多只有一个活动业务 Attempt；多 Agent 协作通过同一 Attempt 下多个 Execution / Delegation 实现。
- **当前适用性：** MVP 直接管理 Work / Task 状态和 Execution 关联，不强制建立 Attempt 聚合、唯一索引和 Coordinator。业务重试与技术 Execution 恢复仍必须区分，但可先通过执行关联和事件记录表达。

### PD-032：Task Attempt 状态机与活动状态集合

- **状态：Deferred（依赖独立 Attempt / Revision 模型，非 MVP 要求）**
- **历史建议：** 活动状态为 Created、Running、Blocked、Awaiting Verification；终态为 Succeeded、Failed、Cancelled、Superseded。
- **未来影响：** Blocked、暂停和 Awaiting Verification 仍占用活动 Attempt 名额，直到 Attempt 进入终态。

### PD-033：一个 Attempt 可关联多个 Execution 与 Delegation

- **状态：Deferred（依赖独立 Attempt / Revision 模型，非 MVP 要求）**
- **历史建议：** Attempt 是业务尝试边界，可包含多个并行或串行 Execution / Delegation；通过显式关联记录角色和是否为完成所必需。
- **未来影响：** 多 Agent 协作不意味着共享可写 Sandbox；父 Task 仍按自身验收标准验证。

### PD-034：技术重试与业务重试分离

- **状态：Deferred（依赖独立 Attempt / Revision 模型，非 MVP 要求）**
- **历史建议：** Tool Retry、Execution Retry 和 Worker Recovery 不自动创建新 Task Attempt；业务级 Task Retry 创建新 Attempt，并保留旧尝试证据。
- **未来影响：** 避免 Worker 崩溃、消息重投递或单工具失败导致业务尝试身份被错误重置。

### PD-035：活动 Attempt 固定绑定启动时 Task Revision

- **状态：Deferred（依赖独立 Attempt / Revision 模型，非 MVP 要求）**
- **历史建议：** Attempt 创建时固定 `taskRevisionId`；Plan Version 激活不自动改变运行中 Attempt 的执行语义。Revision 迁移必须先安全停止旧执行并裁决外部副作用。
- **未来影响：** Replanning 不会静默改变正在执行的任务定义；Acceptance Criteria 实质变化后需要重新验证。

### PD-036：原始协作历史、Agent 上下文与项目记忆分层

- **状态：Confirmed（核心原则） / Proposed（压缩细节）**
- **决策：** 原始聊天与协作历史作为用户可见、可回溯的事实来源，不因 Agent 上下文压缩而改写或覆盖。Agent 使用有限的运行上下文；上下文达到阈值时，沿用普通会话的上下文压缩机制。Project Memory 独立承担项目长期知识维护，不是上下文压缩的副产品。
- **影响：**
  - Agent 不必把完整历史一次性注入上下文，但必须能在权限范围内检索原始历史。
  - 压缩内容服务于后续 Agent 工作，不取代原始历史；重要信息应尽可能保留来源线索。
  - 如果没有 Agent Execution 正在运行，新消息只进入原始历史，不因消息到达而单独启动模型压缩；后续执行时再结合已有压缩内容、近期消息和当前任务需要的信息构建上下文。
  - 跨频道理解通过按需检索相关频道历史、工作记录和成果完成，不额外维护 Project Activity Summary 或独立的 Channel Summary 业务对象。
  - AI 压缩内容或推断不自动成为正式 Decision 或 Project Memory。
  - 个人与团队的信息边界保持不变，个人上下文不会因 Agent 读取团队资料而自动进入团队历史。
- **详细设计：** [Collaboration History & Agent Context Design](./collaboration-history-context-design.md)。

### PD-037：频道 Agent Context 沿用普通会话的上下文压缩机制

- **状态：Confirmed（总体方向） / Proposed（具体策略）**
- **决策：** 频道与普通个人会话一样，区分用户可见的原始历史和 Agent 实际使用的上下文。Agent 正在处理频道消息时，随着上下文增长达到阈值，再按普通会话的方式压缩；不建设独立的频道摘要维护系统。
- **影响：**
  - 原始频道消息始终保留为可回溯历史，不被压缩结果覆盖。
  - 没有 Agent Execution 运行时，新消息不会单独触发模型压缩；下一次 Agent 执行时，再结合已有压缩内容、近期消息和当前任务构建上下文。
  - 压缩内容应尽量保留后续工作所需的背景、重要结论、观点归属、未解决问题和进展；不足以支持判断时，Agent 可以回溯原始历史。
  - 不引入 Topic 对象、Topic ID、主题合并拆分或主题生命周期，也不引入独立 Channel Summary 对象。
  - 压缩阈值、保留多少近期消息、并发 Execution 如何隔离上下文等细节仍待验证。
- **详细设计：** [Collaboration History & Agent Context Design](./collaboration-history-context-design.md)。

### PD-038：Project Artifact 默认采用独立工作副本与乐观并发控制

- **状态：Deferred（MVP 暂缓；作为未来增强方案保留）**
- **当前适用性：** 本决策不适用于当前 MVP 文件写入路径；MVP 采用 PD-046 的 Space 级单写多读。
- **决策：** 多人和多个 Agent 默认允许并行修改同一个 Project Artifact；每个修改者在独立 Working Copy 中工作，创建时记录基础 Artifact Version。提交时检查基础版本，若当前版本已变化，则保留候选修改、不覆盖当前正式版本，并进入冲突处理。
- **影响：**
  - 不以文件全局锁作为默认并发策略。
  - 人和 Agent 遵循相同的版本保护规则。
  - 冲突不等于 Work 失败，候选修改不得丢失。
  - 冲突解决和合并建议最终采纳时必须重新检查最新正式版本。
  - 按内容类型选择 Diff、合并候选或人工版本选择；不要求所有格式都支持自动合并。
- **详细设计：** [Project Artifact 与并发协作设计](./project-artifact-collaboration-design.md)。

### PD-039：Work 可分阶段提交，相关多文件修改使用 Change Set 组织

- **状态：Deferred（MVP 暂缓；作为未来增强方案保留）**
- **当前适用性：** MVP 不要求 Work 通过 Change Set 提交 Space 文件；直接写入 Space。
- **决策：** Work 不必等到完成才能提交成果，可以在执行过程中分阶段采纳修改。多个相互依赖的文件修改可以组织为 Change Set，默认整体检查和采纳；若 Agent 能确认部分修改独立且没有依赖关系，可以在提交前拆分为多个 Change Set 分别处理。
- **影响：**
  - 一个 Work 可以产生多个 Change Set。
  - Change Set 不是 Work、Artifact Version、Workspace Revision 或 Git Commit 的别名。
  - 同一 Change Set 内若有必要修改发生冲突，默认整体暂不采纳，避免形成不一致状态。
  - 跨存储域不承诺分布式原子提交，部分成功必须明确表达。
- **详细设计：** [Project Artifact 与并发协作设计](./project-artifact-collaboration-design.md)。

### PD-040：Git 是可选的底层协作方式，不是 Project Artifact 的前提

- **状态：Confirmed（产品原则） / Proposed（集成细节）**
- **决策：** Project 可以包含代码，也可以包含其他类型的成果。是否关联和使用 Git 由用户/团队选择；产品不能要求所有 Project 建立 Git Repository，也不能要求用户为了使用 Agent 理解 Git。非 Git 资源通过 Artifact Version、Working Copy、Change Set 和版本检查提供基础协作能力。
- **影响：**
  - 已有 Git 仓库可以按用户/团队选择接入。
  - Git 负责其仓库范围内适合 Git 的代码和文本版本协作；Artifact 负责产品层成果身份、归属、发布、访问、引用和交付。
  - 不强迫 Office、PDF、图片、视频等资源进入 Git。
  - 用户选择 Git 后可以使用 Branch、Commit、Diff、Merge 等专业能力；它们不是产品层必须暴露的概念。
- **详细设计：** [Project Artifact 与并发协作设计](./project-artifact-collaboration-design.md)。

## Open Questions
1. Personal Work 转入 Project 的具体操作语义：迁移、关联、复制还是创建协作 Work。
2. Personal Artifact 分享后的归属、访问控制继承、撤销与版本可见性。
3. Personal Agent 加入 Space 时，Participation、Agent Access 与委托执行权限的组合规则。
4. Memory Namespace 的唯一键、ACL 继承、保留和删除策略。
5. Context Builder 在 Agent Identity、Delegating Principal、Organization Policy 与资源 ACL 之间的有效权限计算。
6. Proposal 转 Decision 的授权、确认和审计流程。
7. Work 与 Space/Project 的多对多关联、状态投影和归档策略。
8. Agent Access 的具体权限矩阵及 Manager 可管理范围。
9. Organization Policy、Work Policy 与 Binding Constraints 的策略合并和解释机制。
10. Binding 被撤销、目标 Agent 被禁用或 Version 被 Deprecated 时，对运行中 Delegation 的精确影响。
11. Clone 后的能力依赖、Skill / Tool 版本锁定及平台升级迁移机制。
12. Delegation Policy 的默认配额、审批条件和企业管理员配置体验。
13. Milestone 在 MVP 中采用嵌入式结构还是独立持久化对象。
14. Task 多 Assignee、并行 Execution 和运行中 Task 的 Replanning 迁移策略。
15. Verification Policy 的风险等级、默认策略、独立验证要求及组织可配置边界。
16. Agent Local Plan 的持久化模型、层级深度和父 Task 验收映射。
17. 上下文压缩的阈值、近期消息保留范围、压缩内容版本与来源线索如何维护。
18. 跨频道检索如何识别相关讨论，以及如何处理压缩内容冲突和权限变化。
19. 同一频道内多个 Agent / Execution 并发时，各自上下文如何隔离，哪些已发布信息可以被其他执行读取。
20. Personal Space 与 Project Space 的目录、配额、回收站和删除恢复策略。
21. 单一共享文件系统承载所有 Space，还是按租户 / Space 拆分存储域。
22. JuiceFS、云托管 POSIX 文件服务、CephFS 等候选方案在目标环境下的性能与运维比较。
23. Metadata Engine 的高可用、备份、恢复顺序和灾难恢复演练。
24. Worker 网络分区时如何确认旧 Sandbox / Mount 已被可靠隔离。
25. Space 级单写多读是否足以覆盖用户手动编辑、Agent 执行和外部工具写入的全部场景。
26. Space 级写入协调未来是否需要细化为目录级或资源级。

## Change policy

- 新决策使用递增编号，不复用已撤销编号。
- 决策变化时保留原记录，更新状态为 Superseded 或 Rejected，并链接替代决策。
- 重要决策必须记录背景、备选方案、理由、影响范围和迁移要求。
- 实现阶段发现领域冲突时，先回到决策记录修订，再修改实现；不要只在代码中形成隐式产品规则。


### PD-041：Artifact 是统一文件身份，Project / User 决定归属

- **状态：Superseded（由 PD-044 替代）**
- **建议：** 产品层统一使用 Artifact 表示个人文件和项目共享文件。Artifact 通过 `scope_type / scope_id` 归属 User 或 Project；不额外建立 ProjectResource、WorkspaceFile、WorkspaceEntry 等同义文件实体。个人成果发布到 Project 时，默认创建项目侧独立 Artifact / Version，并保留来源关系，双方后续独立演进。
- **影响：**
  - 用户直接在个人文件或 Project 文件中工作，不需要先创建或选择 Workspace。
  - Conversation 根据所属 User / Project 上下文解析可访问文件范围；跨范围访问需要明确授权。
  - 文件夹路径是 Artifact 的可变组织元数据，不是文件身份。
  - 现有 FileRef 优先演进或兼容为 Artifact，避免两套文件实体。

### PD-042：Workspace 保留为运行时目录，不作为 MVP 持久化文件业务实体

- **状态：Superseded（由 PD-045 替代）**
- **建议：** Workspace 作为 Sandbox / Execution 中的运行时工作目录概念继续存在；MVP 不新增通用持久化 Workspace、WorkspaceBinding、WorkspaceEntry、WorkspaceRevision 业务对象。执行节点的临时工作副本不是持久化事实来源。
- **影响：**
  - Artifact / ArtifactVersion 负责文件身份和持久化事实。
  - Conversation 的文件访问范围从 User / Project 上下文解析，不额外维护通用 Workspace Binding。
  - Worker 本地路径只用于运行时，不作为持久化 ID 或跨节点定位方式。
  - 如果未来真实场景需要目录级快照、挂载或多个持久化文件范围组合，再单独引入相应模型。

### PD-043：Artifact 内容采用不可变版本与跨节点共享存储

- **状态：Superseded（由 PD-046、PD-047 替代；版本体系作为未来增强保留）**
- **建议：** Artifact 内容修改生成新的不可变 ArtifactVersion；正式提交通过数据库条件更新检查 Base Version。数据库保存 Artifact 元数据和当前版本指针，持久化 Storage Provider 保存不可变内容；Worker 本地磁盘仅用于缓存和临时副本。
- **影响：**
  - 多节点提交不依赖进程内锁或节点本地文件锁，而依赖数据库 CAS / 等价原子条件更新。
  - 单文件冲突时保留候选，不覆盖当前版本。
  - 同一一致性范围内的多文件修改可通过 Change Set 和数据库事务整体采纳；跨独立存储域不承诺分布式原子提交。
  - 现有 FileStorage、FileService、FileRef、FileUsage、WorkspaceManager 和 ResourceBinding 渐进演进，不全面重写。


### PD-044：Personal Space 与 Project Space 是用户可见的长期工作空间

- **状态：Confirmed**
- **决策：** 产品提供 Personal Space 和 Project Space。Space 是用户与 Agent 可以长期工作的文件空间，用户可以像管理普通目录一样浏览、上传、下载、创建、编辑、移动和删除文件。
- **影响：**
  - Personal Space 默认属于用户个人，Project Space 属于项目共享范围。
  - 多个 Conversation / Work 可以在授权范围内持续访问同一 Space。
  - Project 是跨 Conversation 的协作边界；Conversation 仍是 Work 的唯一归属边界。
  - 用户不需要理解 Artifact 才能管理文件；Artifact 可以作为未来交付、发布和审阅能力的抽象，但不是 MVP 文件系统前提。
  - 写入 Space 的内容长期保存；仅留在 Sandbox 临时目录的内容按 Runtime 生命周期处理。

### PD-045：Workspace 是 Space 的访问/工作能力，Storage 与 Sandbox 分离

- **状态：Confirmed（概念边界） / Proposed（具体 Provider 与协议）**
- **决策：** Workspace 不是 Worker 本机目录，也不是单次 Execution 的临时目录；它是访问和操作 Space 文件的工作能力/接口。Storage 提供长期持久化，Sandbox 提供隔离执行环境。
- **影响：**
  - Space 长期存在；Sandbox 可销毁和重建。
  - Worker 本地盘只能用于缓存和临时数据，不是唯一持久化来源。
  - Sandbox 只挂载被授权的 Space 或子目录，不获得 Storage 凭证或宿主机根目录。
  - 大目录快速挂载是建立文件系统视图并按需加载，不意味着复制整个目录。

### PD-046：MVP 直接共享 Space，采用 Space 级单写多读

- **状态：Confirmed（MVP 策略）**
- **决策：** MVP 中 Sandbox 直接读写授权 Space，成功写入即持久化；不建设完整 Working Copy、Base Version、Candidate、Change Set、Diff / Merge 流程。同一 Space 同一时间最多一个活跃写入任务，允许多个只读任务。
- **影响：**
  - 用户 UI 的直接编辑也必须纳入同一写入协调范围。
  - 写入协调必须跨 Worker，不能依赖进程内锁。
  - 不支持同一 Space 内多个写入任务并发修改，也不做自动冲突合并。
  - Space 级单写可能偏保守，后续可按真实需求细化到目录或资源粒度。
  - Worker / Sandbox 故障后，在确认旧写入者已被可靠隔离前，不得将写入权转移给新节点；无法确认隔离时宁可暂时阻止新写入。

### PD-047：Space 文件必须由独立持久化存储承载

- **状态：Confirmed**
- **决策：** Space 文件内容和文件系统元数据必须由独立持久化存储服务承载，不能依赖 Worker 本地磁盘。多个 Worker 应访问同一份持久化数据；本地缓存仅用于性能优化。
- **影响：**
  - 业务数据库保存 Space、成员、权限、配额和 Provider 等业务元数据，不复制维护另一套完整文件树事实。
  - Worker 故障后，其他 Worker 应能够重新访问 Space 文件。
  - 文件系统元数据服务和对象/块存储都需要纳入高可用、备份和恢复设计。

### PD-048：JuiceFS + S3 兼容对象存储作为优先验证方案

- **状态：Proposed（待技术验证，未最终选型）**
- **建议：** 优先验证 JuiceFS + S3 兼容对象存储 + Workspace Service。Worker 运行受 Runtime 管理的 JuiceFS Client / Mount，Sandbox 通过 Bind Mount 访问授权目录。
- **影响：**
  - 需要验证 Metadata Engine 的高可用、备份恢复、多客户端一致性、目录操作可见性、缓存和故障隔离。
  - 同时评估云托管 POSIX 文件服务、CephFS 等备选。
  - 不将 S3 bucket 直接视为完整 POSIX 工作目录。
  - 在验证完成前，不把 JuiceFS 写成已确认的基础设施选型。


### PD-049：产品核心体验定位为 Personal Agent，企业能力作为环境与治理支撑

- **状态：Confirmed**
- **决策：** 产品核心体验是用户长期使用的 Personal Agent；同时面向企业环境提供组织身份、协作空间、权限、安全、审计和治理能力。
- **影响：**
  - Agent / Conversation 是主要交互入口，用户不必先创建 Project、Work 或 Workflow。
  - 用户拥有默认 Primary / Personal Agent，并可创建独立专业 Agent。
  - Personal Space / Project Space 承载长期文件工作。
  - 企业能力保障个人 Agent 在组织环境中安全地访问共享资源和协作，不把产品主体验改造成传统项目管理或工作流平台。


### PD-050：Work 承载持续目标与必要任务，不强制引入多层 Plan 对象

- **状态：Confirmed（产品边界与 MVP 原则）**
- **决策：** Work 表达需要持续推进的业务目标及其必要的计划、任务和验收状态。简单即时任务不创建 Work；需要持续推进、阻塞处理、恢复或验收的任务才创建 Work。Work 可以包含精简 Task 列表和简单依赖，但不要求 MVP 将 Work Run、Work Plan、Plan Version、Task Revision、Task Attempt 等全部建成独立领域对象。
- **影响：**
  - Work 必须且只能归属一个 Owner Conversation；可显式关联 Project，但不改变 Work 归属。
  - Work 可以跨多个 Execution；Execution 结束不等于 Work 完成。
  - Agent 可在用户目标、约束、审批和权限边界内调整未完成任务。
  - Todo 是独立轻量提醒，不等同于 Work Task，也不随上下文压缩丢失。
  - 复杂 Plan Version、Revision、Attempt、Coordinator、Outbox / Inbox 机制暂缓，只有真实业务需要时再引入。
  - Agent 完成声明不自动等于 Work 完成；根据风险要求 Evidence、自动验证或人工确认。

### PD-051：每个用户有 Primary / Personal Agent，并可创建独立专业 Agent

- **状态：Confirmed**
- **决策：** 每个用户有默认 Primary / Personal Agent，作为主要交互入口；用户可以创建多个独立专业 Agent。专业 Agent 有自己的身份、Conversation 和 Memory，可以由用户直接使用，也可以由 Primary Agent 在授权范围内调用。
- **影响：**
  - 专业 Agent 不是 Primary Agent 的子对象，拥有独立 Owner、Access 和生命周期。
  - Agent 间调用默认需要授权；委派目标来自显式 Delegation Binding，不因 Agent 可见或存在而自动可调用。
  - Agent 自主决定是否委派以及选择哪个已绑定目标，但不能绕过访问权限、Work Policy 或 Organization Policy。
  - Primary / Specialist 是产品角色，不需要固化成不兼容的 Agent 类型或不同实现。
