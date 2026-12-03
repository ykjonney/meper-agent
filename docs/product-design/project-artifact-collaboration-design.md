# Project Artifact 与并发协作设计

> 状态：**Product Design Proposal（核心协作原则已确认，内容适配与运行时细节待细化）**
>
> 日期：2026-12-02
>
> 本文定义 Project 中共享 Artifact 的持续维护、多人/多 Agent 并发修改、版本提交和冲突处理方式。重点描述用户可见行为与产品边界，不规定具体数据库、锁服务、存储协议或 Git 命令。
>
> **状态变更（2026-12-03）：Deferred for MVP。** 本文记录未来可能采用的独立 Working Copy、Base Version、Change Set 与乐观并发控制方案。当前 MVP 采用 Space 级单写多读，不实现本文描述的并行修改与冲突合并流程。当前文件空间基线以 [Space、Workspace、Storage 与 Sandbox 设计](./space-workspace-storage-design.md) 为准。

## 1. 背景与目标

一个 Project 中可能同时存在代码、产品文档、Office 文件、PDF、图片、设计稿、报告及其他工作成果。多个成员和 Agent 可能同时读取或修改同一份共享内容。

产品不能假设所有资源都使用 Git，也不能假设所有格式都支持实时协同编辑。更不能因为多个 Agent 同时工作而让它们直接覆盖同一份共享文件。

本设计目标：

1. Project 中的共享成果可以长期存在并被多个 Work 引用、维护和演进。
2. 多个成员和 Agent 可以并行修改，不因某个修改者正在工作而默认阻塞其他人。
3. 每次修改基于明确的基础版本，提交时检查版本，防止静默覆盖。
4. 冲突发生时保留当前正式版本和所有候选修改。
5. 根据内容类型选择合适的比较、合并或人工选择方式。
6. Work 可以分阶段提交成果，不必等到整个 Work 完成。
7. 通过轻量变更集合维护相互依赖的多文件修改，避免部分采纳造成不一致。
8. Git 是用户/团队可以选择的协作方式，不是 Project 或 Artifact 的产品前提。

## 2. 核心产品模型

### 2.1 Project 共享成果统一使用 Artifact

MVP 不引入独立的 Project Resource 业务对象。个人成果和项目共享成果统一使用 Artifact 表达，区别通过归属范围、访问权限、发布状态和版本关系体现。

Artifact 可以：
- 由用户上传或 Agent 创建。
- 在个人范围内保持私有。
- 经用户明确授权发布到 Project。
- 被一个或多个 Project Work 引用。
- 在后续 Work 中持续修改并形成新版本。
- 被归档，但不因某个 Work 结束而自动消失。

Artifact 是成果身份和产品层管理对象，不等于某一种底层文件格式、Git Repository 或存储后端。

### 2.2 发布不等于公开个人工作或转移 Conversation

个人 Agent 产生的 Artifact 默认属于个人范围。用户发布到 Project 时：

- 发布的是明确选择的成果及其确定版本，不发布个人 Conversation、Work、Agent 内部上下文或执行过程。
- 原个人 Artifact 和个人工作仍保留原有私有边界。
- Project 获得一份明确授权的共享成果；可采用项目侧副本/独立版本链，避免个人后续修改自动覆盖项目版本。
- 后续个人修改不会自动改变已经发布的项目版本；需要再次明确发布。
- 同事从项目成果继续工作时，进入自己的 Conversation，并引用项目 Artifact 和版本，不打开作者的个人 Conversation。

具体的跨范围复制、版本关联和撤销授权规则仍需结合 Artifact Workspace 设计进一步细化。

### 2.3 Project Artifact 与 Work

- Project Artifact 是项目长期共享和维护的成果，不依赖某个 Work 的生命周期。
- Project Work 是有目标、负责人、计划和验收要求的一段工作。
- Work 可以引用现有 Artifact、创建新 Artifact，或提出对已有 Artifact 的修改。
- 一个 Artifact 可以被多个 Work 引用和持续演进。
- Work 完成不意味着其引用的 Artifact 被删除或归档。
- Work 的交付结果可以引用已采纳的 Artifact Version；候选修改不自动成为正式交付成果。

### 2.4 概念边界

