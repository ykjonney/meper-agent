# 产品功能缺口与建设状态清单

> 状态：**Working Inventory / Discussion Backlog**
>
> 日期：2026-12-03
>
> 适用基线：[产品战略基线](./product-strategy.md)、[领域模型总览](./domain-model.md)、[架构决策记录](./decision-log.md)。
>
> 本文盘点目标产品还需要补齐的功能、产品设计和实施核查工作。它不是已批准的 MVP 规格，也不代表所有列出的能力都必须实现。

## 1. 文档目的与状态口径

本清单解决三个问题：

1. 目标产品还缺少哪些用户可感知的能力？
2. 哪些领域已经有设计基线，哪些只有方向，哪些尚未设计？
3. 后续如何确认当前代码是否已经实现，以及与新产品模型是否一致？

必须区分以下状态：

| 维度 | 状态 | 含义 |
|---|---|---|
| 产品设计 | Confirmed | 核心边界或原则已明确 |
| 产品设计 | Partial | 有方向或部分规则，流程/边界尚不完整 |
| 产品设计 | Open | 尚未形成可执行设计 |
| 产品规划 | Deferred | 明确暂缓，不代表产品永远不做 |
| 代码实现 | Implemented | 已通过代码检查和必要验证确认实现 |
| 代码实现 | Partial | 只有部分路径或能力实现 |
| 代码实现 | Legacy / Misaligned | 有旧实现，但与当前产品模型不完全一致 |
| 代码实现 | Not Implemented | 已检查相关代码，确认尚未实现 |
| 代码实现 | Not Audited | 尚未对当前分支代码进行核查 |

**重要：本文当前主要盘点产品设计缺口。除已有明确证据外，代码实现状态统一标记为 Not Audited。** 不能因为旧产品中存在 Workflow、Task、Sandbox、Agent、审批或执行日志，就直接认定新产品模型已经实现；也不能因为新文档描述了某项能力，就认定代码已经具备。

“未设计”“暂缓”“未实现”不能互相替代。每项功能后续需要分别记录产品决策和代码核查结论。

## 2. 当前产品基线

产品定位为：**Personal Agent 产品体验，具备企业级协作、安全与治理能力。**

核心体验：

`User ↔ Primary Agent ↔ Conversation / Space / Work → Result`

主要边界：

- Agent 是主要交互入口，不是所有对象的容器。
- Conversation 保存用户可见交互历史，也是 Work 的唯一归属边界。
- Project 是跨 Conversation 的协作边界，不自动共享 Conversation 私有历史或 Work 执行状态。
- Personal Space / Project Space 是用户和 Agent 长期工作的文件空间。
- Workspace 是访问 Space 文件的工作能力/接口；Sandbox 是隔离执行环境；Storage 提供独立持久化。
- Work 表达持续目标和必要任务；Execution 是一次实际运行；简单即时任务不强制创建 Work。
- MVP 先实现 Project Memory；Personal Memory 等其他 scope 后续扩展。
- Agent 间调用默认需要授权，MVP 采用显式 Delegation Binding。
- 审批、权限和组织策略由 Runtime 执行，不能依赖 Prompt 自我约束。
- MVP Space 并发方向为共享持久化存储、Space 单写多读；不建设完整 Working Copy / Change Set / Merge。

## 3. 缺口总览

以下状态描述的是**产品设计成熟度**，不是代码实现状态。

