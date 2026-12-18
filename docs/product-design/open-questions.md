# 未解决问题（Open Questions）

> 本文只收录尚未拍板、需要进一步讨论或验证的问题。列入本文不代表纳入 MVP。问题关闭后，将结论写入决策记录并从本清单移除。

## P0：影响核心产品行为

### OQ-01：Organization Bot 的 Main Chat 可见性
- 获授权成员是否都能查看 Main Chat 中的全部消息？
- 是否存在私人委托或仅 requester 可见的消息/Work？
- Bot 在共享 Main Chat 中回复的进度与结果，是否默认对所有成员可见？

### OQ-02：Organization Bot 的 Work 可见性与参与权限
- Work 默认对创建者、请求者、Bot Owner、Project 成员中的哪些主体可见？
- 多人共同参与 Work 时，谁能修改目标、追加指令、取消、恢复或归档？
- 成员离开 Organization / Project 后，是否保留其历史访问权？

### OQ-03：Main Context 与 Background Context 生命周期
- Background Context 在 Work 完成后保留多久，何时归档或清理？
- 一个 Background Context 是否可承载多个 Work，还是 MVP 先采用一对一？
- 用户从 Main Chat 发起任务时，何时创建 Background Context，如何处理后续追加指令？

### OQ-04：Main Context 消息并发与打断
- 用户新消息到达时，正在进行的交互 Execution 是等待、让出还是中断？
- Bot-to-Bot 消息队列的优先级、过期、重试和去重规则是什么？
- 用户消息与 Bot 消息同时到达时如何排序？

### OQ-05：Work 生命周期细节
- Work 是否需要 Pause / Resume，还是统一用 Blocked 表达等待？
- Work 的目标、约束和验收标准在执行中允许如何修改？
- Work 失败后继续、重新规划、重试和终止的交互如何区分？
- Work 完成后是否允许重新打开？

### OQ-06：Bot-to-Bot 消息协议
- 接收确认、拒绝、超时、重试、去重和结果关联的最小协议是什么？
- 嵌套委派是否限制深度与并发？
- 发送方取消请求时，接收方正在执行的工作如何响应？
- 何时应回复消息，何时应创建 Work？

## P1：影响协作、安全与可运维性

### OQ-07：危险操作的额外授权
- 哪些操作需要用户确认？
- 确认是一次性授权还是可复用授权？
- Organization Policy 是否可以要求更严格的确认？
> 当前已确认 Bot 与 User / Organization 基础资源权限一致；此问题只讨论高风险操作的额外授权，不重新建立一套 Bot 权限模型。

### OQ-08：Memory 生命周期与边界
- User Memory 与 Bot Memory 如何区分、谁能查看和修改？
- Bot Memory 的提议、审核、更新和删除规则是什么？
- Project Memory 冲突、过期、撤销权限和来源删除如何处理？
- Memory 保留期限与用户删除请求如何传播？

### OQ-09：历史、活动与审计
- Message、Work、Execution、Routine Run、操作审计分别保留多久？
- 用户查询“Bot 最近做了什么”需要支持哪些筛选和时间范围？
- 哪些执行细节对用户可见，哪些仅对管理员或审计角色可见？
- 删除 Bot、User 或 Organization 时如何处理关联历史？

### OQ-10：Routine 与 Event
- MVP 首批支持哪些 Provider 和 Trigger？
- Connection 属于 User 还是 Organization，如何授权给 Routine 使用？
- 同一 Routine 多 Trigger 在短时间内触发时，是否允许并行 Run？
- Run 的重试、幂等、过期和失败恢复规则是什么？
- 事件与 Run 的保留期限如何确定？

### OQ-11：Space 文件协作与恢复
- Space 级单写多读的 Lease / fencing 机制如何实现？
- 文件版本、回收站和误删恢复的 MVP 最低能力是什么？
- 备份、恢复、RPO / RTO 目标是什么？
- Personal Space 与 Project Space 之间复制、移动和分享的权限语义是什么？

### OQ-12：Workspace / Storage 技术选型
- JuiceFS + S3 在目标部署环境下的性能、可靠性和运维成本是否满足要求？
- 元数据服务如何部署、备份和恢复？
- 大型代码仓库首次挂载、缓存命中和多 Sandbox 并发访问的目标指标是什么？

## P2：MVP 范围与后续演进

### OQ-13：MVP 的 Organization / Project 协作范围
- 首期需要支持哪些成员角色、邀请、移除和权限操作？
- Project 是否必须支持多个 Bot 与多个 Space？
- Personal Bot 在 MVP 是否完全不支持分享？（当前仅为建议，尚未形成最终决策。）

### OQ-14：Skills / Tools / Connectors
- MVP 必须内置哪些基础能力？
- 用户与组织如何配置、授权、撤销和管理连接器？
- Skill 的版本、来源与依赖安全需要做到什么程度？

### OQ-15：Search 与知识检索
- MVP 搜索只覆盖 Space 文件，还是同时覆盖 Main Chat、Work 和 Project Memory？
- 跨 Context 检索的权限过滤和引用呈现如何实现？

### OQ-16：Usage、配额与通知
- MVP 是否需要用户可见的用量页面，还是先保证底层计量？
- User、Organization、Bot、Work、Routine 和 Execution 的成本如何归因？
- 后台 Work 的进度、阻塞和完成通知支持哪些渠道？

### OQ-17：Onboarding 与数据生命周期
- 首期是否支持公开注册、自助创建 Organization 和邀请成员？
- 用户、Bot、Organization、Project 的删除、导出与迁移需要覆盖哪些对象？
- 数据保留和永久删除如何满足企业要求？

## 暂缓，不作为当前阻塞项

- 独立 Artifact / Deliverables 工作台。
- 高级 DAG、Agent Team、动态 Agent Discovery。
- Task Revision、Attempt、Coordinator 和复杂 Plan Runtime。
- Marketplace 与公共生态分发。
- 多种 Sandbox / Workspace Provider。
- 完整商业订阅、计费与企业自助部署。
- 丰富多模态、语音和跨设备体验。

## 处理规则

1. 每次只讨论一个明确问题或一组紧密相关的问题。
2. 用户确认后，更新决策记录和对应专题文档。
3. 删除已关闭的问题，不把已确认结论留在 Open Questions。
4. 只有确认属于 MVP 的问题才进入 MVP 规格与实施清单。
