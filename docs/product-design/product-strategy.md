# 产品战略基线

## 1. 产品定位

产品面向个人与企业场景，提供可持续工作的 Bot。Bot 不只是问答机器人，也不是需要用户理解和管理的一组 Agent 对象；它是用户能够对话、委托工作、接收结果并持续协作的工作主体。

核心方向：**Single Chat Interface, Separated Execution, Unified Bot Identity**。

- 一个 Bot 对用户只呈现一个 Main Chat。
- 简单交流在 Main Context 中直接完成。
- 复杂、耗时任务由同一个 Bot Runtime 在后台 Context 中执行。
- 后台执行不创建第二个用户可见 Bot 或 Chat。
- Bot 可以在内部规划、调用工具或委派 Subagent；这些是执行能力，不是新的用户级产品主体。

## 2. 核心产品对象

- **Bot**：用户交互和工作的主体，有 Personal / Organization 两种 Owner Scope。
- **Main Chat / Main Context**：Bot 唯一的主交互入口和默认对话上下文。
- **Work**：需要持续推进的目标、约束和完成标准，由 Bot 执行。
- **Execution**：一次实际运行过程，可交互执行或后台执行。
- **Routine**：由 User 或 Organization 管理、由 Bot 执行的持续自动化职责。
- **Space**：用户可见的长期文件空间，包含 Personal Space 与 Project Space。
- **Sandbox**：执行时使用的隔离环境，不承担长期文件持久化。

## 3. 核心体验

1. 用户只需要知道自己正在和哪个 Bot 工作，不需要理解 Agent、Subagent、Runtime Instance 等内部执行结构。
2. 普通对话保持轻量，不把每条消息都变成 Work。
3. Bot 能把复杂任务转为持续 Work，在后台继续推进，并在主聊天中呈现必要进展、阻塞事项和最终结果。
4. 用户可以继续与 Bot 交流，也可以查询 Bot 最近做过什么、当前任务进度和历史结果。
5. Bot 能访问授权范围内的文件与外部工具；Project 和 Organization 协作必须有清晰的信息边界。
6. Routine 让 Bot 能响应时间计划和外部事件，而不是只等待用户发消息。

## 4. 企业与个人模型

- Personal Bot 归属于 User。
- Organization Bot 归属于 Organization，不依赖某个员工账号长期存在。
- 两种 Bot 的基础能力相同，差异来自 Owner Scope、授权范围和协作治理。
- Bot 可以参与多个 Project；Project 使用 Bot，但不拥有 Bot。
- Bot 在资源访问上代表对应 User / Organization 工作，遵循该主体实际拥有或获授的权限。
- Bot-to-Bot 委派不转移发送方权限；接收 Bot 按自身授权范围工作。

## 5. MVP 原则

MVP 优先打通一个可靠闭环：

- 创建/使用 Bot，并通过唯一 Main Chat 交互。
- 简单请求直接响应，复杂请求创建 Work 并在后台持续执行。
- 用户能查看 Work 状态、进展、结果，并在必要时继续处理。
- Bot 能在授权范围内读写 Personal / Project Space。
- 支持基本 Organization / Project 协作边界。
- 支持基础 Routine 与 Event Trigger。
- 执行记录、消息来源和关键操作可追溯。

不把以下内容作为 MVP 前置条件：复杂 DAG 工作流、Agent Team 产品、动态 Agent Discovery、独立 Attempt / Revision / Coordinator 模型、Artifact 工作台、Marketplace、多种 Sandbox Provider。

## 6. 产品设计约束

- **Bot 是唯一用户级工作身份**：Agent 是 Bot Runtime 的执行能力，不是另一个可管理身份。
- **Context 是执行与信息边界**：Main、Background、Routine、Group 等 Context 可分离，但不产生新的 Bot 身份。
- **Work 不执行**：Work 只描述目标和约束，必须由 Bot Runtime 执行。
- **Execution 不等于 Work**：一次 Execution 结束不意味着 Work 完成。
- **Space 不等于 Sandbox**：Space 持久化，Sandbox 可销毁重建。
- **消息不等于任务**：Bot 收到消息后自行判断是否需要创建 Work。
- **授权不随委派传递**：Bot B 不因 Bot A 委派而获得 A 的资源权限。

## 7. 演进原则

保留未来多 Bot 协作、复杂 Workflow、更多 Trigger、Skills / Tools / Connectors、企业治理和多模态交互的扩展空间，但不提前将这些扩展抽象成 MVP 必须维护的独立领域对象。