| ID | 领域 | 产品设计状态 | 主要缺口 | 建议阶段 |
|---|---|---|---|---|
| GAP-01 | Goal 与长期目标管理 | Partial | Goal 与 Work、Routine 的边界和用户流程 | MVP 候选，待确认 |
| GAP-02 | 主动服务与 Follow-up | Partial | 触发、频率、打扰控制、授权边界 | 后续优先 |
| GAP-03 | Automation / Routine | Partial | Trigger 类型、统一 Event System、Routine Run 边界已有提案；生命周期、权限细节与 MVP 范围待评审 | 后续优先，范围待确认 |
| GAP-04 | Context Management | Partial | 上下文组装、召回、压缩、恢复与预算 | MVP 基础能力 |
| GAP-05 | Identity / Organization / Membership | Partial | 个人与组织身份、成员生命周期、权限关系 | MVP 基础能力 |
| GAP-06 | Permission / Approval / Policy / Audit | Partial | 权限矩阵、授权生命周期、策略合并和审计体验 | MVP 基础能力 |
| GAP-07 | Agent Lifecycle & Management | Partial | 创建、配置、测试、发布、归档和活动管理 | MVP 基础能力 |
| GAP-08 | Skills / Tools / Connectors | Partial | 能力生命周期、依赖、授权、版本和分发 | MVP 基础能力 |
| GAP-09 | Space 文件协作与生命周期 | Partial | 回收站、版本、恢复、配额、并发提示和成员规则 | MVP 文件闭环 + 后续 |
| GAP-10 | Artifact / Deliverables | Deferred / Partial | 成果交付、审阅、发布、验证工作台 | 后续 |
| GAP-11 | Work / Execution 用户体验 | Partial | 状态生命周期、验收、失败介入和统一 Work Center | MVP 基础能力 |
| GAP-12 | Multi-Agent Collaboration | Partial | 委派上下文、权限继承、交接、失败和成本归因 | MVP 基础委派 + 后续 |
| GAP-13 | 多模态、通知与跨设备 | Partial | 语音、通知、移动端和外部渠道连续性 | 分阶段 |
| GAP-14 | Usage / Cost / Observability | Partial | 计量、归因、预算、配额和用户可见性 | 基础计量 MVP |
| GAP-15 | Search / Knowledge / Retrieval | Partial | 跨文件、历史、记忆和项目知识的统一检索体验 | MVP 基础检索 |
| GAP-16 | Onboarding / Product Lifecycle | Open | 注册、初始化、首次使用、邀请、退出和迁移 | MVP 必须补齐 |
| GAP-17 | Data Lifecycle & Governance | Partial | 数据保留、导出、删除、恢复、审计和合规 | MVP 基础策略 |
| GAP-18 | Platform Reliability & Operations | Partial | 多租户运行、故障处理、灾备、告警和运维工具 | MVP 上线门槛 |
| GAP-19 | Model / Provider Management | Open / Partial | 模型选择、凭证、路由、降级和成本策略 | MVP 基础配置 |
| GAP-20 | Evaluation / Quality | Open | Agent 质量评估、回归测试和发布门禁 | MVP 基础评估 |
| GAP-21 | API / Extension Ecosystem | Deferred / Partial | 对外 API、Webhook、插件/Skill 市场和开发者体验 | 后续 / 长期 |
| GAP-22 | Commercial / Subscription / Quota | Open | 套餐、计费、额度和企业采购/部署管理 | 商业化阶段评估 |

阶段建议仅用于排序讨论，不构成已确认承诺。以下逐项说明。

## 4. 功能缺口明细

### GAP-01：Goal 与长期目标管理

**产品设计：Partial；代码实现：Not Audited。**

Work 解决一段持续工作的推进问题，但不能完整表达用户长期目标。一个 Goal 可能跨越多个 Work，也可能暂时没有活跃 Work。

待补齐：
- 用户创建、编辑、暂停、完成和归档 Goal。
- Goal 与多个 Work 的关联及进展汇总。
- Agent 根据用户意图提议 Goal，但不能擅自改变用户目标。
- 目标进展的证据来源、更新时间和置信度。
- Goal 与 Routine、提醒、Project 的关系。
- 目标完成、失效或长期停滞的处理。

建议先评估轻量 Goal 闭环，不要直接引入复杂 OKR 或项目管理系统。

### GAP-02：主动服务与 Follow-up

**产品设计：Partial；代码实现：Not Audited。**

