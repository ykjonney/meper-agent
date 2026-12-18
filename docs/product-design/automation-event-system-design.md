# Routine 与统一 Event System

## 1. 目标

Routine 让 Bot 能按计划或外部事件主动承担持续职责。用户配置目标与触发条件，Bot 在每次触发后自主理解事件、规划和执行；MVP 不要求把所有 Routine 固化为 DAG。

## 2. 领域对象

- **Connection**：用户或组织与外部 Provider 的授权连接。
- **Event Subscription**：从 Provider 接收事件的订阅配置。
- **Event**：接入并规范化后的外部事实/信号。
- **Trigger**：Routine 的触发条件，可为 Schedule、Event 或其他受支持条件。
- **Routine**：User / Organization 管理的自动化职责，配置目标、触发器和执行 Bot。
- **Routine Run**：一次触发后的运行实例，具有独立 Context。

Event System 负责事件接入、持久化、规范化、去重和路由；Bot Runtime 负责理解事件、决定行动并执行。

## 3. 归属与执行

- Routine 属于 User 或 Organization，Bot 是执行者。
- Routine Run 使用独立 Routine Context，不进入 Bot Main Context。
- 每次事件触发创建并调度 Run；事件不必然创建 Work。
- 如果运行需要持续推进的 Work，该 Work 归属于创建它的 Routine Context。
- Run、Work、Execution 是不同层次：Run 是触发实例，Work 是持续目标，Execution 是一次运行。

## 4. Trigger 规则

- 一个 Routine 可以有多个 Trigger。
- 默认采用 OR：任一 Trigger 命中即可触发。
- 支持的 Trigger 类型由具体 Provider 与产品阶段决定。
- 同一 Provider Event ID 的重复投递应去重；不同 Event ID 不应仅因内容相似就自动合并。
- 事件是触发信号，不保证仍代表 Provider 当前状态。执行重要操作前应重新读取 Provider 最新状态。

## 5. 生命周期与配置变更

- Routine 至少需要 Draft、Active、Paused、Archived 等可理解状态。
- Pause 会取消尚未开始的 Run；已经开始的 Run 继续执行。
- Routine 配置修改只影响后续触发，不回溯修改已开始的 Run。
- 不引入配置 Revision 作为 MVP 必需概念。
- Run 开始前应检查 Routine 当前状态、触发有效性和当前授权；执行中仍需遵循实际资源授权。

## 6. 失败语义

- AI 正常识别出问题并给出结果，是业务结果，不等于技术 Failed。
- Provider、网络、认证、队列或 Runtime 故障导致无法完成处理，才属于技术失败。
- 失败记录应能区分可重试与不可重试原因。
- 事件重复投递、Run 重试和外部副作用幂等需要一致处理。

## 7. MVP 边界

优先支持一个明确 Provider 场景和基础 Schedule / Event Trigger 闭环；Provider 首批范围、并发、重试和事件投递基础设施仍待确定。不要将旧版复杂 Automation Revision / Execution Config Snapshot 模型当作已确认要求。

## 8. 未决事项

Provider 首批范围、Connection 归属与共享、同一 Routine 多 Trigger 的去重策略、Run 并发与重试、事件保留和失败恢复，统一见 [未解决问题](./open-questions.md)。