| 概念 | 表达什么 | 不代表什么 |
|---|---|---|
| Artifact | 有身份、归属、访问范围和版本的成果 | 不等于 Git 仓库或工作副本 |
| Artifact Version | 某个 Artifact 的不可变正式内容版本 | 不等于每次临时保存 |
| Working Copy | 修改者隔离进行修改的工作副本 | 不等于新的正式 Artifact |
| Candidate | 准备提交或等待处理的候选修改 | 不等于已发布/已采纳版本 |
| Change Set | 一组需要一起检查和采纳的相关修改 | 不等于 Work、Artifact 或 Git Commit |
| Work | 要完成的业务目标及其计划、责任和验收 | 不等于文件修改批次 |
| Git Repository / Commit | 可选的底层代码/文本版本管理资源与版本记录 | 不等于产品层 Artifact / Work |

## 3. 并发修改：默认独立工作副本

### 3.1 默认允许并行

多人或多个 Agent 可以同时修改同一个共享 Artifact。系统不以文件全局锁作为默认机制，也不要求后来者等待当前修改者完成。

每个修改者在自己的 Working Copy 中工作。创建工作副本时，系统记录它所基于的正式版本（Base Version）。

示例：

```text
Project Artifact: product-plan.md
Current Version: v3

Agent A:
  base_version: v3
  working_copy: A

Agent B:
  base_version: v3
  working_copy: B
```

两份工作副本互相隔离，不会直接改变当前共享版本。普通成员和 Agent 遵循相同的并发与提交规则。

### 3.2 Working Copy 的产品语义

Working Copy 是修改过程中的隔离内容，不是另一个正式共享 Artifact：

- 只有创建者/被授权协作者及有权限的管理者可以访问。
- 可以关联来源 Work、Conversation、Execution 和修改者。
- 记录基础 Artifact Version。
- 修改过程可以保存和恢复。
- 只有通过提交检查并被采纳后，修改才更新正式 Artifact。
- 放弃工作副本不会删除或改变原 Artifact。
- Working Copy 的临时保存不应产生大量对项目成员可见的正式版本。

MVP 可以先以 Work/Execution 的工作目录或文件副本承载 Working Copy，不要求提供完整的多人实时编辑体验。

### 3.3 基础版本必须固定

每个 Working Copy 创建时记录基础版本。不能在提交时悄悄把基础版本改成最新版本，否则系统无法判断修改期间是否存在其他人的变更。

若一个修改者主动将自己的工作副本更新到最新版本并重新应用修改，应形成明确的更新/重放过程，并重新记录新的基础版本；不能把它伪装成从未发生过冲突。

## 4. 提交与乐观并发检查

### 4.1 提交规则

采用乐观并发控制（Optimistic Concurrency Control）：

```text
if base_version == current_version:
    validate permissions and content
    accept candidate
    create new Artifact Version
else:
    keep current version unchanged
    preserve candidate
    report version conflict
```

提交时至少检查：

1. 修改者当前是否仍有权读取和修改目标 Artifact。
2. 提交/采纳者是否具有相应采纳权限。
3. Working Copy 的基础版本是否仍为当前版本。
4. 候选内容是否完整、可读取并符合文件类型约束。
5. 所属 Change Set 的一致性要求是否满足。

无冲突提交成功后，生成新的不可变 Artifact Version，并更新当前版本指针。内容没有变化时不创建重复版本。

### 4.2 冲突的含义

冲突表示候选修改基于的版本已经不是当前正式版本，不代表修改内容一定互相矛盾，也不代表 Work 失败。

例如：

1. Agent A 和 Agent B 都基于 v3 修改。
2. A 先提交成功，生成 v4。
3. B 随后提交时发现基础版本 v3 已过期。
4. 当前版本 v4 保持不变，B 的候选修改完整保留。
5. 系统进入冲突分析和处理流程。

提交失败不得导致候选内容丢失，也不得静默覆盖当前版本。

### 4.3 冲突解决本身也必须重新检查

合并建议可能基于 v4 生成，但在用户确认之前，其他成员可能已经提交 v5。因此：

- 合并建议必须记录其所基于的当前版本。
- 最终采纳时重新检查该版本是否仍是当前版本。
- 如果当前版本已变化，必须重新分析/合并，不能把旧建议直接写入新版本。
- 每次成功采纳都创建新的正式版本，历史版本保留。

## 5. 冲突分析与处理策略

### 5.1 不同冲突类型

| 类型 | 示例 | 建议处理 |
|---|---|---|
| 无实质重叠 | 修改不同段落或不同文件 | 可以生成自动合并候选 |
| 内容重叠 | 两个修改者修改同一段文本 | 展示差异，Agent 可提出合并建议 |
| 语义冲突 | 两个方案表达互相矛盾的业务决定 | 暂停采纳，由有权限的人判断 |
| 不支持合并 | 图片、视频或复杂二进制文件 | 保留当前版本和候选，人工选择或另存为新 Artifact |