待补齐：
- 识别 Work 停滞、等待用户输入、即将到期或出现新进展。
- 主动提醒、主动建议、主动执行三种行为的区分。
- 用户可配置的提醒频率、静默时间和关闭方式。
- 主动服务的信息来源、授权范围和证据说明。
- 防止重复提醒、低价值提醒和通知轰炸。
- Agent 主动行动的预算、频率和风险限制。

建议将主动提醒与主动执行分开授权。主动建议不应默认等于执行许可。

### GAP-03：Automation / Routine

**产品设计：Partial；代码实现：Not Audited。**

当前已形成统一 Event System 的架构提案：外部事件先进入平台统一接入、规范化、持久化和路由链路，再由平台按订阅与 Trigger 规则决定是否创建 Routine Run 并调度 Bot。Routine 解决“什么条件下启动一次新的 Agent 工作”，不等于后台 Work，也不等于 Sandbox 后台 Shell Process。

已形成的设计方向：
- Trigger 产品类型包括 Schedule、Event、Condition、Webhook / API、Manual / Conversational。
- 区分 Connection、Event Subscription、Event、Trigger、Routine 和 Routine Run。
- Event System 负责可靠接收、去重、路由、限流和分发；Bot 负责业务理解与行动决策。
- Routine Run 是一次自动化触发运行记录，不强制创建 Work；简单事件响应可以直接完成。
- Event 是外部状态变化信号，不是当前业务状态事实；重要动作前应重新读取 Provider 最新状态。
- 一个事件可匹配多个 Routine；事件接收权限、资源读取权限和动作执行权限必须分别校验。

仍待补齐与评审：
- Routine 生命周期、编辑后的配置快照及历史运行语义。
- Routine 归属个人、Project 还是 Organization，以及 Connection 的共享和撤销规则。
- 幂等、去重、并发重入、事件合并、乱序、重试、死信和受控重放策略。
- Routine Run 与 Work 的关联基数，以及多 Bot 触发时的状态呈现。
- 原始事件载荷的最小化存储、保留期限和隐私策略。
- 首批 Provider、MVP 阶段范围与基础设施选型。

详细设计见 [Automation / Routine 与统一 Event System](./automation-event-system-design.md)。该文档是 Product / Architecture Proposal；MVP 范围与技术选型尚未批准。

### GAP-04：Context Management

**产品设计：Partial；代码实现：Not Audited。**

已有原则：原始 History 不被压缩结果覆盖；模型实际使用的 Context 与用户可见 History 分离；Project Memory 独立于上下文压缩。

待补齐：
- Context Assembly：按任务组装 Conversation、Work、Project、Space、Memory、Agent 配置和工具结果。
- Recall：按需检索历史，不把全部历史每轮塞入 Prompt。
- 权限过滤：检索结果必须按当前 Principal 和资源 ACL 过滤。
- 压缩策略、近期消息保留、来源线索和版本。
- 未完成 Todo、Work 状态和关键决策在压缩后持续保留。
- 多 Execution 并发时上下文隔离和信息交接。
- Context Token 预算、优先级、冲突和过期信息处理。
- 用户查看、纠正或要求 Agent 不再使用某些上下文的体验。

MVP 至少需要可恢复的上下文构建、基础压缩、关键状态保留和权限过滤。

### GAP-05：Identity / Organization / Membership

**产品设计：Partial；代码实现：Not Audited。**

待补齐：
- User、Organization、Team、Project、Space、Agent 的身份与归属关系。
- 个人身份与组织身份切换。
- 邀请、加入、离开、移除、禁用和重新加入。
- 个人资源进入组织协作范围的显式分享流程。
- Agent 的 Owner、Visibility、Access、Publisher、Executor 分离。
- 用户离职后个人资源、组织资源、Agent 和 Work 的处理。
- 组织管理员权限边界，以及管理员不能自动获得的个人业务操作权限。
- 多租户隔离和跨组织协作规则。

### GAP-06：Permission / Approval / Policy / Audit

