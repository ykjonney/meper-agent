# Product Design

> 本目录记录 Agent Flow 下一阶段的产品战略、领域模型与产品架构设计。
>
> 当前状态：**设计进行中**。本文档集描述目标产品方向，不代表所有能力已经在当前代码中实现。

## 文档导航

| 文档 | 内容 | 状态 |
|---|---|---|
| [产品战略基线](./product-strategy.md) | 产品定位、核心用户价值、产品边界、核心闭环、MVP 与演进原则 | Baseline |
| [架构决策记录](./decision-log.md) | 已确认的产品与领域设计决策、理由和待决问题 | Living document |
| [领域模型总览](./domain-model.md) | Organization、Project、Space、Work、Agent、Execution 等跨领域关系 | Product Domain Baseline |
| [Space / Workspace / Storage 设计](./space-workspace-storage-design.md) | Personal / Project Space、Workspace、Storage、Sandbox、多节点与 MVP 并发策略 | Product / Architecture Baseline |
| [Collaboration History & Agent Context](./collaboration-history-context-design.md) | 原始协作历史、Channel Summary、Project Memory、Agent 上下文组合与回溯 | Product proposal |
| [Agent Domain](./agent-domain.md) | Agent 身份、所有权、版本、能力、记忆、参与、委派绑定与治理 | Design baseline |
| [Work / Task Domain](./plan-domain.md) | Work、必要 Task、Todo、验收与 Execution 的业务边界 | Product Domain Baseline |
| [Advanced Plan Runtime Proposal](./plan-runtime-integration.md) | 旧版 Task Revision / Attempt、Coordinator、Outbox 与复杂恢复 | Deferred / Historical Proposal |
| [Execution ↔ Plan Gap Analysis](./execution-plan-gap-analysis.md) | 旧版 Plan Runtime 方案下的代码复用与迁移风险 | Historical Review / Re-evaluate |
| [Advanced Plan Persistence](./plan-persistence-transaction-design.md) | 多层 Plan 对象的持久化、事务和 Outbox / Inbox | Deferred / Re-evaluate |
| Conversation & Collaboration Domain | Conversation、Message、Proposal、Decision、Membership | Planned |
| Work & Workflow Domain | Work、Task、必要交互和 Workflow/DAG | Product Baseline / Evolving |
| Artifact / Delivery Domain | 未来成果发布、版本、审阅与交付能力（非 MVP 文件系统前提） | Deferred / Planned |
| [产品差距与待决议题](./product-gap-analysis.md) | 竞品观察、未决产品能力与阶段候选（不是已批准 MVP 范围） | Discussion Backlog |
| [产品功能缺口与建设状态清单](./product-feature-gap-inventory.md) | 全产品功能盘点、设计成熟度、待补齐能力与后续代码核查方法 | Working Inventory / Discussion Backlog |
| [Automation / Routine 与统一 Event System](./automation-event-system-design.md) | Routine 配置体验、Trigger、Connection、统一事件接入/路由、Routine Run 与 Bot 主动服务 | Product / Architecture Proposal |
| [后台 Agent Execution](./background-agent-execution.md) | 后台 Agent Execution 与 Background Work 的产品行为 | Product Design |
| [后台执行与取消](./background-execution-and-cancellation.md) | Execution 中断、后台化、取消与 Work 生命周期 | Product Design |
| MVP 规格 | 用户流程、功能范围、验收标准与实施切分 | Planned |

## 当前基线说明

2026-12-03 起，Work / Task 的产品边界以 [Work / Task Domain](./plan-domain.md) 为准；后台 Agent Execution 与 Sandbox 后台 Shell Process 是不同概念。Sandbox 后台进程的技术草案位于 [docs/sandbox-background-processes.md](../sandbox-background-processes.md)。

2026-12-03 起，Automation / Routine 采用 Routine-first 的产品模型：用户管理完整的 Routine，在其中配置一个或多个 Trigger；统一 Event System 负责事件接入与路由。Routine 属于 User / Organization，Bot 是执行者；修改只影响后续触发，已经开始的 Run 继续执行。MVP 范围和技术选型仍待评审。\n\n2026-12-03 起，Personal Space / Project Space 作为用户可见的长期文件空间；Space、Workspace、Storage 与 Sandbox 的职责以 [Space / Workspace / Storage 设计](./space-workspace-storage-design.md) 为准。此前以 Artifact、Working Copy、Change Set 为 MVP 文件主模型的文档已调整为历史方案或未来增强能力。

## 设计状态约定

- **Confirmed**：已由产品决策明确确认。
- **Proposed**：当前推荐方案，仍需进一步评审。
- **Open**：尚未决策，不能作为实现约束。
- **Deferred**：明确暂缓到后续阶段，不代表产品不做。
- **Out of Scope**：明确不属于产品目标。

## 设计与实现的关系

1. 本目录描述目标产品和目标领域模型；现有代码与历史文档描述当前实现或此前阶段的设计。
2. 目标设计与现有实现不一致时，必须明确记录迁移关系，不得把目标设计误写成现状。
3. 领域模型优先表达稳定业务概念；技术实现细节放入对应架构文档。
4. 每批设计完成后更新本文档导航和决策记录，并以独立、可审查的提交进入约定开发分支。
5. 任何重要决策变更都应更新原决策状态和理由，不通过悄悄覆盖旧结论来改变设计。

## 推荐阅读顺序

1. [产品战略基线](./product-strategy.md)
2. [架构决策记录](./decision-log.md)
3. [Collaboration History & Agent Context](./collaboration-history-context-design.md)
4. [Agent Domain](./agent-domain.md)
5. [Space / Workspace / Storage 设计](./space-workspace-storage-design.md)
6. [领域模型总览](./domain-model.md)
7. [Plan Domain](./plan-domain.md)
8. [Plan Runtime Integration & Recovery Protocol](./plan-runtime-integration.md)
9. [Execution Domain ↔ Plan Runtime Gap Analysis](./execution-plan-gap-analysis.md)
10. [Plan Persistence & Transaction Design](./plan-persistence-transaction-design.md)
11. 各领域详细设计
12. MVP 规格与实施路线图