文本层面能够自动合并，不代表业务语义一定一致。Agent 可以分析差异、解释影响和起草合并建议，但建议不能自动成为正式版本。

### 5.2 按内容类型适配

产品层提供统一的“查看修改、比较版本、处理冲突、采纳结果”体验；底层根据内容类型选择策略。

| 内容类型 | 可能的比较/合并方式 | MVP 建议 |
|---|---|---|
| 代码、Markdown、配置、纯文本 | 行级/文件级 Diff，必要时使用 Git Merge | 基础 Diff；安全时生成合并候选 |
| 结构化文档/表格 | 按块、Sheet、单元格或记录比较 | 先保留版本和候选，逐步增加结构化合并 |
| Office 文件 | 依赖具体格式和编辑器的比较/协同能力 | 不假设可通用自动合并 |
| 图片、设计稿、视频 | 对象级差异或专业编辑器协作 | 无专业协作能力时保留候选，不自动覆盖 |
| PDF、普通二进制 | 通常无法可靠合并 | 选择当前版本、采用候选或另存为新 Artifact |

不要求 MVP 一次支持所有格式的智能合并。不能可靠合并时，明确提示并保留双方版本，比伪造“自动合并成功”更安全。

### 5.3 采纳选项

根据内容类型和权限，处理者可能选择：

- 保留当前正式版本，放弃候选。
- 用候选内容替换当前内容，形成新版本。
- 接受 Agent 生成的合并候选，形成新版本。
- 人工编辑合并结果，再提交为新候选。
- 将候选另存为新的 Artifact。

“采用我的修改”也必须经过最新版本检查和权限检查，不是绕过并发控制的强制覆盖按钮。

## 6. Change Set：组织相关的多文件修改

### 6.1 为什么需要 Change Set

一个 Work 可能同时修改多个 Artifact/文件。若这些修改存在依赖关系，分别采纳可能让项目进入不一致状态。

例如实现登录功能时，需求文档、API 说明和代码实现需要一起更新。此时需要将相关修改作为一个整体检查和采纳。

Change Set 是轻量的修改组织单元，表达“一组需要一起检查和采纳的候选变更”。它不是新的任务系统，也不替代 Artifact Version、Work 或 Git Commit。

### 6.2 Change Set 与 Work 的关系

- 一个 Work 可以产生多个 Change Set。
- Work 可以在执行过程中分阶段提交，不需要等到 Work 完成。
- 一个 Change Set 可以包含一个或多个 Artifact 的候选修改。
- 一个 Artifact 可以在不同 Change Set 中持续演进。
- Change Set 可以关联来源 Work、Execution 和修改者。
- Work 的完成验收检查必要成果是否已采纳，但不要求整个 Work 只有一个 Change Set。

示例：

```text
Project Work: 实现用户登录

Change Set 1: 登录接口基础实现
  - API 文档
  - 登录接口代码
  - 基础测试
  Status: Accepted

Change Set 2: 增加多因素认证
  - 安全需求文档
  - API 文档
  - 登录实现
  Status: Conflict / Awaiting Resolution
```

### 6.3 整体采纳与拆分

默认情况下，同一个 Change Set 内的变更作为整体检查和采纳：

- 如果全部通过检查，则整体采纳。
- 如果其中一个必要变更冲突，默认暂不采纳整个 Change Set。
- 不允许静默只采纳其中一部分，让用户误以为整个变更组已经生效。

但如果 Agent 能确认部分变更彼此独立、没有依赖关系，可以在提交前将 Change Set 拆分为多个独立 Change Set，再分别提交。拆分应说明理由和依赖判断；不能仅仅为了绕过冲突而拆分。

### 6.4 多存储域的边界

同一一致性/存储域内的多个文件可以支持整体采纳。跨 Git Repository、对象存储或外部系统等不同存储域时，不假设存在分布式原子提交。

跨存储域的 Change Set 应记录各部分的独立采纳状态；若部分成功、部分失败，明确显示部分采纳和后续处理，不得宣称整个 Change Set 原子成功。MVP 不建设分布式事务系统。

### 6.5 Change Set 与其他版本概念

- Change Set：业务层的一组相关修改。
- Artifact Version：单个 Artifact 的正式内容版本。
- Workspace Revision：一组 Workspace 文件状态的快照。
- Git Commit：Git Repository 中的版本记录。
- Work：业务目标和验收边界。