**产品设计：Partial；代码实现：Not Audited。**

已有基础方向：工具级授权、关键操作审批、参数快照、Runtime 二次校验、审批记录和操作审计。

待补齐：
- Principal、Resource、Action、Scope 的权限矩阵。
- 用户授权、Agent 授权、Project 成员权限和 Organization Policy 的组合规则。
- Allow Once、Always Allow、Ask First、Deny 的适用范围和用户体验。
- 长期授权查看、修改、撤销和过期。
- 委派时最小权限传递，防止 Agent confused deputy。
- 凭证、密钥和 OAuth Token 的安全存储、轮换、撤销。
- 网络访问、文件目录、命令执行和外部系统访问策略。
- 审批人、多人审批、超时、拒绝、撤回和参数变化。
- Activity Log、Approval History、审计导出和保留策略。
- 企业策略收紧个人授权时的解释和用户提示。

MVP 需要基础权限检查、关键操作审批、凭证保护和可追溯操作记录；复杂策略编辑器可后续建设。

### GAP-07：Agent Lifecycle & Management

**产品设计：Partial；代码实现：Not Audited。**

已有 Primary / Specialist、独立身份和 Conversation、显式委派绑定、手动 Version 管理等方向。

待补齐：
- Agent 创建、初始化、配置向导和默认 Agent 设置。
- Instructions、Skills、Tools、Memory、Connectors、Delegation 的配置体验。
- Agent 测试运行、调试、预览和发布。
- Version 比较、回滚、停用和兼容性处理。
- Agent 搜索、分组、收藏、固定、复制、模板和归档。
- Agent 当前 Work、最近活动、失败记录和使用统计。
- 删除 Agent 时历史 Conversation、Work 和执行记录如何保留。
- Agent 迁移 Owner 或组织归属的规则。

### GAP-08：Skills / Tools / Connectors

**产品设计：Partial；代码实现：Not Audited。**

待补齐：
- Skill 的定义：指令、流程、工具组合或可执行包的边界。
- Skill 创建、导入、编辑、测试、版本、发布、回滚和停用。
- 从成功 Work 中提炼 Skill 的建议与验证流程。
- Skill 依赖、兼容性、来源、供应链安全和权限声明。
- Tool Schema、版本、超时、重试、幂等和错误分类规范。
- Connector 的授权、Token 刷新、断开、重新授权和健康状态。
- Agent、Project、Organization 之间的能力共享范围。
- Skill 使用不自动授予其依赖工具或 Connector 的权限。
- 能力更新对现有 Agent Version 和运行中 Execution 的影响。

公共市场和团队分发可作为后续能力，不是 MVP 前置条件。

### GAP-09：Space 文件协作与生命周期

**产品设计：Partial；代码实现：Not Audited。**

已有基线：Personal / Project Space、Workspace 访问接口、独立持久化 Storage、Sandbox 与 Storage 分离、MVP Space 单写多读。

待补齐：
- Space 创建、命名、配额、成员、授权和归档。
- 目录/文件移动、复制、重命名、搜索和批量操作。
- 回收站、误删恢复、永久删除和保留期限。
- 文件预览能力、格式支持和大文件处理。
- 文件历史版本或最小恢复点策略。
- 上传中断、下载续传、外部修改和文件锁定提示。
- 单写多读时，用户编辑与 Agent 写入如何协调和展示。
- 写入者崩溃、网络分区、Lease 过期和跨 Worker fencing。
- Space 迁移、备份、恢复和存储 Provider 变更。
- Personal Space 与 Project Space 之间复制/分享的权限语义。
- 外部连接器同步文件时的冲突和来源标记。

MVP 不必实现完整 Working Copy / Change Set / Merge，但必须有可靠的写入协调、错误提示和数据恢复策略。

### GAP-10：Artifact / Deliverables

**产品设计：Deferred / Partial；代码实现：Not Audited。**

Space 是文件管理基础；Artifact 是未来成果交付、审阅、发布和验证抽象，不应重新成为 MVP 文件系统前提。

