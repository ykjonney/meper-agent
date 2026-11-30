# 后台执行与强制取消规则

> 状态：**产品设计已确认（基于实际执行链路审查）**
>
> 本文定义 Agent 执行过程中启动的后台操作如何运行、结束和取消。它是产品行为约定，不代表当前代码已经完整实现。

## 1. 核心原则

后台执行是 Agent 执行操作的一种方式，不意味着操作必须和启动它的 Agent Execution 同时结束。

需要严格区分两种情况：

- **Execution 正常结束**：已经启动的后台任务可以继续运行。Agent 本轮结束不等于要求所有后台操作停止。
- **用户强制停止 Agent**：停止当前 Execution，并尽可能停止该 Execution 正在控制的所有执行活动，包括它启动的后台 Shell 命令、后台工具任务和 SubAgent/子执行。

不需要让 Agent 在启动后台任务时额外选择“临时任务”或“独立任务”模式。Runtime 根据执行来源和执行关系管理取消范围。

## 2. 从真实执行场景看行为

### 2.1 后台任务启动后，Agent 继续执行

例如 Agent 启动依赖安装：

1. Agent 调用后台 Shell，Runtime 启动命令并返回任务标识。
2. Agent 可以继续执行不依赖安装结果的工作，也可以查询或等待安装结果。
3. Agent 本轮正常结束时，安装命令继续运行。
4. 后台任务结束后，Runtime 保存最终状态和结果，并向原 Conversation 投递完成事件。
5. Runtime 不因完成事件自动启动新的 Agent Execution。当前仍有 Agent Execution 时，事件可以交给当前执行处理；否则保留，供后续交流或 Work 协调逻辑读取。

后台任务是否需要结果，由 Agent 根据后续工作依赖决定；后台运行不代表忽略结果。

### 2.2 用户在 Agent 执行期间点击停止

例如 Agent 正在安装依赖，同时启动了一个后台测试：

1. Runtime 收到用户停止指令，立即发出取消信号。
2. 当前 Agent Execution 停止，不等待 Agent 主动配合。
3. 当前 Execution 启动或派生的后台命令、子 Agent 和其他仍在运行的执行活动都进入取消流程。
4. Runtime 尽可能终止底层进程、工具调用和子执行。
5. 已经完成的操作保留完成事实；已发出的外部请求无法撤销时，记录实际状态，无法确认的标记为 UNKNOWN。
6. 当前 Execution 终止后，Work 保留已有进度，不因停止一次 Execution 自动取消。

用户停止 Agent 的含义是停止当前执行控制范围内的操作，而不是只停止模型生成。

### 2.3 后台任务已经独立运行，之后用户再停止 Agent

如果启动后台任务的 Execution 已经正常结束，后台任务按既定规则继续运行。后续另一次 Agent Execution 的停止，不应误伤前一轮遗留的后台任务或其他 Work。

用户需要停止这类仍在运行的后台任务时，应针对该任务执行取消操作。该取消仍由 Runtime 完成，并反馈实际结果。

这不需要复杂的任务所有权转移或订阅者模型，只需要能够识别任务及其当前状态。

### 2.4 操作已经发出，停止发生在返回之前

例如支付、发送邮件、发布内容或其他有外部副作用的请求：

- 如果请求尚未发出，可以确认未执行并停止。
- 如果请求已经发出，尽力取消正在进行的请求。
- 如果外部系统无法撤销，不能声称操作已取消。
- 如果没有取得最终响应，且无法判断外部操作是否已经发生，记录 UNKNOWN；后续先核实状态，不得盲目重复执行。
- 已经取得正常工具结果的调用保留 COMPLETED 事实，即使业务结果表达失败，也不能因为用户停止而改写成 CANCELLED。

停止 Agent 只阻止后续执行，不回滚已经发生的外部事实。

## 3. 取消范围

取消范围以**被停止的 Execution 及其派生执行活动**为边界：

- 当前 Agent Execution。
- 当前 Execution 启动的后台 Shell/工具任务。
- 当前 Execution 委派或启动的 SubAgent/子执行。
- 上述执行活动正在等待或运行的可取消工具调用。

不应取消：

- 同一 Conversation 中另一个独立 Work 的 Execution。
- 其他 Conversation 的执行。
- 已经完成的操作和产物。
- 已经脱离原 Execution 生命周期、按正常结束规则继续运行的后台任务；这类任务由用户单独取消。

取消一个 Execution 不等于取消 Work。Work 仍保持 Active，用户之后可以要求继续，由新的 Execution 根据已有进度重新判断下一步。

## 4. 取消过程与结果

用户停止必须立即触发取消，不等待 Agent、工具或 SubAgent 主动确认。Runtime 尽可能终止底层活动，并记录取消请求及最终可确认结果。

后台任务的状态至少需要表达：