一个 Change Set 可以映射到一个或多个 Git Commit，也可以在非 Git 存储中提交；不能将 Change Set 与 Commit、Artifact Version 或 Work 视为同一对象。

## 7. Git 是可选的底层协作方式

### 7.1 用户/团队决定是否使用 Git

Project 可以包含代码，也可以只有文档、报告和其他文件。产品不要求每个 Project 建 Git Repository，也不要求用户为了使用 Agent 学习 Git。

- 团队已有 Git 仓库时，可以选择关联并继续使用现有工作流。
- 用户/团队不使用 Git 时，平台使用 Artifact Version、Working Copy、Change Set 和版本检查提供基础协作能力。
- Git 只适用于适合 Git 的代码、文本和配置等内容，不强迫 PDF、Office、图片、视频等进入 Git。
- 是否关联 Git Repository、关联哪些仓库，以及采用多深的 Git 工作流，由用户/团队选择。
- 选择 Git 后，底层可使用 Branch、Commit、Diff、Merge 等能力；普通产品体验仍围绕 Work、Artifact、修改和采纳展开。

### 7.2 Artifact 与 Git 的关系

- Git Repository 是可关联的外部/底层代码资源，不等于 Artifact。
- Git Commit 是仓库内容的确定版本，不等于 Artifact Version。
- Artifact 可以引用 Repository、文件路径和具体 Commit，作为产品层成果入口。
- 不要求仓库内每个文件都成为独立 Artifact。
- Git 负责其仓库范围内的文件版本、分支和合并；Artifact 负责产品层身份、归属、发布、访问、引用和交付。
- Runtime 负责 Agent 是否能访问、修改和提交资源，以及执行授权和审计。

### 7.3 不使用 Git 时

不使用 Git 不意味着重新实现一套 Git。平台只提供完成产品闭环所需的能力：

- 保存正式 Artifact Version。
- 为并行修改者创建 Working Copy。
- 记录基础版本并在提交时检查。
- 保留冲突候选。
- 对支持的内容提供基础 Diff 或合并候选。
- 记录采纳结果和版本历史。

高级分支、复杂合并、代码 Review 等能力由用户选择 Git 或其他专业工具提供。

## 8. 权限、责任与确认

修改权限和采纳权限需要分开判断。

- Work 负责人负责推进 Work、组织修改和满足验收要求。
- Artifact/Project 的访问策略决定谁可以读取或提出修改。
- 资源写入权限决定谁可以创建候选或提交修改。
- 采纳/合并权限决定谁可以让候选成为正式共享版本。
- 企业策略可以进一步限制上述权限。
- Work 负责人不因其负责人身份自动获得所有 Artifact 的写入或合并权限。

Agent 可以在授权范围内：
- 创建和修改自己的 Working Copy。
- 检查版本与冲突。
- 对不冲突内容提出合并候选。
- 解释冲突及其影响。
- 在明确策略允许且不需要人工确认时提交。

Agent 不得：
- 覆盖当前版本来绕过冲突。
- 将未确认的合并建议标记为正式版本。
- 因为 Work 负责人要求就绕过 Artifact 权限。
- 在提交参数或基础版本发生变化后沿用旧授权/旧审批结果。

人和 Agent 遵循同一套版本保护规则。差异在于 Agent 可以主动分析冲突并提出建议；有权限的人负责需要人工判断的采纳决定。

## 9. 用户体验与可见性

协作透明不等于公开 Agent 的全部内部执行过程。

### 9.1 Project 共享视图

Project 成员在权限范围内看到：
- 当前正式 Artifact 和当前版本。
- 正在进行的修改及修改者（成员或 Agent）。
- 修改基于哪个版本。
- 候选是否已提交、已采纳或发生冲突。
- 需要谁处理或确认。
- 已采纳版本的变更说明和历史。

不默认展示 Agent 的内部推理、完整工具调用或私有 Conversation 内容。

### 9.2 Personal Conversation / Work 视图

修改者在自己的 Conversation/Work 中看到更详细的信息：
- Agent 修改了哪些内容。
- Working Copy 和 Change Set 的状态。
- 基础版本与当前版本差异。
- 冲突分析和合并建议。
- 等待确认的事项及其原因。

Project 成员可以通过有权限的入口查看必要 Diff 和采纳记录，但不因此获得原作者的个人 Conversation 或内部上下文访问权。

### 9.3 状态表达

