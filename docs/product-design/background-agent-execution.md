# 后台 Agent Execution 与上下文交接

> 状态：**产品设计方案（已确认原则 + 待后续细化）**
>
> 本文讨论 Agent 执行过程如何脱离当前交互继续运行，以及不同 Execution 之间如何交接必要上下文。本文不讨论 Sandbox 中普通 Bash 后台进程的实现；两者是不同能力。

## 1. 产品目标

用户不应因为任务需要较长时间、多阶段推进或适合独立执行，就必须一直停留在当前交互过程。

产品需要支持 Agent 在后台继续执行，同时保留用户通过原 Conversation 交流、查看进展和获取结果的能力。

后台执行是一种 Execution 运行方式，不是新的 Work 类型，也不应发展成独立的后台任务管理产品。

## 2. 核心概念边界

- **Conversation**：用户与 Agent 的交流入口和上下文边界。
- **Work**：可选的持续工作结构，管理目标、Plan、Task、进度和验收；不是每个后台执行都必须创建 Work。
- **Execution**：一次 Agent 运行的边界。后台 Agent 使用独立的后台 Execution。
- **Artifact**：实际产生的文件、报告、代码等结果，是后续执行可读取的事实依据。
- **后台任务**：Agent 交给 Runtime、可脱离启动它的 Agent Execution 生命周期继续运行的具体任务或操作。
- **后台 Agent**：在后台运行的 Agent Execution。若它持续推进某个 Work，就是 Work 与后台 Agent Execution 的组合，不是“后台 Work”新类型。
- **SubAgent**：具有独立职责和上下文的 Agent 执行单元；可以在后台运行，也可以与后台任务组合使用。

普通 Bash 命令通过 `run_in_background` 在 Sandbox 内作为后台进程运行，属于工具能力。它不因此成为后台 Agent 或产品级后台任务。

何时使用后台任务、SubAgent、并行 SubAgent、Work 或后台 Agent，由 Agent 根据用户目标、上下文、依赖和资源情况判断。Runtime 提供能力并负责执行安全、生命周期和结果持久化，不规定 Agent 的任务拆分策略。

## 3. 后台 Agent 的两种启动方式

产品支持两种入口，最终都使用后台 Execution：

### 3.1 当前 Agent 转入后台

当前 Agent 在 Conversation 中开始处理请求，判断后续工作适合脱离当前交互过程后：

1. Agent 在安全交接点整理必要的工作状态和下一步意图。
2. Runtime 持久化交接信息。
3. Runtime 启动新的后台 Agent Execution。
4. 当前交互 Execution 结束。
5. 后台 Agent 基于持久化事实继续工作。

这里的“转入后台”是产品行为，不意味着把正在进行的模型推理、上下文窗口或运行栈迁移到另一个进程。后台执行是新的 Execution。

### 3.2 从一开始启动后台 Agent

用户或当前 Agent 可以直接启动独立的后台 Agent Execution。它不需要先占用当前交互 Execution，也不需要先启动前台 Agent 再转移。

后台 Agent 根据用户请求及可用的 Conversation、Work 和 Artifact 信息建立执行上下文。

## 4. 上下文交接原则

后台 Agent 需要获得继续工作所需的信息，但不需要复制或迁移原 Agent 的全部运行状态。

### 4.1 可读取的事实来源

后台 Agent 根据任务需要读取：

- Conversation 历史：理解用户目标、约束和相关交流。
- Work：存在 Work 时，读取当前目标、Plan、Task、进度和验收要求。
- Artifact：读取此前已经产生且与当前工作有关的实际成果。
- Execution 交接信息：当前 Agent 转入后台时提供的简要进展和下一步说明。

这些信息按需使用，不要求 Runtime 将所有历史和产物全部复制进模型上下文。

### 4.2 交接说明

当前 Agent 转入后台时，可以提供简短的交接说明，帮助新的 Execution 快速理解：

- 当前目标和关键约束；
- 已完成的工作及其事实依据；
- 尚未完成或正在处理的事项；
- 建议的下一步；
- 需要特别注意的风险或限制。