待补齐：
- 哪些文件/结果值得成为可交付成果。
- Artifact 与 Space File、Evidence、Verification、Knowledge 的关系。
- 来源 Work、Agent、Conversation 和生成时间。
- 成果状态：草稿、待审阅、已验证、已发布、已废弃等。
- 版本、差异、审阅、评论、批准和发布。
- 跨 Project / Conversation 引用和权限检查。
- 继续编辑已有成果的入口。

### GAP-11：Work / Execution 用户体验

**产品设计：Partial；代码实现：Not Audited。**

已有边界：Work 是持续目标，Execution 是一次运行；Work 可跨 Execution；简单任务不创建 Work；后台 Work 与后台 Shell Process 分离。

待补齐：
- Work 创建、暂停、恢复、取消、完成、归档和重新打开规则。
- Work 的目标、约束、验收标准和用户可编辑范围。
- Agent 调整计划时的可见性和用户介入。
- Blocked、Awaiting Approval、Waiting External Input、Failed 等状态的用户解释。
- Execution 中断、取消、超时、恢复和 UNKNOWN 副作用的交互。
- Work Center 的筛选、排序、搜索和统一状态入口。
- Work 失败后继续、重试、重新规划或终止的选择。
- Evidence 和 Verification 的最小闭环。
- 普通聊天、即时 Execution 和持久 Work 的清晰区分。

### GAP-12：Multi-Agent Collaboration

**产品设计：Partial；代码实现：Not Audited。**

已有边界：Primary / Specialist、显式 Delegation Binding、默认需要授权、Work 唯一归属 Owner Conversation、子 Agent 独立上下文和 Execution。

待补齐：
- 委派任务的输入、目标、约束、输出格式和验收标准。
- 子 Agent 可见的最小上下文及文件访问授权。
- 父 Agent 与子 Agent 的状态、进度和结果交接。
- 子 Agent 失败、超时、取消和部分成功处理。
- 多 Agent 并发、预算、委派深度和循环检测。
- 委派产生的文件如何写入授权 Space。
- 子 Agent 的操作审批由谁发起、谁批准。
- 成本、责任和审计如何归属。
- 用户直接使用专业 Agent 与 Primary Agent 委派的体验区分。

高级 DAG、Agent Team、辩论和动态发现可后续演进。

### GAP-13：多模态、通知与跨设备

**产品设计：Partial；代码实现：Not Audited。**

待补齐：
- 图片、文件、音频、视频输入的支持边界。
- 语音输入、语音回复和实时语音交互。
- 桌面端、移动端的核心场景。
- 后台 Work 进度、阻塞和审批通知。
- 通知偏好、静默时间、去重和渠道降级。
- 外部消息渠道中的身份绑定、授权、上下文和审计。
- Conversation、Work、Approval 跨设备连续性。
- 通知中的敏感信息保护和安全操作入口。

### GAP-14：Usage / Cost / Observability

**产品设计：Partial；代码实现：Not Audited。**

待补齐：
- Token、模型调用、工具调用、Sandbox 时长、存储和网络资源计量。
- 按 User、Organization、Agent、Work、Routine 和 Execution 归因。
- 预算、配额、使用提醒和超限行为。
- 多 Agent 委派成本归属。
- 用户可见的消耗明细和企业管理视图。
- 执行延迟、成功率、失败率、重试率和恢复率。
- 工具、模型、Connector 的健康状态。
- Trace、Event、Audit 与业务对象之间的关联。
- 数据保留、采样、脱敏和敏感字段处理。

MVP 应先保证底层计量和关联可靠，复杂成本分析界面可以后续建设。

### GAP-15：Search / Knowledge / Retrieval

**产品设计：Partial；代码实现：Not Audited。**

当前已有 Project Memory、Project Knowledge、Conversation History 和 Space 文件等不同信息来源，但统一检索体验尚未明确。

