# Tool / MCP 执行异常处理设计

> 状态：**Design Proposal（核心执行语义已确认，具体实现协议待评审）**
>
> 日期：2026-11-29
>
> 本文定义 Tool、Connector、MCP 等调用在“未能正常取得工具返回结果”时，Runtime 应如何识别、记录并告知 Agent。本文不统一工具的正常返回数据结构，也不替业务工具解释业务结果。

## 1. 背景与目标

Agent 依赖本地 Tool、Connector、OpenAPI Tool 和 MCP Tool 与外部系统交互。工具通常有自己的返回结构和业务语义，但调用过程中还可能出现网络中断、超时、授权失效、Runtime 异常、用户停止执行等情况。

如果这些情况只写入服务端日志，Agent 可能误以为工具不存在、调用成功或业务操作失败；如果把所有非成功状态都转换成统一异常，又会破坏工具原有的业务返回语义。

设计目标：

- 让 Agent 能明确知道工具调用是否取得了正常返回；
- 对执行层异常提供统一、稳定、可识别的表达；
- 保留工具原始业务返回，不由 Runtime 擅自解释业务成功或失败；
- 尽可能区分“确定没有执行”和“可能已经执行但结果未知”；
- 用户停止 Agent 后，仍保存调用事实，供后续 Execution 恢复时理解；
- 让本地 Tool、Connector、OpenAPI Tool 和 MCP Tool 遵循一致的异常传递原则。

## 2. 核心边界：正常返回与执行异常

### 2.1 正常返回

只要工具调用正常取得了工具定义的返回数据，就属于正常返回。Runtime 应将其交给 Agent，保留原始结构和语义。

以下情况本身不应被 Runtime 自动转换成执行异常：

- 工具返回业务失败，例如余额不足、订单不存在、库存不足；
- HTTP 请求已经取得响应，即使状态码是 4xx 或 5xx；
- MCP Server 已经返回合法的 `CallToolResult`，包括其 `isError=true` 的结果；
- 工具返回结构化错误码或错误字段。

这些结果可能代表业务失败，但调用本身已经取得了工具返回。业务含义应由工具契约和 Agent 判断，Runtime 不应仅凭 HTTP 状态码、MCP 的业务错误标记或返回内容中的某个字段替工具做业务解释。

### 2.2 执行异常

执行异常是指调用过程未能正常取得工具定义的返回结果，或执行控制被 Runtime 中断。例如：

- 工具服务端代码抛出未处理异常；
- 网络连接失败或连接中断；
- 调用超时，未取得最终返回；
- MCP 连接、协议交互或 Server 调用过程失败，未取得合法的工具返回；
- Runtime 在调用准备、凭证获取或执行调度阶段发生异常；
- 授权或凭证准备失败，导致工具调用没有正常发出；
- 用户停止 Agent，导致当前执行被强制取消。

异常应被 Runtime 捕获、规范化，并通过 Agent 可读取的执行反馈通道告知 Agent，而不能只写日志。

### 2.3 不要混淆的三个判断

系统需要区分：

1. **工具是否正常返回**：是否取得了工具定义的返回数据。
2. **业务是否成功**：由工具返回的业务语义表达，Runtime 不统一推断。
3. **外部副作用是否发生**：在超时、连接中断或取消等情况下，可能无法确认，需要保守标记为未知。

例如，支付工具返回“余额不足”属于正常返回、业务失败，且工具调用已经完成；支付请求发出后连接断开，则没有取得最终返回，外部支付是否发生可能未知。

## 3. 统一异常表达

建议统一执行异常的内部表达和 Agent 可读内容，但不建立统一的正常 Tool Result Envelope。

建议异常至少包含以下信息：

| 字段 | 含义 |
|---|---|
| `code` | 稳定的异常代码，供 Agent 和 Runtime 识别 |
| `source` | 异常来源，例如 tool、mcp、network、authorization、runtime |
| `message` | 面向 Agent 的安全、明确的原因说明 |
| `execution` | 对调用执行情况的判断，重点区分确定未执行与结果未知 |
| `guidance` | 可选的处理提示，例如先核实状态、检查授权或稍后重试 |
| `correlation_id` | 可选的关联标识，便于定位服务端日志和诊断记录 |

示例：

```json
{
  "code": "TOOL_TIMEOUT",
  "source": "mcp",
  "message": "调用 MCP 工具超时，未收到最终返回结果。",
  "execution": "MAY_HAVE_EXECUTED",
  "guidance": "请先查询该操作的当前状态；在确认未执行前不要直接重复提交。",
  "correlation_id": "..."
}
```

