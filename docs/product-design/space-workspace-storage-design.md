# Space / Workspace / Storage / Sandbox

## 1. 产品概念

- **Personal Space**：用户的长期个人文件空间。
- **Project Space**：Project 成员按权限协作使用的长期文件空间。
- **Workspace**：Bot 或用户访问、浏览和操作一个或多个授权 Space 的能力/接口，不是 Worker 本机目录，也不是独立持久化对象。
- **Storage**：负责文件长期持久化。
- **Sandbox**：执行代码、命令和工具时使用的隔离环境，可销毁和重建。

用户不需要理解 Artifact、Working Copy、Change Set 等额外文件系统概念才能完成普通文件操作。

## 2. 核心边界

- Space 是长期资源边界；Context 是执行与信息边界。
- 多个 Context 可在授权范围内访问同一个 Space，不因 Context 分离自动创建文件副本。
- Sandbox 只挂载当前执行被授权访问的 Space 或子目录。
- Sandbox 本地盘用于缓存、临时文件和执行中间产物，不作为长期数据唯一副本。
- Sandbox 销毁不影响 Space 中的持久化文件。
- Project 关联不自动赋予访问 Personal Space 的权限。

## 3. MVP 文件协作模型

MVP 采用 Space 级单写多读：
- 同一 Space 同一时刻只有一个有效写入者。
- 多个 Worker 间的写入协调必须可靠生效。
- 旧写入者未被可靠隔离前，不得将写入权交给新 Worker。
- 普通文件采用乐观并发检查，冲突不得静默覆盖。
- 代码仓库优先使用 Git 分支、提交和 Git 自身的冲突处理，不重新实现 Git Merge。
- 不默认创建每个 Execution 的 Working Copy。

## 4. Storage 与多节点

目标是让 Workspace 不再依赖单个应用节点的本地文件系统，支持多 Worker、多 Sandbox 和大仓库快速挂载。

候选方向：
- 对象存储作为持久化数据层。
- 提供 POSIX / 文件系统访问语义的共享文件层。
- Sandbox 通过挂载或缓存访问授权 Space。
- 元数据服务和对象存储都需要高可用、备份与恢复策略。

**JuiceFS + S3 是优先验证方案，不是最终技术选型。**

MongoDB 等业务数据库管理 Space、成员、权限、配额、Provider 等业务元数据，不维护第二份完整文件树权威副本。

## 5. 并发与故障要求

- 写入协调需要跨 Worker，不能只依赖进程内锁。
- 需要 Lease / fencing 或等价机制，防止旧 Worker 在失去写权限后继续覆盖。
- 网络分区、Worker 崩溃和租约过期时，优先保证数据一致性，不静默接受双写。
- 备份、恢复、迁移和存储故障恢复必须有明确策略。
- 文件版本、回收站和历史恢复的 MVP 最低能力仍待决定。

## 6. 明确不作为 MVP 前提

独立 Artifact 工作台、通用 Working Copy / Change Set / Merge 产品模型、所有文件 Git 化管理、多种 Workspace / Sandbox Provider、自动跨 Space 复制或隐式共享。

## 7. 未决事项

JuiceFS + S3 的验证结果、元数据服务方案、挂载性能目标、写入 Lease / fencing 细节、备份恢复目标、文件版本与回收站要求，统一见 [未解决问题](./open-questions.md)。