待补齐：
- Space 文件全文/语义搜索。
- Conversation 历史检索。
- Project 内跨 Conversation 的授权检索。
- Memory、Knowledge、文件和 Evidence 的来源区分。
- 检索权限、删除同步和索引更新。
- 结果引用、来源定位和更新时间。
- 文件解析、OCR、代码索引和多模态检索。
- 搜索结果如何进入 Context，而不是无差别注入。

### GAP-16：Onboarding / Product Lifecycle

**产品设计：Open；代码实现：Not Audited。**

这是此前领域模型讨论中容易遗漏、但上线时必不可少的一组功能。

待补齐：
- 注册、登录、邀请加入组织和首次登录。
- 创建/初始化 Primary Agent。
- 首次对话和示例任务引导。
- 首次创建 Space、Project 和专业 Agent。
- 连接第一个 Tool / Connector 的授权流程。
- 权限说明、风险提示和用户授权教学。
- 新手引导、空状态、示例和帮助入口。
- 用户、Agent、Project、Organization 的删除和退出流程。
- 账号停用、数据导出、组织迁移和重新激活。

### GAP-17：Data Lifecycle & Governance

**产品设计：Partial；代码实现：Not Audited。**

待补齐：
- 用户数据和组织数据的归属与保留策略。
- 文件、Conversation、Memory、Work、Execution、Audit 的删除语义。
- 软删除、永久删除、回收站和恢复期限。
- 用户导出、组织导出和数据迁移。
- 备份、恢复和灾难恢复目标。
- 个人数据与企业数据的隔离。
- 敏感信息识别、脱敏和访问审计。
- 数据保留策略与法律/企业要求的配置边界。
- 用户离开组织后数据和 Agent 的处理。

### GAP-18：Platform Reliability & Operations

**产品设计：Partial；代码实现：Not Audited。**

待补齐：
- 多租户容量隔离、限流和资源调度。
- Worker、Queue、Database、Storage、Metadata Engine 的健康检查。
- Worker 故障、网络分区和存储故障的恢复策略。
- Sandbox 创建、销毁、清理和资源泄漏检测。
- 备份恢复演练、RPO / RTO 目标。
- 运行告警、故障排查和管理员操作台。
- 版本升级、数据库迁移和回滚。
- 生产环境配置、密钥和证书轮换。
- 资源泄漏、僵尸进程和后台执行清理。

### GAP-19：Model / Provider Management

**产品设计：Open / Partial；代码实现：Not Audited。**

待补齐：
- 模型 Provider、模型目录和能力信息。
- 用户/组织配置模型凭证的流程。
- 默认模型、Agent 模型和任务级模型选择。
- 模型路由、Fallback、超时和速率限制。
- 模型能力差异（工具调用、上下文长度、多模态）的处理。
- 模型配置版本与 Execution 快照。
- 模型成本、预算和组织策略。
- 用户自带 API Key 与平台托管凭证的边界。

### GAP-20：Evaluation / Quality

**产品设计：Open；代码实现：Not Audited。**

待补齐：
- Agent、Skill、Tool、Prompt 和模型变更的评估机制。
- 典型任务测试集和回归测试。
- Work 验收标准与自动 Verification。
- 结果质量、工具成功率、任务完成率和用户纠正率。
- Agent Version 发布前测试门禁。
- 失败案例采集、标注和复测。
- 多 Agent 委派结果的独立验证。
- 线上质量监控与隐私保护。

### GAP-21：API / Extension Ecosystem

**产品设计：Deferred / Partial；代码实现：Not Audited。**

待补齐：
- 稳定的外部 API 和 Webhook 契约。
- OAuth App、Connector 和凭证授权规范。
- Skill / Tool / Connector 的开发者接口和测试环境。
- 插件签名、来源、权限声明和安全审查。
- 版本兼容、升级和弃用策略。
- Agent / Skill 模板分享和组织内分发。
- 公共市场、评价、审核和收益机制。