以上是表达示例，不代表异常代码和枚举值已经最终定稿。

### 3.1 异常信息的安全要求

- 不向 Agent 暴露堆栈、内部路径、数据库连接串、访问令牌或其他敏感信息。
- 保留服务端诊断所需的原始异常和关联 ID，但将其放在受控日志中。
- `message` 应说明发生了什么，不应只返回“执行失败”。
- `guidance` 是提示，不是自动重试指令；Agent 仍需结合工具能力和业务上下文决定下一步。
- 异常代码应保持稳定，避免依赖 Python 异常类名或第三方库的原始错误文本。

## 4. 执行情况表达

执行异常不一定意味着工具没有执行。尤其是远程调用，Runtime 可能无法知道请求是否已经到达对端。

执行状态采用三个核心结果：

- `COMPLETED`：工具已经返回其定义的结果。无论结果表达业务成功还是业务失败，都属于调用完成。
- `NOT_EXECUTED`：能够确定工具调用或外部请求没有执行，例如调用前凭证准备失败、权限检查拒绝，且请求尚未发出。
- `UNKNOWN`：没有取得最终工具结果，且无法确认外部操作是否已经发生或完成，例如请求发出后超时、连接中断或用户取消。

**以上是本轮已确认的执行语义。** `COMPLETED` 不代表业务成功，只代表调用已经取得结果。Runtime 不应根据 HTTP 状态码、MCP `isError` 或 `ToolMessage.status` 单独推断业务成功与否。

结果是否可安全回放是独立维度：调用已经 `COMPLETED`，但当前账本不支持保存或回放该结构化结果时，不能因此将调用改记为 `UNKNOWN`。应分别记录调用完成事实与结果保存/回放能力。

对于已经收到远端响应、但本地解析或转换失败的情况，应保留已收到响应的事实和原始响应（在安全与容量允许的范围内）；不能伪装成请求从未执行，也不能仅因本地转换失败就断言外部副作用未知。

### 4.1 Agent 的处理原则

- `NOT_EXECUTED`：可以修复原因后重新尝试，但仍需遵循权限和工具调用规则。
- `UNKNOWN`：不得直接假设失败，也不得盲目重试可能产生副作用的操作。应优先查询状态、使用工具提供的幂等键，或请求用户协助核实。
- `COMPLETED`：依据原始返回处理业务结果，不套用执行异常恢复规则；即使结果是业务失败，也不能当作 `UNKNOWN` 重试。

Runtime 不应在不了解业务语义的情况下自动重试支付、发送消息、创建订单等可能产生副作用的调用。

## 5. 各类工具的处理约定

### 5.1 普通 Tool

- Tool 正常返回的数据保持原样传递给 Agent。
- Tool 抛出的执行异常进入统一异常处理。
- 未处理的服务端异常应由统一包装层捕获，转成安全、可识别的异常反馈。
- 如果工具希望表达业务失败，应通过其正常返回结构表达，而不是依赖 Runtime 解释异常文本。

### 5.2 MCP

需要明确区分 MCP 工具结果与 MCP 调用过程异常：

| 情况 | Runtime 处理 |
|---|---|
| MCP Server 返回合法 `CallToolResult` | 作为正常工具返回传递，包括 `isError=true` |
| MCP 连接失败、协议交互失败或 Server 调用未取得合法结果 | 统一执行异常 |
| MCP Server 进程崩溃或调用超时，未取得最终结果 | 执行异常；外部副作用状态无法确认时标记 `UNKNOWN` |
| 平台在调用 MCP 前准备凭证失败 | 平台 Runtime 执行异常，不应伪装成 MCP Server 的工具返回 |

如果当前 MCP Adapter 会把 `CallToolResult(isError=true)` 自动转换为框架异常，需要在适配层保留其原始结果语义，不能让上层通用 Tool Wrapper 再猜测它究竟是业务错误还是执行异常。

### 5.3 HTTP / OpenAPI Tool

- 只要取得 HTTP Response，就应将响应内容和必要的状态信息交给 Agent；4xx、5xx 不自动等同于 Runtime 执行异常。
- 连接失败、DNS/TLS 错误、连接重置等没有取得 Response 的情况，属于执行异常。
- 超时且没有取得最终 Response 时，属于执行异常；若请求可能已经发出，执行状态应为 `UNKNOWN`。
- 已收到 Response，但解析或字段提取失败时，应尽量保留原始响应和解析失败事实，不能丢失“服务端已经响应”的信息。

