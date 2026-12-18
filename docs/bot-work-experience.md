# Bot 后台工作体验与历史管理
> 文档状态说明：本文是较早的 Bot 后台工作体验设计记录。当前产品基线以 [`docs/product/bot-background-work-management.md`](product/bot-background-work-management.md) 和 [`docs/product/bot-foundation-model.md`](product/bot-foundation-model.md) 为准；本文保留作为历史补充，不应覆盖新基线中的决策。


> 状态：产品设计已确认（持续演进）。
> 范围：Bot 单聊天入口下，后台 Work 的发现、查看、继续与归档。
> 本文记录产品语义，不规定具体 UI 组件、数据库 Schema 或执行状态枚举。

## 1. 核心原则

采用 **Single Chat Interface, Separated Execution, Unified Bot Identity**：

- 每个 Bot 只有一个用户可见的 Main Chat。
- Main Chat 是用户与 Bot 的统一交互入口，不是所有长任务的执行容器。
- 复杂、耗时的工作由同一个 Bot Runtime 在独立 Background Context 中执行。
- Background Context 是内部执行上下文，不是新的 Bot，也不是用户可见的第二个 Chat。
- 用户管理的是 Bot 承担的工作（Work），而不是 Context。
- 后台任务完成后，其必要历史和结果仍然保留；执行资源释放不意味着历史上下文销毁。

## 2. Bot Home 入口

Bot Home 保持一个明确的主入口，并提供工作发现和历史入口：

| 入口 | 用户目的 | 展示范围 |
|---|---|---|
| Chat | 与 Bot 日常交流、提出请求、获取结果 | 唯一主聊天入口 |
| In Progress | 查看正在推进的工作 | 正在执行或仍未完成的 Work |
| Needs You | 处理需要用户介入的工作 | 审批、补充信息、授权或决策 |
| Recent Activity | 了解近期重要变化 | 完成、失败、重要进展和异常 |
| Work History | 查找过去的工作 | 跨时间、状态和来源搜索 Work 及相关记录 |

这些入口是同一工作数据的不同查询视图，不是四套独立任务系统。

底层仍保留 Work、Routine Run、Group 等各自的数据模型和生命周期。统一的是用户查找工作的体验，不是把所有来源强行合并成一个领域对象。

不新增统一 Activity 领域对象。Recent Activity 可以从现有 Work、Run、Chat 等记录中生成面向用户的活动视图。

## 3. 后台任务详情

用户从 In Progress、Needs You、Recent Activity 或 Work History 打开某项工作时，进入任务详情，而不是另一个 Chat。

任务详情优先展示：

1. **目标与约束**：Bot 正在完成什么、预期结果是什么。
2. **状态与进展**：当前处于什么阶段，已完成和待完成的关键事项。
3. **需要用户处理的事项**：审批、澄清、授权或决策。
4. **产出与结果**：报告、文件、链接、摘要及其他交付物。
5. **必要的执行记录**：可追溯的重要阶段、错误和操作结果。

默认不展示内部推理、完整模型调用、全部工具日志或 Subagent 内部讨论。需要排障时，可以提供受权限控制的执行记录入口。

任务详情不是第二个聊天窗口。用户要补充要求、调整目标或继续讨论时，仍通过 Bot 的 Main Chat 发起；Bot 根据任务引用找到对应 Work 和 Background Context。

## 4. Main Chat 与后台工作的关系

Main Chat 负责：

- 接收用户消息并理解意图；
- 对简单请求直接交互处理；
- 决定是否创建后台工作；
- 告知用户后台工作已启动；
- 展示有价值的重要进展、待处理事项和最终结果；
- 根据用户自然语言请求检索 Work History，并查询后台任务状态。

Background Context 负责：

- 承载长任务的持续执行上下文；
- 保存该任务的执行过程、必要检查点和执行历史；
- 由 Bot Runtime 在其中运行一个或多个 Execution；
- 在执行结束后保留必要上下文和结果，以支持查询、恢复和继续。

后台执行的完整过程不会自动灌入 Main Chat。Main Chat 接收任务通知、必要进展和最终结果，而不是所有内部执行消息。

## 5. Work、Background Context 与 Execution

### 5.1 归属原则

- Work 表达目标、约束、完成标准和跨执行持续状态，不是执行主体或进程。
- Work 必须由 Bot Runtime 执行。
- Work 归属于创建它的 Context，且只有一个 Owner Context。
- 用户在 Main Chat 发起长任务时，后台执行上下文创建 Work；Main Context 是请求方和结果接收方，不是该 Work 的 Owner。
- Execution 表示一次具体运行。一个 Work 可以跨多个 Execution 持续推进。
- 一次 Execution 成功不自动意味着 Work 已完成；Work 是否完成取决于其完成标准。