MVP 可使用以下用户可理解的状态，不要求一开始暴露复杂内部状态机：

- Editing：正在修改。
- Candidate：已形成候选，尚未采纳。
- Submitted：已提交检查。
- Conflict：基础版本过期或存在需处理冲突。
- Awaiting Confirmation：需要有权限的人确认。
- Accepted：已采纳并形成正式版本。
- Discarded：候选已放弃。

状态必须与实际事实一致。跨存储域的 Change Set 还需要表达部分采纳，不得把局部成功显示为整体 Accepted。

## 10. MVP 范围与演进

### 10.1 MVP 核心

建议实现：

- 个人 Artifact 明确发布到 Project 的基本流程。
- Project 共享 Artifact 与个人 Conversation/Work 隔离。
- Artifact 正式版本和历史版本。
- 多人/多 Agent 并行修改的独立 Working Copy。
- Working Copy 创建时记录 Base Version。
- 提交时进行乐观并发检查，禁止静默覆盖。
- 冲突候选保留和基础版本差异查看。
- 文本文件基础 Diff；无法可靠合并的格式提供版本选择。
- 简单 Change Set，支持单文件和同一一致性域内多文件修改。
- Work 执行过程中分阶段提交。
- 修改权限与采纳权限分离检查。
- Project 共享视图与个人执行详情分层展示。

### 10.2 暂缓，但保留扩展空间

- Google Docs/Figma 式实时多人协同编辑。
- 所有 Office 格式的结构化合并。
- 图片/设计稿的对象级合并。
- 通用语义冲突检测和自动决策。
- 跨多个 Repository/存储系统的原子事务。
- 复杂 Git 工作流可视化和完整代码 Review 产品。
- 高级资源锁、租约和冲突仲裁策略。
- 复杂资源 ACL 和企业级审批矩阵。

暂缓不代表产品永久不做。

## 11. 关键不变量

1. 正式 Artifact 当前版本不能被并发候选静默覆盖。
2. 每个 Working Copy 必须保留明确的基础版本。
3. 冲突发生时，当前正式版本不变，候选修改必须保留。
4. 冲突解决和合并建议最终采纳时必须重新检查最新版本。
5. 只有被采纳的内容才能更新正式 Artifact Version。
6. 一个 Change Set 默认整体采纳；确认无依赖的独立修改可以先拆分，再分别采纳。
7. Work 可以有多个 Change Set，并可分阶段提交。
8. Change Set 不等于 Work、Artifact Version、Workspace Revision 或 Git Commit。
9. 跨存储域不承诺原子提交；部分成功必须如实表达。
10. 人和 Agent 使用同一套版本保护与权限规则。
11. Work 负责人不自动获得资源写入/采纳权限。
12. Git 是可选机制，不是 Project 使用 Artifact 的前提。
13. 发布成果不等于分享个人 Conversation、Work 或执行上下文。

## 12. Open Questions

以下问题仍需结合 MVP 代码审查和后续交互设计确认：

1. 个人 Artifact 发布到 Project 后，个人侧与项目侧 Artifact 的 ID、版本链和来源关系如何表达。
2. 项目 Artifact 的创建者、管理者、资源负责人和采纳者如何配置。
3. Working Copy 的可见范围：仅创建者、Work 参与者，还是项目中有特定权限的成员。
4. 用户手动编辑、Agent 执行和外部工具修改如何统一进入 Working Copy/提交路径。
5. 同一用户在多个 Conversation 中并行修改同一 Artifact 时，如何展示和恢复这些工作副本。
6. 基础 Diff 在 MVP 中支持哪些文本格式和最大文件规模。
7. Change Set 的依赖关系由 Agent 提议、用户指定，还是两者都支持。
8. 跨存储域部分采纳后的恢复、补偿和用户交互策略。
9. Git 关联后，Artifact Version 与 Commit 的映射粒度及多仓库关联方式。
10. 外部系统中的记录、数据库和其他非文件资源如何纳入类似的并发修改/变更提交流程。

## 13. 相关文档

- [Artifact & Workspace 设计](./artifact-workspace-design.md)：Artifact、Version、Workspace、Revision、Change 和文件管理基础。
- [Domain Model Overview](./domain-model.md)：Project、Work、Execution、Artifact 等领域边界。
- [Product Design Decision Log](./decision-log.md)：已确认决策和待讨论问题。
- [Collaboration History & Agent Context Design](./collaboration-history-context-design.md)：团队历史、Agent 上下文和信息可见性边界。