### 5.4 Connector 与凭证

- 用户未连接服务、凭证失效、授权被撤销等情况，应让 Agent 知道具体原因及可采取的下一步。
- 如果失败发生在真正调用外部工具之前，可以确定未执行。
- 如果请求已经发出后才发现授权问题或连接异常，不能仅凭异常名称推断外部操作一定没有发生。
- 连接外部服务不代表所有 Agent 自动获得使用权限；权限检查仍由 Runtime 在实际执行入口统一完成。

## 6. 用户中断与取消

用户停止 Agent 是 Runtime 层面的强制中断，不是普通工具失败，也不要求 Agent 主动配合。

处理原则：

1. Runtime 立即发出取消信号，尽可能终止模型推理、工具调用和执行树内的其他执行单元。
2. 取消控制流必须透传，不能被通用异常包装器转换成普通 Tool Error 后继续让 Agent 推理。
3. 如果工具尚未开始或请求确定没有发出，记录为确定未执行。
4. 如果请求已经发出但没有取得最终返回，记录为结果未知。
5. 对无法撤销的外部操作，不得为了等待其结束而阻塞用户停止；Runtime 可以在停止后做有限的只读状态核实，但不能擅自发起新的业务副作用。
6. 当前 Agent 已停止，不能依赖它接收取消后的 Tool Message。Runtime 必须持久化调用事实。
7. 用户之后要求继续时，创建新的 Execution，并向 Agent 提供上一次调用的结果或未知状态；不能假设原模型推理可以从中断点恢复。

用户停止一次 Execution 不等于取消整个 Work。Work 的生命周期与单次 Execution 的取消保持分离。

## 7. ToolLedger 与执行日志的职责

异常传递不能只依赖 Conversation History 或 ExecutionLog。

- **Conversation History**：保存用户与 Agent 的交互，以及可供用户理解的工具调用和结果呈现。
- **ExecutionLog / ExecutionRecorder**：记录执行诊断信息，例如耗时、Token、异常和运行事件；不作为完整工具结果或业务状态的唯一依据。
- **ToolLedger**：在需要可靠执行保障的调用路径中记录调用意图、幂等身份、认领、执行状态和结果，用于避免盲目重复副作用。
- **统一异常反馈**：让当前 Agent 知道本次调用发生了什么；如果 Agent 已停止，则将事实持久化，供后续 Execution 读取。

ToolLedger 的调用完成状态不应与业务成功混为一谈。只要工具已经返回其定义的结果，即使结果表达业务失败，也应记录为 `COMPLETED`，不能因为 `ToolMessage.status="error"` 就标记为 `UNKNOWN`。

对于未取得最终结果的异常，应结合调用阶段判断是 `NOT_EXECUTED` 还是 `UNKNOWN`。不能仅根据 `ToolMessage.status` 或某个异常类名推断外部副作用状态。结果是否能够安全回放应独立记录和处理，不得反向改变调用完成状态。

ToolLedger 是 Runtime 内部保障机制，不是用户必须理解的产品概念，也不应因此扩展成每次 Tool Call 都需要创建的独立业务 Operation 模型。

## 8. Runtime 统一处理职责

建议将统一异常处理放在所有工具执行路径都必须经过的 Runtime / Tool Wrapper 边界：

1. 执行工具调用。
2. 正常取得工具返回时，保留并传递原始结果。
3. 发生已知执行异常时，规范化为统一异常表达。
4. 发生未预期 Python 异常时，安全捕获并映射为通用 Runtime / Tool 执行异常，同时记录内部诊断信息。
5. 对框架控制流异常、用户取消等特殊控制信号，按框架语义透传，不能当作普通工具错误吞掉。
6. 将异常反馈给 Agent；如果当前 Execution 已取消，则持久化事实供后续 Execution 使用。
7. 将执行结果同步给 ToolLedger（适用时）和诊断日志。

统一处理不意味着所有错误都必须由同一个 Python Exception 类产生。适配器可以在各自边界识别错误来源，最终由 Runtime 统一规范化表达。

## 9. 当前实现审查中发现的重点风险

以下是基于当前已检查代码路径形成的审查结论，后续实施前仍需以分支最新代码复核。

### 9.1 Tool Wrapper

