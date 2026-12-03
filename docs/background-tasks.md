# 后台任务设计文档迁移说明

> 本文已被拆分，不再作为后台能力的权威设计，也不应直接作为 MVP 实施依据。

原文混用了 Sandbox 内后台 Shell Process、Background Agent Execution 和产品层 Background Work 三种不同概念。为避免继续传播错误边界：

- Sandbox 内普通进程设计迁移至 [Sandbox Background Process](./sandbox-background-processes.md)。
- 后台 Agent Execution / Background Work 的产品语义以 [Background Agent Execution](./product-design/background-agent-execution.md) 和 [Background Execution & Cancellation](./product-design/background-execution-and-cancellation.md) 为准。
- 原文中的 `nohup`、Workspace 注册表、PID 探活、容器清扫豁免和超时参数均为历史技术提案，尚未验证，不构成当前实现要求。

原始设计内容不再保留在此文件，避免旧方案继续被误认为已定稿。