- RUNNING：仍在运行。
- CANCELLING：Runtime 已请求取消，尚未确认停止。
- CANCELLED：已确认任务停止。
- COMPLETED：任务已经完成；取消请求不能覆盖完成事实。
- FAILED：任务以失败结束。
- UNKNOWN：无法确认任务最终状态。

CANCELLING 可以是内部过渡状态，不要求作为独立的用户操作流程。

如果底层进程或远端操作无法被终止，Runtime 不得仅因为发出了取消请求就把任务标记为 CANCELLED。应保留 UNKNOWN 或其他能够准确表达实际结果的状态，并将情况提供给后续 Agent。

## 5. 当前实现审查

审查分支：`feature/execution-model`。

### 5.1 Sandbox 后台 Shell

相关代码：

- `backend/packages/harness/src/agent_flow_harness/sandbox/tools.py`
- `backend/packages/harness/src/agent_flow_harness/sandbox/bg_tasks.py`

现状：

- `bash(run_in_background=true)` 使用 `nohup` 在容器中启动命令，立即返回任务 ID。
- 任务日志、PID、启动时间和退出码保存在 Workspace 的 `.af_bg` 目录。
- `bash_output` 可以查询状态、读取增量输出和等待任务结束。
- 任务记录没有与启动它的 Execution 建立可用于取消传播的关联。
- 当前没有独立的后台任务停止工具或 Runtime 取消入口；现有文档建议 Agent 通过 Shell kill PID。
- 软超时主要在 `bash_output` 查询时检查，不是可靠的独立监控。
- 目前按 PID 终止不足以保证命令启动的整个进程树都停止。

结论：当前实现支持后台启动和结果查询，但不满足“用户停止 Agent 时停止该 Execution 启动的全部后台操作”。

### 5.2 Agent/Workflow 后台 Task

相关代码：

- `backend/app/workers/tasks/agent_task_runner.py`
- `backend/app/workers/tasks/workflow_execution.py`
- `backend/app/services/task_service.py`
- `backend/app/api/v1/tasks.py`

现状：

- Agent Task 通过 `cancel_checker` 在 REACT 循环边界检查 Task 是否已取消。
- Task 取消会更新数据库状态，并尝试通过 Celery revoke 终止 Worker。
- Workflow Engine 也会检查 Task 状态，并有取消检查点。
- `Task` 有 `parent_task_id` 等父子关系字段，但当前取消指定 Task 的路径主要撤销该 Task 对应的 Worker，没有看到对子 Task 的统一级联取消。

结论：单个 Task 已有取消基础设施，但若它是某个 Agent Execution 派生出来的子执行，还需要把取消信号传播到整个派生执行范围。

### 5.3 普通工具调用与阻塞操作

相关代码：

- `backend/packages/harness/src/agent_flow_harness/graph/nodes/tool_wrapper.py`
- `backend/packages/harness/src/agent_flow_harness/sandbox/tools.py`

现状：

- Tool Wrapper 对 GraphBubbleUp 控制流单独处理；普通异常转为 ToolMessage。
- 用户取消通过执行取消信号传播，不应被包装成普通工具错误。
- Sandbox 同步调用使用 `asyncio.to_thread`。取消等待它的协程，并不必然终止已经在线程中运行的底层阻塞调用。

结论：需要保证 Runtime 取消不止作用于 Agent 协程，还能尽可能终止底层工具执行。对不可中断的外部调用则记录实际状态，不能假设已经停止。

## 6. 后续实现要求

产品规则已经明确，后续实现至少需要满足：

1. 后台任务记录能够追溯启动它的 Execution；子 Agent/子执行能够追溯其派生来源。
2. 用户停止 Execution 时，Runtime 根据执行关系向其派生执行活动传播取消。
3. 后台 Shell 支持由 Runtime 取消，并尽可能终止完整进程树，而不依赖 Agent 再调用 Shell kill。
4. Agent/Workflow Task 的取消可以覆盖当前执行范围内的子执行。
5. 普通工具调用取消时，尽可能终止底层执行；无法确认时保留 UNKNOWN 等真实状态。
6. Execution 正常结束不触发上述取消传播；后台任务继续运行。
7. 取消请求与最终取消结果分开记录，不能把“已请求取消”直接当成“已停止”。
8. 不因取消 Execution 而取消 Work，也不影响其他独立 Work。

## 7. MVP 不做的复杂机制

- 不增加后台任务的“临时/独立”运行模式供 Agent 选择。
- 不增加复杂的任务订阅者、消费者或所有权转移模型。
- 不要求 Work 与后台任务一对一绑定。
- 不因为后台任务完成事件自动启动新的 Agent Execution。
- 不尝试回滚已经完成的外部操作。

核心只保留：**执行来源可追溯、正常结束与强制停止语义不同、强制停止传播到当前执行派生的全部活动、结果如实记录。**