文件：`backend/packages/harness/src/agent_flow_harness/graph/nodes/tool_wrapper.py`

已发现的风险：

- 当前主要区分 `ToolException` 与其他 Python Exception，无法可靠区分工具业务返回与底层执行异常。
- MCP Adapter 可能将 `CallToolResult(isError=true)` 转成 `ToolException`，导致已取得的结构化结果被误判为执行异常。
- 异常目前主要通过普通文本传递，Agent 难以稳定识别类型；直接暴露原始异常文本也可能泄露内部信息。
- `GraphBubbleUp` 等框架控制流必须透传；取消异常也需要单独确认处理路径。

建议保留统一 Wrapper 作为处理入口，但应在适配层先保留正常返回语义，再规范化真正的执行异常。

### 9.2 MCP Loader 与凭证准备

文件：`backend/packages/harness/src/agent_flow_harness/mcp/loader.py`

已发现的风险：

- 凭证准备过程发生的平台异常可能被包装成 `CallToolResult(isError=true)`。
- 这会把平台 Runtime 在调用前发生的失败伪装成 MCP Server 的工具返回。
- 应区分调用前凭证准备失败与 MCP Server 已经返回的结果。

### 9.3 ToolLedger

文件：`backend/packages/harness/src/agent_flow_harness/ledger.py`

已发现的风险：

- 当前逻辑使用 `ToolMessage.status != "error"` 判断调用是否成功取得结果。
- 但 `status="error"` 可能来自 MCP Server 已经返回的 `CallToolResult(isError=true)`，因此不能据此标记 `UNKNOWN`。
- 应以适配层保留下来的实际调用事实判断 `COMPLETED`、`NOT_EXECUTED` 或 `UNKNOWN`，而不是单独依赖 ToolMessage 状态。
- 当前账本只支持特定纯文本结果回放；不可回放不等于调用未完成，必须将调用状态与结果可回放性分离。
- 还需要核实 Ledger 持久化失败时，副作用工具是否会被错误地旁路执行。

建议将“调用是否取得返回”与“业务是否成功”分开处理；正常返回的业务失败也应记录为已完成的调用结果。

### 9.4 MCP 工具加载失败

文件：`backend/app/engine/harness_integration/context.py`

已发现的风险：

- MCP 工具加载异常目前可能只写入服务端日志，没有进入 Agent 可读取的信息通道。
- 工具未能加载时，Agent 可能只看到工具不存在，无法区分“没有配置工具”和“工具服务暂时不可用”。
- 不需要把所有加载错误无差别注入主会话上下文，但应提供按需可读的失败原因，避免 Agent 猜测。

### 9.5 OpenAPI Tool

文件：`backend/app/engine/tool/tool_builder.py`

需要复核：

- 是否存在 `raise_for_status()` 将已经取得的 HTTP 4xx / 5xx 响应提前转换为异常。
- 响应解析失败时是否丢失原始 Response。
- 连接失败、超时等没有取得 Response 的情况是否统一反馈给 Agent。

### 9.6 用户取消

需要复核所有执行路径对 `asyncio.CancelledError`、LangGraph 控制流异常和 `GraphBubbleUp` 的处理，确认不会被通用异常包装器吞掉或转换成普通 Tool Error。

## 10. 建议的测试场景

至少覆盖：

| 场景 | 预期 |
|---|---|
| Tool 正常返回成功数据 | 原样传递给 Agent |
| Tool 正常返回业务失败数据 | 原样传递，不转换为执行异常 |
| Tool 抛出未处理异常 | 转成安全、结构化的执行异常 |
| MCP 返回 `isError=true` 的合法结果 | 保留并传递原始 MCP 结果；ToolLedger 记录 `COMPLETED` |
| MCP 连接失败或协议调用失败 | 统一执行异常 |
| MCP 调用超时 | 执行异常；可能已执行时标记 `UNKNOWN` |
| HTTP 返回 400 / 401 / 403 / 404 / 500 | 作为正常 HTTP Response 交给 Agent |
| HTTP 连接失败 | 执行异常，确定未发出时标记 `NOT_EXECUTED` |
| HTTP 请求超时 | 执行异常；请求可能已发出时标记 `UNKNOWN` |
| 凭证准备失败且工具尚未调用 | 执行异常，标记 `NOT_EXECUTED` |
| 工具返回业务失败结构 | 原样传递；ToolLedger 记录 `COMPLETED` |
| 工具已返回结构化结果但当前账本无法回放 | 调用仍记录 `COMPLETED`，结果回放能力单独处理 |
| 用户在工具调用前停止 | 取消执行，持久化确定未执行事实 |
| 用户在远程请求发出后停止 | 取消当前 Execution，持久化结果未知事实 |
| Agent 在新 Execution 中继续 | 能读取上次调用结果或未知状态，不盲目重复副作用 |
| 框架中断控制流 | 按框架语义透传，不包装成普通工具异常 |