### 5.2 默认创建粒度

推荐默认规则：

- 一个独立的长任务委派，创建一个 Background Context，并在其中创建一个主要 Work。
- 一个目标中的多个步骤、阶段或重试，通常仍属于同一个 Work，通过 Plan、Todo 和多个 Execution 推进。
- 多个互不相关、各自有独立目标和完成标准的工作，默认创建不同 Background Context，各自拥有自己的 Work。
- 多个 Work 只有在确实需要共享一段持续上下文时，才考虑放入同一个 Background Context；MVP 不引入复杂的 Work 分组、父子 Work 或 DAG。
- Subagent 是 Work 执行过程中的内部委派，不因每个子任务自动创建长期 Work 或新的用户可见上下文。

### 5.3 相关新目标

当用户提出一个相关但独立的新目标时，默认创建新的 Background Context 和新的 Work。

新工作可以引用旧 Work 的必要结果、文件或结论，但不复用旧 Background Context 作为新的长期执行容器。这样可以避免一个 Context 不断累积不同目标的历史，同时由 Bot 的历史检索和结果引用保持任务之间的连续性。

判断标准是目标和完成标准是否独立，而不是主题是否相似：

- “把之前的竞品调研补充两家新产品”——继续原 Work，复用原 Background Context。
- “基于之前的竞品报告制定我们的产品路线图”——创建新 Work 和新 Background Context，并引用旧报告。
- “把之前的报告翻译成英文”——如果只是原交付物的补充版本，可继续原 Work；如果是独立交付目标，也可创建新 Work。由用户意图和完成标准判断，不仅凭主题相同与否。

## 6. 查找与继续历史工作

用户不需要知道 Context ID，也不需要手动选择某个后台会话。

用户可以在 Main Chat 通过自然语言提出：

- “最近你完成了什么？”
- “上次的竞品调研到哪里了？”
- “继续之前的报告。”
- “找一下上个月处理的 GitHub PR 分析。”

Bot 应通过 Work History 检索相关工作，并在确认匹配后读取对应 Work 的目标、状态、结果和关联上下文。

继续已有工作时：

1. 找到原 Work；
2. 读取其目标、约束、完成标准、历史结果和必要文件；
3. 在原 Owner Context（Background Context）中恢复；
4. 创建新的 Execution，而不是复活已结束的旧 Execution；
5. 更新原 Work 的进展与结果；
6. 将重要进展和最终结果返回 Main Chat。

若用户提出的是独立新目标，则创建新 Work / Background Context，并按需引用旧工作结果。

## 7. 历史保留、归档与删除

- Work 完成后默认进入 Work History，不要求用户手动归档。
- Background Context 在 Work 完成、失败或取消后保留必要历史；Execution 结束后释放运行资源。
- **归档**：从活跃视图中移走，不删除数据，仍可搜索和恢复。
- **取消**：停止尚未完成的工作，不等于删除历史。
- **删除**：属于数据生命周期操作，应处理 Work、Context、文件和执行记录之间的关联及保留策略，不能只删除 Work 展示记录而遗留难以解释的孤立数据。

具体数据保留期限、合规删除和文件清理规则另行定义；本设计不预设统一 TTL。

## 8. 已确认与待细化

### 已确认

- Bot 只有一个 Main Chat；不展示多个 Chat/Context 列表。
- 长任务在独立 Background Context 执行，不在 Main Context 执行。
- Background Context 不是新的 Bot 或用户可见的 Chat。
- 后台任务结束后保留必要上下文和历史。
- 用户通过工作入口和 Main Chat 自然语言检索历史任务。
- 任务详情不是第二个聊天窗口。
- 继续已有目标时复用原 Work 和 Owner Context，创建新的 Execution。
- 相关但独立的新目标默认创建新的 Background Context 和 Work，并引用旧工作必要结果。

### 待细化

- Work History 的筛选、排序和搜索交互。
- 用户对已完成 Work 的“继续”与“重新打开”在 UI 上是否需要不同文案；产品语义上均可恢复原 Work 并创建新 Execution。
- 删除操作的确认、数据保留和合规策略。
- 任务进展摘要的生成频率和通知策略。
- 任务详情中可开放到什么粒度的执行记录，以及相应权限控制。