交接说明不是新的 Plan、Work 或 Artifact，也不替代 Work 和实际产物。

如果已有 Work，交接说明应尽量精简，避免重复 Work 中已经记录的目标和进度。

如果没有 Work，交接说明仍然可以作为 Execution 的一部分持久化，使普通的长耗时任务也能跨 Execution 继续，而不被迫创建 Work。

### 4.3 不迁移的运行状态

不要求迁移：

- 原模型的推理过程或上下文窗口；
- 尚未完成的模型请求；
- 原 Execution 的运行栈和临时内存状态。

后续 Execution 应基于持久化的 Conversation、Work、Artifact 和交接信息重新理解当前状态。

## 5. 后台执行期间的 Conversation 交互

后台 Agent 运行期间，用户仍可以在原 Conversation 中继续交流。

- 用户询问进度时，可以读取 Work、Execution 状态和已有结果；不必因此中断后台执行。
- 用户提出独立需求时，可以由新的交互 Execution 处理。
- 用户修改当前 Work 时，后台 Agent 应在安全检查点读取最新状态并判断如何调整。
- 不假设新消息能够实时修改已经发出的模型请求或当前模型上下文。
- Agent 可以在目标、权限和安全边界内调整计划，但不能擅自改变用户目标。

## 6. 后台任务完成事件

后台任务完成、失败或取消后：

1. Runtime 保存最终状态和结果。
2. Runtime 向任务所属 Conversation 投递对应事件。
3. 如果 Agent 当前仍在执行，事件可以提供给当前 Agent 处理。
4. 如果当前没有 Agent Execution，事件保留，等待后续处理。
5. 用户再次交流时，Agent 可以读取事件和任务结果。
6. 如果存在明确的 Work 后续执行计划，由 Work 执行协调机制决定是否创建新的 Execution。

完成事件不是自动启动新 Agent Execution 的命令。后台任务完成不应无条件唤醒已经结束的 Agent。

## 7. 取消与继续

- 用户停止一次 Agent Execution，按统一的强制中断语义处理当前 Execution 及其受控执行活动。
- 停止 Execution 不等于取消 Work；Work 仍可保持 Active。
- 需要继续时创建新的 Execution，基于已有事实重新判断下一步，而不是恢复原模型推理。
- 用户取消 Work 时，相关执行是否停止应遵循 Work 取消语义及 Runtime 的执行控制规则。
- 对已经发出的、无法撤销的外部操作，记录实际状态；无法确认时不得假定成功或安全重试。

具体的后台任务归属、派生执行取消边界和资源调度策略仍需结合 Runtime 生命周期设计进一步细化。

## 8. MVP 范围与明确不做

MVP 需要：

- 支持当前 Agent 转入后台，以及从一开始启动后台 Agent Execution。
- 后台 Execution 独立于启动它的交互 Execution 生命周期。
- 持久化必要的交接说明、执行状态、事件和结果。
- 后台 Agent 能读取必要的 Conversation、Work 和 Artifact 信息。
- 完成事件投递到所属 Conversation，但不默认自动启动新的 Execution。
- 后续 Execution 能读取后台执行结果并继续相关工作。

MVP 不需要：

- 独立的“后台 Work”类型；
- 复杂的 Context Transfer / Context Assembler 系统；
- 迁移模型推理状态或上下文窗口；
- 独立的后台 Agent 管理平台；
- 自动唤醒所有已经结束的 Agent；
- 强制所有后台执行都创建 Work；
- 规定 Agent 必须使用哪种任务拆分、SubAgent 或并行策略。

## 9. 待后续细化

以下属于后续 Runtime 设计，不应提前扩大产品模型：

- 后台 Execution 与其派生 SubAgent、后台任务之间的取消传播边界；
- 交接信息的具体存储字段、大小限制和版本策略；
- Conversation 事件的读取、确认和去重机制；
- 多个 Execution 同时修改同一 Work 时的并发控制；
- 后台执行资源配额、调度和失败恢复策略。