## 11. 待评审与实施前需要确认的事项

以下细节尚未作为最终协议确认：

1. **异常代码集合**：建议先采用少量稳定代码，例如通用工具执行失败、网络失败、超时、授权失败、Runtime 失败；是否需要独立的 MCP 协议错误代码，结合实际排障需求决定。
2. **执行状态枚举**：核心语义已确认采用 `COMPLETED`、`NOT_EXECUTED`、`UNKNOWN`。是否需要额外记录响应解析/转换状态，属于结果交付与诊断维度，不应改变调用执行状态。
3. **ToolException 兼容约定**：建议工具通过正常返回表达业务失败；工具抛出的 `ToolException` 默认按执行异常处理，但需要确认现有工具和第三方 Adapter 是否依赖该异常承载正常工具结果。
4. **HTTP 响应约定**：建议所有已取得的 HTTP Response（包括 4xx / 5xx）都作为正常工具返回交给 Agent；需复核当前 OpenAPI Tool 实现和现有工具契约。
5. **异常在 Agent 上下文中的呈现形式**：统一结构应如何映射到当前 LangChain / LangGraph ToolMessage，需在不破坏现有协议的前提下确定。
6. **MCP 加载失败的按需反馈**：需要设计 Agent 如何在工具未暴露时查询对应连接的加载错误，避免把所有错误预先塞进主上下文。

这些问题在实现前应结合当前分支最新代码、框架版本和现有测试逐项确认。本文的高层原则不应被误读为这些实现细节已经定稿。

## 12. 设计结论

本设计的核心原则是：

- **不统一正常结果，只统一执行异常。**
- 工具已经返回结构化数据，就保留其原始业务语义；Runtime 不擅自将业务失败改写为执行异常。
- 只有调用过程未能正常取得工具返回时，才进入统一异常处理。
- 异常必须让 Agent 知道发生了什么，并在必要时提供下一步指引。
- 对外部副作用，必须区分确定未执行与结果未知，不能把未知当成失败后盲目重试。
- 用户停止是 Runtime 强制取消；取消事实需要持久化，供后续 Execution 恢复理解。
- ToolLedger 负责内部调用可靠性，不扩展成复杂的业务 Operation 产品模型。

实现时优先修正 MCP 返回语义、ToolLedger 完成判断和取消异常透传，再逐步统一其他工具执行入口。核心执行状态语义已确认：`COMPLETED` 表示取得工具结果，不代表业务成功；`NOT_EXECUTED` 表示确定未执行；`UNKNOWN` 表示未取得最终结果且无法确认外部执行状态。调用完成状态与结果可回放性必须分离。

---

## MCP 执行链路改造建议（讨论稿）

> 本节记录当前代码审查后的实现建议，尚未授权修改代码。核心执行语义（COMPLETED / NOT_EXECUTED / UNKNOWN）已确认；具体异常类、适配器行为和接口形态仍需通过锁定依赖版本的集成测试验证。

### 1. 当前问题

当前 `_user_token_interceptor` 在凭证准备失败时构造 `CallToolResult(isError=True)` 返回。该结果发生在 MCP Server handler 被调用之前，却使用了 MCP Server 的结果通道，导致 Runtime 凭证异常与 Server 工具错误难以区分。

现有 MCP interceptor 测试明确断言凭证失败时返回 `isError=True` 且不抛异常，但尚未覆盖 Adapter、Tool Wrapper 和 ToolLedger 串联后的最终行为。

Tool Wrapper / ToolNode 可能将异常转换为 `ToolMessage(status="error")`。当前 ToolLedger 以该状态判断是否取得结果，会把多种事实混在一起：Server 已返回业务错误、调用前凭证失败、请求发出后超时等。

此外，当前账本对无法按现有 schema 回放的结构化结果可能记为 `UNKNOWN`，把“调用是否完成”和“结果能否回放”混为一谈。

### 2. 目标行为