公共市场属于长期生态方向，不应成为 MVP 阻塞项。

### GAP-22：Commercial / Subscription / Quota

**产品设计：Open；代码实现：Not Audited。**

如果产品走 SaaS 或多租户商业化，需要补齐：
- 个人、团队、组织套餐。
- 用户席位、Agent 数量、模型用量、存储和 Sandbox 配额。
- 超额提醒、限制、升级和降级。
- 账单、发票、支付和退款。
- 企业合同、私有部署或混合部署授权。
- 组织停用、欠费和数据保留策略。

如果首期采用单一企业部署或内部试点，可以先明确“不在 MVP 范围”，但不要把它误认为已经设计完成。

## 5. 横向遗漏：每个功能都需要考虑的生命周期

除领域功能外，当前设计还需要统一检查以下横向问题：

| 横向维度 | 需要回答的问题 |
|---|---|
| 创建 | 用户从哪里发现和创建？默认值是什么？ |
| 配置 | 哪些配置用户可见？哪些由管理员控制？ |
| 授权 | 谁授权？授权到什么资源、动作和期限？ |
| 执行 | 同步还是后台？失败和中断如何处理？ |
| 状态 | 用户能看到哪些状态？状态变化如何通知？ |
| 修改 | 运行中能否修改？修改是否影响当前执行？ |
| 版本 | 配置、Skill、模型和数据是否需要版本快照？ |
| 删除 | 软删除还是永久删除？关联对象如何处理？ |
| 恢复 | 能否恢复？恢复后权限和外部副作用如何核对？ |
| 审计 | 谁在何时做了什么？证据和参数是否可追溯？ |
| 配额 | 消耗什么资源？超限后如何降级或停止？ |
| 可观测 | 用户和管理员如何发现异常？ |
| 导入导出 | 如何迁移、备份和带走用户数据？ |

## 6. 建议的阶段划分

以下是基于当前产品定位的**建议排序**，仍需逐项确认。

### A. MVP 核心闭环

目标：用户能够持续使用 Primary Agent，在授权范围内完成工作、保存文件、恢复执行，并安全地进行基本项目协作。

- Primary Agent 与基础专业 Agent。
- Conversation History 与基础 Context Management。
- 简单任务直接完成；必要时创建 Work。
- Work / Execution 基本生命周期、中断、恢复和进度展示。
- Personal Space / Project Space 文件基本操作。
- Workspace 访问授权 Space；独立持久化 Storage；Sandbox 隔离。
- Project Memory 的提议、审核和持久化。
- 基础 Skills、Tools、Connectors。
- 显式 Agent Delegation 和基础权限检查。
- 关键操作审批、凭证保护和操作记录。
- 基础 Organization / Membership / Project / Space 权限。
- 基础 Search / Retrieval。
- 基础 Usage 计量、运行日志和告警。
- 注册、初始化、首次使用和数据删除的最小闭环。

### B. MVP 后优先补齐

- Goal 与 Work 关联、基础进度追踪。
- 主动 Follow-up 和可配置通知。
- Scheduled Routine。
- 更完整的 Agent 创建、测试、Version 和管理体验。
- Space 回收站、版本恢复、配额和协作提示。
- Skill 从 Work 中沉淀和组织内共享。
- Personal Memory 及用户控制。
- 更完善的 Approval Policy、Activity Log 和企业治理。
- Usage / Cost 用户可视化。
- 更完整的 Evaluation 和 Agent 质量回归。
- 外部 Event Trigger / Webhook。

### C. 长期演进

- 高级事件驱动 Automation 和复杂 Monitoring。
- Artifact / Deliverables 工作台。
- Working Copy、Change Set、Diff / Merge 和实时协同编辑。
- 高级 DAG、Multi-Agent Team 和复杂协作模式。
- Skill / Agent / Connector Marketplace。
- 多种 Sandbox / Workspace Provider。
- 丰富多模态、语音、桌面端和移动端体验。
- 企业级高级策略、审计、合规和成本治理。
- 完整商业订阅、计费和企业部署管理。

