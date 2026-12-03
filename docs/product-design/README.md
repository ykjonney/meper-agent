# Product Design

> 本目录记录 Agent Flow 下一阶段的产品战略、领域模型与产品架构设计。
>
> 当前状态：**设计进行中**。本文档集描述目标产品方向，不代表所有能力已经在当前代码中实现。

## 文档导航

| 文档 | 内容 | 状态 |
|---|---|---|
| [产品战略基线](./product-strategy.md) | 产品定位、核心用户价值、产品边界、核心闭环、MVP 与演进原则 | Baseline |
| [架构决策记录](./decision-log.md) | 已确认的产品与领域设计决策、理由和待决问题 | Living document |
| [领域模型总览](./domain-model.md) | Organization、Project、Space、Work、Agent、Execution 等跨领域关系 | Design baseline（部分旧模型待校准） |
| [Space / Workspace / Storage 设计](./space-workspace-storage-design.md) | Personal / Project Space、Workspace、Storage、Sandbox、多节点与 MVP 并发策略 | Product / Architecture Baseline |
| [Collaboration History & Agent Context](./collaboration-history-context-design.md) | 原始协作历史、Channel Summary、Project Memory、Agent 上下文组合与回溯 | Product proposal |
| [Agent Domain](./agent-domain.md) | Agent 身份、所有权、版本、能力、记忆、参与、委派绑定与治理 | Design baseline |
| [Plan Domain](./plan-domain.md) | Work Plan、Plan Version、Milestone、Task、Verification、Replanning 与 Agent Local Plan | Proposed |
| [Plan Runtime Integration](./plan-runtime-integration.md) | Task Revision、Task Attempt、Coordinator、Execution 集成、事件一致性与 Recovery 协议 | Proposed |
| [Execution ↔ Plan Gap Analysis](./execution-plan-gap-analysis.md) | 现有 Execution 基础设施复用边界、旧 Task 迁移风险与 Plan Runtime 实施顺序 | Review |
| [Plan Persistence & Transaction Design](./plan-persistence-transaction-design.md) | MongoDB Collection、事务边界、Plan Version 激活、Outbox / Inbox 与并发控制 | Proposed |
| Conversation & Collaboration Domain | Conversation、Message、Proposal、Decision、Membership | Planned |
| Work & Workflow Domain | Work、Assignment、Work Run、Interaction、Workflow/DAG | Planned |
| Artifact / Delivery Domain | 未来成果发布、版本、审阅与交付能力（非 MVP 文件系统前提） | Deferred / Planned |
| Space / Workspace / Storage | Personal Space、Project Space、挂载、持久化存储和 Sandbox 访问 | Baseline（详见专项设计） |
| MVP 规格 | 用户流程、功能范围、验收标准与实施切分 | Planned |

## 当前基线说明

2026-12-03 起，Personal Space / Project Space 作为用户可见的长期文件空间；Space、Workspace、Storage 与 Sandbox 的职责以 [Space / Workspace / Storage 设计](./space-workspace-storage-design.md) 为准。此前以 Artifact、Working Copy、Change Set 为 MVP 文件主模型的文档已调整为历史方案或未来增强能力。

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
