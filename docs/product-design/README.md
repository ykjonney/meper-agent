# 产品设计基线

> 本目录描述目标产品设计，不代表当前代码已经实现。当前方向：**Single Chat Interface, Separated Execution, Unified Bot Identity**。

## 当前有效文档

| 文档 | 负责定义 |
|---|---|
| [产品战略](./product-strategy.md) | 产品定位、核心体验、MVP 原则 |
| [决策记录](./decision-log.md) | 已确认的产品与领域决策 |
| [领域模型](./domain-model.md) | Bot、Context、Message、Work、Execution、Routine、Space 的关系 |
| [Work 与 Task](./plan-domain.md) | Work 的语义、归属、生命周期及必要的 Task |
| [后台执行](./background-agent-execution.md) | Main Context、Background Context 与后台执行 |
| [异常恢复与用户介入](./agent-error-recovery-and-user-intervention.md) | Bot 执行异常、自主恢复与用户介入原则 |
| [Tool / MCP 异常处理](./tool-execution-error-handling.md) | 工具正常返回、执行异常与结果未知的语义 |
| [协作历史与 Memory](./collaboration-history-context-design.md) | 消息历史、上下文构建、Bot Memory、Project Memory |
| [Routine 与 Event](./automation-event-system-design.md) | 外部事件、Trigger、Routine、Run |
| [Space / Workspace / Storage](./space-workspace-storage-design.md) | 持久化空间、访问接口、Sandbox 与并发 |
| [未解决问题](./open-questions.md) | 所有尚未决策的问题，单独维护 |

## 状态约定

- **Confirmed**：用户已明确确认，可作为设计约束。
- **Proposed**：当前建议，尚未确认。
- **Open**：尚无结论，统一收录在待决清单。
- **Deferred**：明确暂缓，不阻塞当前阶段。
- **Superseded**：已被新决策替代，不再作为当前方案。

## 维护规则

1. 同一概念只在一个文档中定义；其他文档引用，不复制另一套定义。
2. 新决策先更新决策记录，再同步受影响的领域文档。
3. 不保留与当前基线冲突的旧方案作为并列选项；历史只保留必要的简短说明。
4. 产品设计与代码现状分开描述。没有基于目标分支代码和测试的证据，不标注为已实现。
5. MVP、Deferred 和长期方向必须区分；进入缺口清单不代表自动纳入 MVP。

## 阅读顺序

产品战略 → 决策记录 → 领域模型 → Work 与 Task / 后台执行 → 异常恢复 → 协作历史与 Memory → Routine 与 Event → Space / Workspace / Storage → 未解决问题。