| 场景 | 对 Agent 的表达 | ToolLedger 状态 |
|---|---|---|
| MCP Server 返回正常结果 | 保留 Server 原始结果 | `COMPLETED` |
| MCP Server 返回 `isError=true` | 保留 Server 原始错误结果，不伪装成 Runtime 异常 | `COMPLETED` |
| 调用前凭证准备失败 | 统一 Runtime 执行异常，附原因和授权指引 | `NOT_EXECUTED` |
| 调用前权限拒绝 | 统一 Runtime 执行异常 | `NOT_EXECUTED` |
| 请求发出后超时/连接中断，未取得最终结果 | 统一 Runtime 执行异常，提示先核实状态 | `UNKNOWN` |
| 用户强制取消 | 保持 Runtime 取消控制流，不伪装成普通工具错误 | 根据调用阶段记录；无法确认时为 `UNKNOWN` |

`COMPLETED` 只表示工具已返回结果，不表示业务成功。HTTP 状态码、MCP `isError` 和业务错误码不应被 Runtime 用来推断业务成功与否。

### 3. 建议改造边界

#### MCP Interceptor

- 保留现有 `McpCredentialError` 及其结构化元数据。
- 凭证解析、兑换或授权准备失败时，抛出/传递统一 Runtime 执行异常，不再构造 MCP `CallToolResult`。
- 凭证准备成功后才调用 MCP Server handler。
- MCP Server 已返回的合法 `CallToolResult`（包括 `isError=true`）保留其原始语义。
- 异常传递仍需保留前端授权卡片所需的 `app_id`、`app_name`、`reason` 等字段，以及 Agent 所需的授权引导信息；不能因改为异常就丢失现有 UX 能力。

#### Tool Wrapper / ToolNode 适配边界

- 统一捕获执行层异常，并向 Agent 提供稳定的异常代码、来源、可读原因、执行确定性和可选处理指引。
- 不把所有异常简单压成普通字符串；保留可供 Runtime / Ledger 判断的结构化异常信息。
- 保留 `GraphBubbleUp`、`asyncio.CancelledError` 等控制流和取消语义，不将其当作普通工具异常吞掉。
- 必须以实际 LangGraph ToolNode 行为验证异常最终是抛出、转成 ToolMessage，还是被其他层处理；不能假设 Wrapper 单层捕获就能保留全部信息。

#### ToolLedger

- 调用完成状态按实际执行事实记录为 `COMPLETED`、`NOT_EXECUTED` 或 `UNKNOWN`。
- 不再单独依赖 `ToolMessage.status` 判断执行事实；应由适配层保留的原始结果/结构化异常提供依据。
- 将“调用状态”与“结果是否可持久化、是否可回放”分开。已完成但当前 schema 不支持回放的结果仍是 `COMPLETED`；回放能力不足不能反向把调用变成 `UNKNOWN`。
- 未取得最终结果时，依据调用阶段区分确定未执行与结果未知；不能盲目重试可能产生副作用的调用。

### 4. 必须先完成的依赖版本验证

项目锁定 `langchain-mcp-adapters 0.2.2`。目前尚未取得该锁定版本的完整源码并验证其具体行为；新版实现只能作为参考，不能直接推断 0.2.2。

在改生产代码前，先针对实际锁定版本建立集成测试，覆盖：

1. Server 返回 `CallToolResult(isError=False)`。
2. Server 返回 `CallToolResult(isError=True)`。
3. Interceptor 在调用 handler 前抛出凭证异常。
4. MCP Session / Transport 连接失败。
5. 上述结果经过 Adapter、LangChain ToolNode、Tool Wrapper 后的实际类型与状态。
6. 上述场景经过 ToolLedger 后的最终状态和恢复行为。

测试应断言 handler 是否被调用、Agent 最终收到的内容、异常元数据是否保留，以及 Ledger 状态；不能只测试 Interceptor 的局部返回值。

### 5. 实施顺序建议

1. 先补齐并运行锁定版本的 MCP Adapter 集成测试，确认真实调用链。
2. 调整 Interceptor 的凭证失败通道，保留现有授权元数据。
3. 调整 Wrapper / ToolNode 边界，确保 Agent 能收到统一异常且取消控制流不变。
4. 调整 ToolLedger 的状态判定，并分离结果回放能力。
5. 最后扩展到其他 Tool / Connector 执行入口，避免在 MCP 语义尚未验证前进行大范围重构。

本节是实现建议，不代表已经批准具体代码修改。
