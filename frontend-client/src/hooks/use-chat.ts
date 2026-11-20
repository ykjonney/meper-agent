import { useCallback, useEffect, useRef, useState } from 'react'

import {
  dismissInterrupt,
  getSessionFile,
  getUploadedFile,
  listMessages,
  stopAgentStream,
  streamConfirmation,
  streamMessage,
  uploadSessionFile,
} from '../api/chat'
import { authorizeApp, parseUnboundMarker } from '../api/authorizations'
import {
  DISMISSED_CLARIFICATION_TEXT,
  type AttachmentView,
  type ChatMessage,
  type ContentBlock,
  type HitlState,
  type MessageRecord,
  type StreamEvent,
  type TimelineEntry,
  type ToolRun,
} from '../types'

/** 生成 UUID。crypto.randomUUID 在非安全上下文（如非 localhost 的 HTTP）
 * 下不可用，这里退化为随机 UUID v4，保证发送流程在任何环境都能跑。 */
function genId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

const OUTPUT_PATH_RE = /\boutput\/([^\s"'<>)\\]+\.[A-Za-z0-9]+)/g
const FILE_BLOCK_RE =
  /<file_hint\b[^>]*>[\s\S]*?<\/file_hint>|<file\b[^>]*\/>|<file\b[^>]*>[\s\S]*?<\/file>/g
const FILE_NAME_RE = /<file\s+name="([^"]+)"\s+mime="([^"]+)"/g

function outputAttachments(text: string): AttachmentView[] {
  const seen = new Set<string>()
  const result: AttachmentView[] = []
  for (const match of text.matchAll(OUTPUT_PATH_RE)) {
    const rel = match[1]
    if (!rel || seen.has(rel)) continue
    seen.add(rel)
    result.push({
      // id 存完整相对路径（下载时还原 output/ 前缀），name 只显示 basename
      id: `output:${rel}`,
      name: rel.split('/').pop() || rel,
      contentType: 'application/octet-stream',
      kind: /\.(png|jpe?g|gif|webp|svg)$/i.test(rel) ? 'image' : 'file',
      source: 'output',
    })
  }
  return result
}

function userHistoryContent(content: string): {
  text: string
  attachments: AttachmentView[]
} {
  const attachments: AttachmentView[] = []
  let index = 0
  for (const match of content.matchAll(FILE_NAME_RE)) {
    const name = match[1]
    const contentType = match[2]
    if (!name || !contentType) continue
    attachments.push({
      id: `history-file:${index++}:${name}`,
      name,
      contentType,
      kind: contentType.startsWith('image/') ? 'image' : 'file',
      source: 'upload',
    })
  }
  return { text: content.replace(FILE_BLOCK_RE, '').trim(), attachments }
}

/** 从 timeline entries 重建 assistant 消息内容（单次线性遍历，按真实
 *  顺序产出 blocks）。历史加载（fromHistory）与流 done 终态替换共用，
 *  保证两条路径对同一份数据产出完全一致的渲染结构。 */
function rebuildFromTimeline(entries: TimelineEntry[]): {
  blocks: ContentBlock[]
  attachments: Map<string, AttachmentView>
} {
  const blocks: ContentBlock[] = []
  /** key = tool_call id(entry.id),用于和 tool_result(entry.tool_call_id)精确配对。 */
  const pendingById = new Map<string, ToolRun>()
  /** 退化兜底:key = tool_name,用于旧数据(无 id)按名称配对。 */
  const pendingByName = new Map<string, ToolRun>()
  const allTools: ToolRun[] = []
  // 并行批次：连续 tool_call entry（中间无 result/text 隔断）= 同一轮并行调用。
  let lastEntryWasToolCall = false
  let batchCounter = 0
  for (const [index, entry] of entries.entries()) {
    if (entry.type === 'thinking' && entry.content) {
      blocks.push({ type: 'reasoning', text: entry.content })
      lastEntryWasToolCall = false
    } else if (
      (entry.type === 'text' || entry.type === 'final_answer') &&
      entry.content
    ) {
      blocks.push({
        type: 'text',
        text: entry.content,
        final: entry.type === 'final_answer' || entry.final === true,
      })
      lastEntryWasToolCall = false
    } else if (entry.type === 'tool_call' || entry.type === 'tool') {
      const toolCallId = entry.id || entry.tool_call_id || ''
      if (!lastEntryWasToolCall) batchCounter += 1
      const tool: ToolRun = {
        id: `history-tool-${index}`,
        toolCallId,
        name: entry.tool_name || 'tool',
        args: entry.args ? JSON.stringify(entry.args, null, 2) : undefined,
        status: entry.type === 'tool' ? 'complete' : 'running',
        batchId: batchCounter,
      }
      blocks.push({ type: 'tool', tool })
      allTools.push(tool)
      if (entry.type === 'tool_call') {
        if (toolCallId) pendingById.set(toolCallId, tool)
        pendingByName.set(entry.tool_name || 'tool', tool)
      }
      lastEntryWasToolCall = entry.type === 'tool_call'
    } else if (entry.type === 'tool_result') {
      // 优先用 tool_call_id 精确配对;退化兜底用 tool_name
      const resultId = entry.tool_call_id || entry.id || ''
      const matched = (resultId && pendingById.get(resultId)) || pendingByName.get(entry.tool_name || 'tool')
      if (matched) {
        matched.result = entry.content
        // 按 entry.is_error / entry.status 区分:工具执行失败(ToolMessage.status="error")
        // 标 error,旧数据无该字段按正常完成处理。与流式路径(tool_result 事件 status)对齐。
        const isError = entry.is_error === true || entry.status === 'error'
        matched.isError = isError
        matched.status = isError ? 'error' : 'complete'
        matched.durationMs = entry.duration_ms || undefined
        if (resultId) pendingById.delete(resultId)
        pendingByName.delete(entry.tool_name || 'tool')
      }
      lastEntryWasToolCall = false
    }
  }
  // 跨 tool 去重:同名 output 文件常出现在多个 tool_result 里(写文件后被后续
  // tool/agent 回显路径),用 Map 按 id 收敛,与流式路径(acc.attachments.set)对齐。
  const attachments = new Map<string, AttachmentView>()
  for (const tool of allTools) {
    for (const att of outputAttachments(tool.result ?? '')) {
      attachments.set(att.id, att)
    }
  }
  return { blocks, attachments }
}

function fromHistory(record: MessageRecord): ChatMessage {
  if (record.role === 'user') {
    const parsed = userHistoryContent(record.content ?? '')
    const storedAttachments: AttachmentView[] = (record.files ?? []).map(
      (file, index) => ({
        id: file.id || file._id || `history-file-${index}`,
        name: file.name,
        contentType: file.mime_type || 'application/octet-stream',
        kind:
          file.mime_type?.startsWith('image/') ||
          /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(file.name)
            ? 'image'
            : 'file',
        source: 'upload',
      }),
    )
    return {
      id: record.id,
      role: 'user',
      content: parsed.text ? [{ type: 'text', text: parsed.text }] : [],
      // 快捷指令消息：气泡优先展示 display_text（label），content 仅为回退
      displayText: record.display_text || undefined,
      attachments: storedAttachments.length ? storedAttachments : parsed.attachments,
      charts: [],
      status: 'success',
      createdAt: record.created_at ? new Date(record.created_at) : undefined,
    }
  }
  // 单次线性遍历重建 blocks（与流 done 终态替换共用，见 rebuildFromTimeline）。
  const { blocks, attachments: attachmentMap } = rebuildFromTimeline(
    record.timeline_entries ?? [],
  )
  // 兜底:如果没有任何 text block,用 record.content 作为正文(向后兼容旧数据)
  if (!blocks.some((b) => b.type === 'text') && record.content) {
    blocks.push({ type: 'text', text: record.content })
  }
  const attachments = Array.from(attachmentMap.values())
  return {
    id: record.id,
    role: 'assistant',
    content: blocks,
    attachments,
    charts: [],
    status: 'success',
    createdAt: record.created_at ? new Date(record.created_at) : undefined,
    requestId: record.request_id ?? undefined,
    // 过程卡「已完成 · 用时X」数据源。注意单位：落库的 llm/tool_duration 是
    // 浮点秒（UsageMiddleware 累计），这里统一换算成毫秒——与流式 done 的
    // *_duration_ms 同单位，MessageContent 单一换算口径。
    execDuration: record.token_usage
      ? {
          llm: (record.token_usage.llm_duration ?? 0) * 1000,
          tool: (record.token_usage.tool_duration ?? 0) * 1000,
        }
      : undefined,
  }
}

interface AssistantAccumulator {
  id: string
  /** 本轮请求 id——done 事件挂载（消息级反馈轮次键，§8.2） */
  requestId?: string
  /** 按事件到达顺序排列的内容块(保留 text/thinking/tool 的交错顺序)。 */
  blocks: ContentBlock[]
  attachments: Map<string, AttachmentView>
  charts: Map<string, string>
  /** 流内 error 事件记录的错误文本。一旦设置，后续 flush 会保持 error 状态。 */
  errorText?: string
  /** done usage 的毫秒级耗时拆分——flush 时随消息写入（过程卡「已完成 · 用时X」） */
  execDuration?: { llm: number; tool: number }
}

/** 从 blocks 中找出所有 tool 块的 tool 对象(用于附件/chart 提取等)。 */
function allToolsFromBlocks(blocks: ContentBlock[]): ToolRun[] {
  return blocks.filter((b): b is ContentBlock & { type: 'tool' } => b.type === 'tool').map((b) => b.tool)
}

/** 下一个并行批次号 = 消息内现有最大 batchId + 1（从 1 起）。 */
function nextBatchId(blocks: ContentBlock[]): number {
  let max = 0
  for (const b of blocks) {
    if (b.type === 'tool' && (b.tool.batchId ?? 0) > max) max = b.tool.batchId ?? 0
  }
  return max + 1
}

function isImageName(name: string): boolean {
  return /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(name)
}

function isChartOption(source: string): boolean {
  if (new Blob([source]).size > 1024 * 1024) return false
  try {
    const parsed = JSON.parse(source) as { series?: unknown }
    return Array.isArray(parsed.series) && parsed.series.length > 0
  } catch {
    return false
  }
}

export function useChat(
  agentId: string | null,
  sessionId: string | null,
  onFilesChanged: () => void,
  onSessionChanged?: () => void,
) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [running, setRunning] = useState(false)
  const [hitl, setHitl] = useState<HitlState | null>(null)
  // 兜底授权卡关闭后待重发的最后一条用户消息（等 hitl 清空后的重渲染再发）
  const [pendingResend, setPendingResend] = useState<{
    text: string
    displayText?: string
  } | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const accRef = useRef<AssistantAccumulator | null>(null)
  const urlsRef = useRef<Set<string>>(new Set())
  // reloadTick: 后台轮询发现后端落库后 +1，触发主加载 effect 重新完整加载（含图片/chart artifacts）。
  const [reloadTick, setReloadTick] = useState(0)
  // 被流式中切换走的会话：后端任务仍会跑完落库，切回时轮询直到落库。
  const pendingBackgroundRef = useRef<Set<string>>(new Set())
  const prevSessionIdRef = useRef<string | null>(null)
  const runningRef = useRef(false)
  runningRef.current = running

  const revokeUrls = useCallback(() => {
    for (const url of urlsRef.current) URL.revokeObjectURL(url)
    urlsRef.current.clear()
  }, [])

  useEffect(() => {
    let cancelled = false
    // 切换会话：旧会话若仍在生成，标记为后台进行中（后端会继续跑完落库）。
    if (
      prevSessionIdRef.current &&
      prevSessionIdRef.current !== sessionId &&
      runningRef.current
    ) {
      pendingBackgroundRef.current.add(prevSessionIdRef.current)
    }
    prevSessionIdRef.current = sessionId
    abortRef.current?.abort()
    accRef.current = null
    revokeUrls()
    setMessages([])
    setHitl(null)
    setLoadError(null)
    if (!sessionId) return
    setLoading(true)
    listMessages(sessionId)
      .then((records) => {
        if (cancelled) return
        const history = records.map(fromHistory)
        setMessages(history)
        const pending = [...history]
          .reverse()
          .flatMap((message) =>
            message.content
              .filter((b): b is ContentBlock & { type: 'tool' } => b.type === 'tool')
              .map((b) => b.tool)
              .reverse(),
          )
          .find(
            (tool) =>
              (tool.name === 'ask_clarification' ||
                tool.name === 'confirm_workflow') &&
              !tool.result,
          )
        if (pending) {
          let args: Record<string, unknown> = {}
          try {
            args = pending.args ? JSON.parse(pending.args) : {}
          } catch {
            args = {}
          }
          if (pending.name === 'confirm_workflow') {
            // confirm_workflow args: workflow_name / description / params.
            const preview = args.params
            setHitl({
              taskId: pending.id,
              kind: 'workflow_confirmation',
              question: '',
              clarificationType: 'missing_info',
              options: [],
              workflowName: String(args.workflow_name ?? ''),
              workflowDescription: String(args.description ?? ''),
              inputPreview:
                preview && typeof preview === 'object' && !Array.isArray(preview)
                  ? (preview as Record<string, unknown>)
                  : undefined,
            })
          } else {
            const rawOptions = args.options
            // 解析 fields（兼容 JSON 字符串）
            const rawFields = args.fields
            let parsedFields: import('../types').ClarificationField[] | undefined
            if (Array.isArray(rawFields)) {
              parsedFields = rawFields as import('../types').ClarificationField[]
            } else if (typeof rawFields === 'string' && rawFields) {
              try { parsedFields = JSON.parse(rawFields) } catch { /* ignore */ }
            }
            setHitl({
              taskId: pending.id,
              kind: 'clarification',
              question: String(args.question || '请补充信息后继续。'),
              clarificationType: String(args.clarification_type || 'missing_info'),
              context: typeof args.context === 'string' ? args.context : undefined,
              options: Array.isArray(rawOptions)
                ? rawOptions.map(String)
                : typeof rawOptions === 'string'
                  ? (() => {
                      try {
                        const parsed = JSON.parse(rawOptions)
                        return Array.isArray(parsed) ? parsed.map(String) : []
                      } catch {
                        return []
                      }
                    })()
                  : [],
              fields: parsedFields,
            })
          }
        }
        void Promise.all(
          history.map(async (message) => {
            const attachments = await Promise.all(
              message.attachments.map(async (attachment) => {
                if (!isImageName(attachment.name)) return attachment
                try {
                  const blob =
                    attachment.source === 'upload'
                      ? await getUploadedFile(attachment.id)
                      : await getSessionFile(sessionId, attachment.name)
                  if (cancelled) return attachment
                  const url = URL.createObjectURL(blob)
                  urlsRef.current.add(url)
                  return { ...attachment, kind: 'image' as const, url }
                } catch {
                  return attachment
                }
              }),
            )
            const charts: string[] = []
            if (message.role === 'assistant') {
              const tools = allToolsFromBlocks(message.content)
              const outputNames = new Set(
                tools.flatMap((tool) =>
                  // id 存完整相对路径（`output:<rel>`）——basename 显示名拉不到子目录文件
                  outputAttachments(tool.result ?? '').map((item) =>
                    item.id.replace(/^output:/, ''),
                  ),
                ),
              )
              for (const name of outputNames) {
                if (!name.toLowerCase().endsWith('.json')) continue
                try {
                  const raw = await (await getSessionFile(sessionId, name)).text()
                  if (isChartOption(raw)) charts.push(raw.trim())
                } catch {
                  // Non-previewable outputs stay available through the file card.
                }
              }
            }
            return { id: message.id, attachments, charts }
          }),
        ).then((artifacts) => {
          if (cancelled) return
          const byId = new Map(artifacts.map((item) => [item.id, item]))
          setMessages((current) =>
            current.map((message) => {
              const artifact = byId.get(message.id)
              return artifact
                ? {
                    ...message,
                    attachments: artifact.attachments,
                    charts: artifact.charts,
                  }
                : message
            }),
          )
        })
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : '历史消息加载失败')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
      abortRef.current?.abort()
    }
  }, [sessionId, revokeUrls, reloadTick])

  // 切回"后台仍在生成"的会话：轮询 listMessages，后端落库 agent 回复后触发主加载
  // effect 重新完整加载（含图片/chart artifacts）。未落库时探针只看 role，不下载附件。
  useEffect(() => {
    if (!sessionId || !pendingBackgroundRef.current.has(sessionId)) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | null = null
    const startedAt = Date.now()
    const tick = () => {
      if (cancelled) return
      listMessages(sessionId)
        .then((records) => {
          if (cancelled) return
          const lastIsAgent =
            records.length > 0 && records[records.length - 1]?.role === 'agent'
          if (lastIsAgent) {
            pendingBackgroundRef.current.delete(sessionId)
            setReloadTick((t) => t + 1)
          } else if (Date.now() - startedAt < 90000) {
            timer = setTimeout(tick, 1500)
          } else {
            pendingBackgroundRef.current.delete(sessionId)
          }
        })
        .catch(() => {
          pendingBackgroundRef.current.delete(sessionId)
        })
    }
    timer = setTimeout(tick, 1500)
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [sessionId])

  useEffect(() => revokeUrls, [revokeUrls])

  const flush = useCallback((acc: AssistantAccumulator, status: ChatMessage['status'] = 'loading') => {
    // 流内 error 事件记录了错误文本时，后续 flush 一律保持 error 状态并带上 error 字段，
    // 避免被循环内的普通 flush（默认 loading）覆盖丢失。
    const effectiveStatus: ChatMessage['status'] = acc.errorText ? 'error' : status
    const next: ChatMessage = {
      id: acc.id,
      role: 'assistant',
      content: acc.blocks.map((b) => ({ ...b })),
      attachments: Array.from(acc.attachments.values()),
      charts: Array.from(acc.charts.values()),
      status: effectiveStatus,
      error: acc.errorText,
      execDuration: acc.execDuration,
      createdAt: new Date(),
      requestId: acc.requestId,
    }
    setMessages((current) =>
      current.map((message) => (message.id === acc.id ? next : message)),
    )
  }, [])

  const process = useCallback(
    async (events: AsyncGenerator<StreamEvent>, acc: AssistantAccumulator) => {
      // 当前 LLM 轮的 reasoning/text 块引用。thinking/text 的 final 事件
      // （on_chat_model_end）只覆盖本轮引用指向的块；引用失效（tool_call
      // 重置后/新轮无 delta）时丢弃 final——否则权威全量另起新块会把整段
      // 重复一遍（历史 bug 根因）。终态权威由 done 事件的 timeline 整体
      // 对齐（见 done 分支），流内显示只承担过程呈现。tool_call 到达即本
      // 轮结束，重置引用；同轮交错思考块也归并到同一 reasoning 块，
      // 与后端持久化结构（final 合并全部块）一致。
      let reasoningBlock: { type: 'reasoning'; text: string } | null = null
      let textBlock: { type: 'text'; text: string; final?: boolean } | null = null
      // 运行时按需授权兜底：tool_result 错误里带凭证错误标记但 LLM 未调
      // request_app_authorization（interrupt 未发生）时，流结束后弹静态
      // 授权卡（提交绑定后重发最后一条用户消息，而非 resume）。
      let authInterruptShown = false
      let unboundFallback: {
        appId: string
        appName: string
        toolId: string
        errorKind: 'UNBOUND' | 'INVALID'
      } | null = null
      try {
        for await (const event of events) {
          if ((event.type === 'text_delta' || event.type === 'text') && event.content) {
            // text_delta 是流式增量 → 追加（无本轮块时新建）
            // text 是 on_chat_model_end 的完整文本 → 覆盖本轮块（不追加）。
            // 引用已被 tool_call 重置/本轮无 delta 时丢弃 final——它是权威
            // 全量，另起新块会把整段正文重复一遍（重复显示 bug 的根因）；
            // 中间显示交由 delta，终态由 done 的 timeline 整体对齐。
            if (event.type === 'text') {
              if (textBlock) {
                textBlock.text = event.content
                // 后端权威最终回答标记：过程折叠卡据此收起
                textBlock.final = event.final === true
              }
            } else {
              if (!textBlock) {
                textBlock = { type: 'text', text: '' }
                acc.blocks.push(textBlock)
              }
              textBlock.text += event.content
            }
          } else if (
            (event.type === 'thinking' || event.type === 'thinking_delta') &&
            event.content
          ) {
            // 同 text：delta 追加 / final 覆盖本轮块；引用失效时丢弃 final
            //（理由同上，终态由 done 对齐）。
            if (event.type === 'thinking') {
              if (reasoningBlock) reasoningBlock.text = event.content
            } else {
              if (!reasoningBlock) {
                reasoningBlock = { type: 'reasoning', text: '' }
                acc.blocks.push(reasoningBlock)
              }
              reasoningBlock.text += event.content
            }
          } else if (event.type === 'tool_call') {
            const toolCallId = event.id || ''
            const id = `tool-${allToolsFromBlocks(acc.blocks).length + 1}`
            // 并行批次：连续 tool_call（中间无 result 隔断）= 同一轮并行调用，
            // 渲染时合并为「执行了 x 个命令」。新批 = 上一个块不是 tool 块。
            const prevBlock = acc.blocks[acc.blocks.length - 1]
            const batchId =
              prevBlock && prevBlock.type === 'tool' && prevBlock.tool.batchId != null
                ? prevBlock.tool.batchId
                : nextBatchId(acc.blocks)
            acc.blocks.push({
              type: 'tool',
              tool: {
                id,
                toolCallId,
                name: event.tool_name || 'tool',
                args: event.args ? JSON.stringify(event.args, null, 2) : undefined,
                auto: event.auto,
                status: 'running',
                batchId,
              },
            })
            // 本轮 LLM 输出结束（thinking/text final 已在其前到达）：
            // 重置轮内块引用，下一轮思考/正文另起新块。
            reasoningBlock = null
            textBlock = null
          } else if (event.type === 'tool_result') {
            // 优先用 tool_call_id 精确配对;退化兜底:找最后一个 running 的 tool block
            // 注意:不要求 content 非空 —— 工具报错时可能只有 status=error 而 content
            // 为空或很短,仍需据此把工具从 running 改为 error/complete。
            const resultId = event.tool_call_id || ''
            const toolBlock = resultId
              ? [...acc.blocks]
                  .reverse()
                  .find(
                    (b): b is ContentBlock & { type: 'tool' } =>
                      b.type === 'tool' && b.tool.toolCallId === resultId,
                  )
              : [...acc.blocks]
                  .reverse()
                  .find(
                    (b): b is ContentBlock & { type: 'tool' } =>
                      b.type === 'tool' && b.tool.status === 'running',
                  )
            const isError = event.status === 'error'
            if (toolBlock) {
              toolBlock.tool.result = event.content
              toolBlock.tool.isError = isError
              toolBlock.tool.status = isError ? 'error' : 'complete'
              toolBlock.tool.durationMs = event.duration_ms || undefined
            }
            // MCP 凭证错误兜底识别：记录待授权应用（若 LLM 已走
            // request_app_authorization interrupt，此记录在 done 时不生效）
            if (isError) {
              const marker = parseUnboundMarker(event.content)
              if (marker) {
                unboundFallback = {
                  appId: marker.appId,
                  appName: marker.appName,
                  toolId: toolBlock?.tool.id ?? '',
                  errorKind: marker.errorKind,
                }
              }
            }
            for (const attachment of outputAttachments(event.content ?? '')) {
              acc.attachments.set(attachment.id, attachment)
              // 拉取文件内容用完整相对路径（id 里），basename 只用于显示
              const rel = attachment.id.replace(/^output:/, '')
              if (isImageName(attachment.name)) {
                try {
                  const blob = await getSessionFile(sessionId!, rel)
                  const url = URL.createObjectURL(blob)
                  urlsRef.current.add(url)
                  acc.attachments.set(attachment.id, { ...attachment, url })
                } catch {
                  // The file remains downloadable even when inline preview fails.
                }
              } else if (attachment.name.toLowerCase().endsWith('.json')) {
                try {
                  const raw = await (
                    await getSessionFile(sessionId!, rel)
                  ).text()
                  if (isChartOption(raw)) {
                    acc.charts.set(attachment.name, raw.trim())
                  }
                } catch {
                  // A normal JSON output is still shown as a downloadable file.
                }
              }
            }
            onFilesChanged()
          } else if (event.type === 'interrupt') {
            // The interrupt may come from ask_clarification (kind=clarification),
            // confirm_workflow (kind=workflow_confirmation) or
            // request_app_authorization (kind=app_authorization). Find the
            // pending tool block that triggered it to grab its id.
            const interruptTool = [...acc.blocks]
              .reverse()
              .find(
                (b) =>
                  b.type === 'tool' &&
                  (b.tool.name === 'ask_clarification' ||
                    b.tool.name === 'confirm_workflow' ||
                    b.tool.name === 'request_app_authorization') &&
                  !b.tool.result,
              )
            const taskId =
              (interruptTool?.type === 'tool' && interruptTool.tool.id) || event.interrupt_id || ''
            if (event.kind === 'workflow_confirmation') {
              setHitl({
                taskId,
                kind: 'workflow_confirmation',
                question: '',
                clarificationType: 'missing_info',
                options: [],
                workflowName: event.workflow_name ?? '',
                workflowDescription: event.workflow_description ?? '',
                inputPreview: event.input_preview ?? undefined,
              })
            } else if (event.kind === 'app_authorization') {
              // 运行时按需授权卡：用户在表单里完成绑定（凭证只走授权 API），
              // 成功后 resume 恢复原轮执行，agent 重试刚才失败的工具。
              authInterruptShown = true
              setHitl({
                taskId,
                kind: 'app_authorization',
                question: '',
                clarificationType: 'missing_info',
                options: [],
                appId: event.app_id ?? '',
                appName: event.app_name ?? '',
                reason: event.reason ?? '',
              })
            } else {
              setHitl({
                taskId,
                kind: 'clarification',
                question: event.question ?? '请补充信息后继续。',
                clarificationType: event.clarification_type ?? 'missing_info',
                context: event.context ?? undefined,
                options: event.options ?? [],
                fields: event.fields ?? undefined,
              })
            }
            flush(acc, 'success')
            setRunning(false)
            return
          } else if (event.done) {
            acc.requestId = event.request_id  // §8.2 消息级反馈轮次键
            // 过程卡「已完成 · 用时X」数据源（done usage 的毫秒级耗时拆分）。
            // 写入 acc 随 flush 落到消息——单独 setMessages 会被随后的
            // 权威终态 flush 整体替换覆盖（用时刷新前不显示的根因）。
            if (event.usage && (event.usage.llm_duration_ms != null || event.usage.tool_duration_ms != null)) {
              acc.execDuration = {
                llm: event.usage.llm_duration_ms ?? 0,
                tool: event.usage.tool_duration_ms ?? 0,
              }
            }
            // 权威终态对齐：done 携带与落库同源的 timeline，整体替换流式
            // 累加结果——无论流过程中发生何种漂移（resume 重放/事件重复），
            // 流结束瞬间与刷新后看到的内容必然一致。旧后端不带 timeline
            // 时走原有流式累加结果。
            if (Array.isArray(event.timeline)) {
              const rebuilt = rebuildFromTimeline(event.timeline)
              acc.blocks = rebuilt.blocks
              for (const [id, att] of rebuilt.attachments) {
                // 保留流式期间已创建的本地 objectURL（重建结果只有文件名）
                acc.attachments.set(id, { ...att, url: acc.attachments.get(id)?.url })
              }
            }
            // 流结束但仍有工具停在 running:说明没收到它的 tool_result(异常中断)。
            // 诚实地标为 error 并补提示文案,而不是伪装成 complete 误导用户。
            for (const block of acc.blocks) {
              if (block.type === 'tool' && block.tool.status === 'running') {
                block.tool.status = 'error'
                block.tool.isError = true
                if (!block.tool.result) {
                  block.tool.result = '工具执行异常,未收到结果'
                }
              }
            }
            // 授权兜底卡：LLM 未调 request_app_authorization 就结束了本轮，
            // 但确有凭证错误 —— 弹静态授权卡（提交绑定后重发消息）。
            if (unboundFallback && !authInterruptShown) {
              setHitl({
                taskId: unboundFallback.toolId,
                kind: 'app_authorization',
                question: '',
                clarificationType: 'missing_info',
                options: [],
                appId: unboundFallback.appId,
                appName: unboundFallback.appName,
                reason: '',
                fallback: true,
                errorKind: unboundFallback.errorKind,
              })
            }
            flush(acc, 'success')
            onFilesChanged()
            return
          } else if (event.type === 'error') {
            // 不 throw 中断流：记录错误到当前消息，后续仍可能有事件。
            // errorText 写入 acc，循环内的后续 flush 会保持 error 状态。
            const errContent = event.content || 'Agent 执行失败'
            if (!acc.errorText) acc.errorText = errContent
            flush(acc)
          }
          flush(acc)
        }
        flush(acc, 'success')
      } catch (error: unknown) {
        const aborted = error instanceof DOMException && error.name === 'AbortError'
        setMessages((current) =>
          current.map((message) =>
            message.id === acc.id
              ? {
                  ...message,
                  status: aborted ? 'abort' : 'error',
                  error: aborted
                    ? '已停止生成'
                    : error instanceof Error
                      ? error.message
                      : '生成失败',
                }
              : message,
          ),
        )
      }
    },
    [flush, onFilesChanged, sessionId],
  )

  const send = useCallback(
    async (text: string, files: File[], displayText?: string) => {
      if (!agentId || !sessionId || running || hitl) return
      const trimmed = text.trim()
      if (!trimmed && files.length === 0) return
      setRunning(true)
      const userId = genId()
      const assistantId = genId()
      const attachments: AttachmentView[] = files.map((file) => {
        const url = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined
        if (url) urlsRef.current.add(url)
        return {
          id: `local:${genId()}`,
          name: file.name,
          contentType: file.type || 'application/octet-stream',
          kind: file.type.startsWith('image/') ? 'image' : 'file',
          url,
          source: 'local',
        }
      })
      const acc: AssistantAccumulator = {
        id: assistantId,
        blocks: [],
        attachments: new Map(),
        charts: new Map(),
      }
      accRef.current = acc
      setMessages((current) => [
        ...current,
        {
          id: userId,
          role: 'user',
          content: trimmed ? [{ type: 'text', text: trimmed }] : [],
          displayText,
          attachments,
          charts: [],
          status: 'success',
          createdAt: new Date(),
        },
        {
          id: assistantId,
          role: 'assistant',
          content: [],
          attachments: [],
          charts: [],
          status: 'loading',
          createdAt: new Date(),
        },
      ])
      const controller = new AbortController()
      abortRef.current = controller
      try {
        const uploaded = await Promise.all(
          files.map((file) => uploadSessionFile(sessionId, file)),
        )
        setMessages((current) =>
          current.map((message) =>
            message.id === userId
              ? {
                  ...message,
                  attachments: message.attachments.map((attachment, index) => {
                    const stored = uploaded[index]
                    return stored
                      ? {
                          ...attachment,
                          id: stored.id,
                          name: stored.name,
                          contentType: stored.mime,
                          source: 'upload' as const,
                        }
                      : attachment
                  }),
                }
              : message,
          ),
        )
        await process(
          streamMessage(
            agentId,
            sessionId,
            trimmed,
            uploaded.map((file) => file.id),
            uploaded.map((file) => file.path),
            controller.signal,
            displayText,
            // 思考档位：ChatView 的档位选择器持久化到 localStorage，这里直读
            localStorage.getItem('meper_client_thinking_level') || undefined,
          ),
          acc,
        )
      } catch (error: unknown) {
        setMessages((current) =>
          current.map((message) =>
            message.id === assistantId
              ? {
                  ...message,
                  status: 'error',
                  error: error instanceof Error ? error.message : '附件上传失败',
                }
              : message,
          ),
        )
      } finally {
        setRunning(false)
        abortRef.current = null
        // 触发会话列表刷新:后端会根据第一条消息生成标题,需要回流到侧边栏
        onSessionChanged?.()
      }
    },
    [agentId, hitl, onSessionChanged, process, running, sessionId],
  )

  const answerClarification = useCallback(
    async (answer: string) => {
      if (!agentId || !sessionId || !hitl || running) return
      const clarificationToolId = hitl.taskId
      const acc = accRef.current ?? {
        id: genId(),
        blocks: [] as ContentBlock[],
        attachments: new Map<string, AttachmentView>(),
        charts: new Map<string, string>(),
      }
      if (!accRef.current) {
        accRef.current = acc
        setMessages((current) => [
          ...current,
          {
            id: acc.id,
            role: 'assistant',
            content: [],
            attachments: [],
            charts: [],
            status: 'loading',
          },
        ])
      }
      const controller = new AbortController()
      abortRef.current = controller
      setMessages((current) =>
        current.map((message) => ({
          ...message,
          content: message.content.map((block) =>
            block.type === 'tool' && block.tool.id === clarificationToolId
              ? { ...block, tool: { ...block.tool, result: answer, status: 'complete' as const } }
              : block,
          ),
        })),
      )
      setHitl(null)
      setRunning(true)
      try {
        await process(
          streamConfirmation(agentId, sessionId, answer, controller.signal),
          acc,
        )
      } finally {
        setRunning(false)
        abortRef.current = null
        // 触发会话列表刷新:后端会根据第一条消息生成标题,需要回流到侧边栏
        onSessionChanged?.()
      }
    },
    [agentId, hitl, onSessionChanged, process, running, sessionId],
  )

  // 忽略待答的澄清/确认卡片（不回答）：持久化忽略标记（后端合成
  // tool_result，刷新后不复活），本地关闭 HITL 态——输入框恢复普通发送，
  // 之后的消息/附件走普通 stream 新一轮。
  const dismissClarification = useCallback(async () => {
    if (!agentId || !sessionId || !hitl || running) return
    const clarificationToolId = hitl.taskId
    try {
      await dismissInterrupt(agentId, sessionId)
    } catch {
      // 网络失败保持待答态，用户可重试或继续作答。
      return
    }
    setMessages((current) =>
      current.map((message) => ({
        ...message,
        content: message.content.map((block) =>
          block.type === 'tool' && block.tool.id === clarificationToolId
            ? {
                ...block,
                tool: {
                  ...block.tool,
                  result: DISMISSED_CLARIFICATION_TEXT,
                  status: 'complete' as const,
                },
              }
            : block,
        ),
      })),
    )
    setHitl(null)
  }, [agentId, hitl, running, sessionId])

  // cancel 需要当前 agentId，但为了保持回调 identity 稳定用 ref 同步（与 runningRef 同模式）。
  const cancelAgentRef = useRef<string | null>(agentId)
  cancelAgentRef.current = agentId

  const cancel = useCallback(() => {
    // 先通知服务端停止生成（mid-stream abort：立即打断 LLM token 流/工具执行，
    // 半截回复不落库，可直接开始新对话），再断本地 SSE 连接。
    // 服务端调用是 fire-and-forget——409（已结束）等失败不影响本地停止。
    // 注意：会话切换时的内部 abort（不走 cancel）不通知服务端，后台任务
    // 跑完落库是刻意语义（切回会话能看到完整回复）。
    if (cancelAgentRef.current) void stopAgentStream(cancelAgentRef.current)
    abortRef.current?.abort()
  }, [])

  // ── 语音桥接：VoiceComposer 的 WS 事件写入同一条消息流 ──────────────
  // 语音期间 running=true（send 的早退条件天然互斥：语音 turn 中不能发文本，
  // 文本流式中麦克风按钮也被禁用）。turn.end 复用 reloadTick 全量重载路径
  // （图片/chart artifacts、hitl 恢复都走它）。
  const voiceAccRef = useRef<AssistantAccumulator | null>(null)

  const voiceAppendUserMessage = useCallback((text: string) => {
    const trimmed = text.trim()
    if (!trimmed) return
    setMessages((current) => [
      ...current,
      {
        id: genId(),
        role: 'user',
        content: [{ type: 'text', text: trimmed }],
        attachments: [],
        charts: [],
        status: 'success',
        createdAt: new Date(),
      },
    ])
  }, [])

  const voiceBeginAssistantTurn = useCallback(() => {
    const acc: AssistantAccumulator = {
      id: genId(),
      blocks: [],
      attachments: new Map(),
      charts: new Map(),
    }
    voiceAccRef.current = acc
    setRunning(true)
    setMessages((current) => [
      ...current,
      {
        id: acc.id,
        role: 'assistant',
        content: [],
        attachments: [],
        charts: [],
        status: 'loading',
        createdAt: new Date(),
      },
    ])
  }, [])

  const voiceAppendDelta = useCallback(
    (delta: string) => {
      const acc = voiceAccRef.current
      if (!acc || !delta) return
      const last = acc.blocks[acc.blocks.length - 1]
      if (last && last.type === 'text') {
        last.text += delta
      } else {
        acc.blocks.push({ type: 'text', text: delta })
      }
      flush(acc)
    },
    [flush],
  )

  const voiceFinishTurn = useCallback(() => {
    const acc = voiceAccRef.current
    if (acc) {
      flush(acc, 'success')
      voiceAccRef.current = null
    }
    setRunning(false)
    onFilesChanged()
    onSessionChanged?.()
    setReloadTick((tick) => tick + 1)
  }, [flush, onFilesChanged, onSessionChanged])

  const voiceAbort = useCallback(() => {
    // 语音出错/退出输入模式：清占位状态，不动消息（下一句会重开 turn）。
    voiceAccRef.current = null
    setRunning(false)
  }, [])

  // ── 运行时按需授权卡提交：绑定凭证（只走授权 API，不进对话）──────
  // 成功后：
  // - interrupt 卡（fallback !== true）：resume 恢复原轮，agent 重试工具；
  // - 兜底卡（fallback === true）：LLM 未挂起，重发最后一条用户消息开新轮。
  // 返回错误消息字符串供卡片展示；成功返回 null。
  const answerAppAuthorization = useCallback(
    async (username: string, password: string): Promise<string | null> => {
      if (!hitl || hitl.kind !== 'app_authorization' || !hitl.appId || running) {
        return '当前状态无法授权'
      }
      const { appId, appName, fallback } = hitl
      try {
        await authorizeApp(appId, { username, password })
      } catch (error) {
        return error instanceof Error ? error.message : '授权失败，请检查账号密码'
      }
      if (fallback) {
        // 兜底卡：关闭卡片后重发最后一条用户消息（凭证已就位，新轮生效）。
        // 注意不能直接调 send——其闭包里的 hitl 仍是当前卡（setHitl(null)
        // 尚未重渲染），guard 会拦截。经 pendingResend 等待重渲染后发送。
        const lastUser = [...messages].reverse().find((message) => message.role === 'user')
        const lastUserText = lastUser?.content
          .map((block) => (block.type === 'text' ? block.text : ''))
          .join(' ')
          .trim()
        setHitl(null)
        if (lastUserText) {
          setPendingResend({ text: lastUserText, displayText: lastUser?.displayText })
        }
        return null
      }
      await answerClarification(
        `用户已完成应用「${appName}」的授权，请继续执行任务（重试刚才失败的工具）。`,
      )
      return null
    },
    [answerClarification, hitl, messages, running, send],
  )

  // ── 授权卡「暂不授权」：拒绝而非静默忽略 ────────────────────────────
  // 澄清卡的「忽略」语义是结束本轮等新输入，但授权被拒后模型应当优雅
  // 降级（说明做不了什么、给替代方案）——所以这里 resume 一条拒绝答复
  // 让原轮继续，而不是 dismiss 静默收场（对话会显得"卡死"）。
  // 兜底卡（fallback）没有挂起的 interrupt，本地关闭即可。
  const declineAppAuthorization = useCallback(async () => {
    if (!hitl || hitl.kind !== 'app_authorization' || running) return
    if (hitl.fallback) {
      setHitl(null)
      return
    }
    await answerClarification(
      `用户选择暂不授权应用「${hitl.appName ?? ''}」。请不要再调用该应用的相关工具，` +
        '向用户简要说明无法完成该任务的原因，并在可行时提供替代方案。',
    )
  }, [answerClarification, hitl, running])

  // 兜底卡关闭后的延迟重发：等 hitl 实际清空（重渲染完成）再发送。
  useEffect(() => {
    if (!pendingResend || hitl || running) return
    setPendingResend(null)
    void send(pendingResend.text, [], pendingResend.displayText)
  }, [pendingResend, hitl, running, send])

  return {
    messages,
    loading,
    running,
    hitl,
    loadError,
    send,
    cancel,
    answerClarification,
    answerAppAuthorization,
    declineAppAuthorization,
    dismissClarification,
    voiceAppendUserMessage,
    voiceBeginAssistantTurn,
    voiceAppendDelta,
    voiceFinishTurn,
    voiceAbort,
  }
}