## 7. 当前明确不应混淆的事项

1. **有旧代码不等于符合新模型。** 需要检查旧 Workflow、Task、Session、Workspace、Artifact 等实现是否与当前产品边界一致。
2. **有设计文档不等于已实现。** 产品战略和领域模型描述的是目标，不是代码验收报告。
3. **Deferred 不等于不做。** Artifact 工作台、高级 DAG、Marketplace、并发合并等保留长期方向。
4. **后台 Shell Process 不等于后台 Agent Execution 或 Background Work。**
5. **Space 文件管理不等于 Artifact 交付工作台。**
6. **Skill 不自动授予 Tool / Connector 权限。**
7. **Agent 可见或已绑定不等于有权调用。**
8. **Project 关联不等于共享 Conversation 历史或 Work 执行状态。**
9. **Execution 成功不自动代表 Work 验收完成。**
10. **Agent 声称完成不等于结果已验证。**

## 8. 后续代码实现盘点方法

建议另做一次独立的代码映射审查，不要在本清单中凭推测填写“已实现”。

每个 GAP 至少记录：

| 字段 | 说明 |
|---|---|
| Product Capability | 用户可感知的能力 |
| Product Decision | Confirmed / Proposed / Open / Deferred |
| Backend | API、Service、Model、Worker 的代码位置 |
| Frontend | 页面、组件、交互入口 |
| Runtime | Execution、Queue、Sandbox、权限等支撑 |
| Tests | 单元、集成、端到端测试 |
| Implementation Status | Implemented / Partial / Legacy / Not Implemented / Not Audited |
| Gap | 当前实现与目标行为的差异 |
| Migration | 复用、适配、重构、替换或新增 |
| Acceptance | 用户可验证的完成标准 |

代码审查建议按以下顺序开展：

1. 确认目标分支和 HEAD，建立可复现的代码基线。
2. 从产品主流程追踪前端入口到 API、Service、Model、Worker 和 Runtime。
3. 检查权限是否在服务端和执行边界真正生效，而不是只有 UI 控制。
4. 检查持久化、失败恢复、多节点行为和外部副作用。
5. 检查测试是否覆盖正常、异常、中断、重试和权限变化。
6. 将旧实现标记为可复用、需适配、需重构或废弃。
7. 最终形成 MVP 实施清单和迁移顺序。

## 9. 待确认问题

1. Goal 是否进入 MVP，还是先用 Work 和轻量用户目标满足需求？
2. MVP 是否必须支持最基础的 Scheduled Routine？
3. 主动 Follow-up 是否进入 MVP，默认允许到什么程度？
4. Personal Memory 是否继续明确排除在 MVP 外？
5. MVP 的 Search 是否只覆盖 Space 文件，还是也覆盖 Conversation / Project Knowledge？
6. 首期 Organization / Team / Membership 需要支持到什么程度？
7. MVP 是否需要用户可见的 Usage / Cost 页面，还是先保证底层计量？
8. 模型 Provider 管理是平台管理员配置，还是用户/组织可自行配置？
9. 产品首期是否需要公开注册、订阅计费和企业自助开通？
10. 哪些多模态能力必须在 MVP 支持，语音和移动端是否暂缓？
11. 文件回收站、历史版本和恢复能力的 MVP 最低要求是什么？
12. 对外 API、Webhook 和 Connector 的最低开放边界是什么？

## 10. 维护规则

- 本文是缺口总清单，不替代各领域的详细设计文档。
- 用户确认的决策写入 Decision Log，并更新对应领域文档。
- 代码实现状态必须基于指定分支的代码和测试证据更新。
- 不确定项保留 Open，不为了让清单看起来完整而擅自决策。
- 每个能力进入 MVP 前，必须有用户流程、权限边界、异常行为和验收标准。
- 每个能力明确 Deferred 时，记录暂缓原因和重新评估条件。
