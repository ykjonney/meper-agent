# Sandbox 后台进程设计（Bash Background Process）

> 状态：**技术方案草案 / Deferred**。
>
> 本文只讨论 Sandbox 内普通 Shell 进程的后台运行能力，例如依赖安装、构建、测试和开发服务。它不是产品层 Background Work 或 Background Agent Execution 的定义，也不负责 Work 生命周期。
>
> 产品行为与概念边界以 `docs/product-design/background-agent-execution.md` 和 `docs/product-design/background-execution-and-cancellation.md` 为准。本文中的工具名称、注册表和容器清扫方案均为待验证实现建议，不视为已批准的 MVP 技术选型。

## 1. 概念边界

| 概念 | 含义 | 生命周期归属 |
|---|---|---|
| Background Shell Process | Sandbox 内脱离当前工具调用继续运行的操作系统进程 | Sandbox / Process Supervisor |
| Background Agent Execution | 不占用当前交互执行过程的独立 Agent 运行 | Execution Runtime |
| Background Work | Agent 在后台持续推进的业务 Work | Work + Owner Conversation + Execution |
| Work Task | Work 中可选的业务工作项 | Work |

启动一个后台 Shell Process 不会自动创建 Work，也不会自动创建新的 Agent Execution。后台 Work 可以启动、查询和停止 Shell Process，但两者必须分别管理状态和生命周期。

本文不定义：
- Work 创建、转后台、暂停、恢复、取消和完成规则。
- Agent Execution 的调度、授权、进度展示和恢复协议。
- Agent Delegation / Subagent 的业务语义。
- 用户主动通知策略。

## 2. 适用场景

适合后台运行：
- 依赖安装、编译、测试、代码生成等有限时长操作。
- 用户明确要求持续运行的开发服务器或其他 Sandbox 内服务（其生命周期策略需单独配置）。
- 当前工具调用无需等待进程完成，但 Agent 后续可能查询结果的操作。

不应仅因为命令使用了 shell 的 `&` 或 `nohup`，就把它提升为产品层后台任务。是否继续运行、是否允许 Sandbox 回收、是否需要持久化结果，必须由 Sandbox 资源策略决定。

## 3. 工具接口候选

可考虑提供以下最小工具能力，具体名称和参数待实现阶段结合现有 Tool API 验证：

- 启动进程：执行命令并选择是否后台运行。
- 查询进程：返回运行状态、退出码和增量输出。
- 停止进程：发送受控终止信号，并在必要时升级处理。
- 列出进程：发现当前 Sandbox 中由平台管理的后台进程。

不建议把 PID 直接暴露为唯一控制凭证。应使用平台生成的 process ID，并在服务端绑定 Sandbox ID、进程身份、创建时间和所有者，降低 PID 重用及越权控制风险。

## 4. 状态与结果

建议至少区分：
- `STARTING`：启动请求已接受，尚未确认进程存活。
- `RUNNING`：进程已确认运行。
- `SUCCEEDED`：进程正常退出且退出码为 0。
- `FAILED`：进程已退出且退出码非 0，或启动失败。
- `STOPPING`：正在执行停止操作。
- `STOPPED`：进程已确认终止。
- `UNKNOWN`：Sandbox 不可达或状态无法确认。

工具调用中断、Worker 崩溃或 Sandbox 暂时不可达，不代表进程已终止。结果未知时应查询实际状态，不能盲目重复启动可能产生副作用的命令。

进程退出状态与 Agent Execution / Work 状态相互独立。进程成功退出不代表 Work 已完成；Work 被取消也不保证外部进程已经终止，Runtime 必须通过 Sandbox 控制面确认或记录 UNKNOWN。

## 5. 注册与持久化

旧方案曾建议把 `registry.json`、PID 和日志写入 Workspace，以跨 turn / run 查询进程。该方案存在多节点并发写、Sandbox 重建、PID 重用、注册表损坏和清理竞态等问题，不能直接作为当前架构结论。

推荐后续验证的方向：
- 进程注册信息由 Sandbox / Process Supervisor 管理，并持久化到平台控制面。
- 标准输出和错误输出可写入受控日志存储或 Space 中明确授权的结果目录。
- Workspace / Space 只保存用户需要长期保留的文件结果，不作为进程运行状态的唯一事实源。
- Sandbox 重新创建后，旧进程记录应明确标记为终止、丢失或 UNKNOWN，不得假设进程可跨 Sandbox 存活。
- 多 Worker 环境下，进程操作必须校验 Sandbox 所有权和 generation，避免旧 Worker 对新 Sandbox 执行停止或清理。

## 6. Sandbox 生命周期与清理

后台进程不能无限期阻止 Sandbox 回收。需要区分：
- 允许存活的最大时长。
- Sandbox 空闲回收策略。
- 进程是否声明为需要持续运行的服务。
- 用户离开 Conversation 后进程是否继续运行。
- Sandbox 被删除、隔离或故障时进程的最终状态。

具体超时值、进程组终止策略、容器清理豁免、日志 TTL 和服务常驻策略均待 Sandbox 生命周期设计确定，不在本文预先定稿。

## 7. 待验证事项

1. 当前 Sandbox Provider 是否支持稳定的进程组管理和可靠的退出码查询？
2. Process Supervisor 应位于 Worker、Sandbox Controller 还是独立服务？
3. 进程注册状态如何与 Sandbox generation / fencing 绑定？
4. 是否需要跨 Sandbox 恢复进程？通常不应假设可以恢复操作系统进程本身。
5. 用户是否需要在 Space 文件界面看到进程日志，还是只在 Execution 详情中查看？
6. 对开发服务器等常驻进程，产品是否需要独立的 Sandbox Session / Service 生命周期？

在这些问题得到验证前，旧方案中的 `nohup` + Workspace 注册表 + 容器清扫豁免只能作为历史实验思路，不应直接进入 MVP 实施清单。
