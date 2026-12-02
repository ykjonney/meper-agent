import {
  ApartmentOutlined,
  BarChartOutlined,
  BranchesOutlined,
  BookOutlined,
  BulbOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  CodeOutlined,
  CopyOutlined,
  DatabaseOutlined,
  EditOutlined,
  CloseOutlined,
  FileOutlined,
  FileSearchOutlined,
  FileTextOutlined,
  DownloadOutlined,
  FolderOpenOutlined,
  FormOutlined,
  GlobalOutlined,
  LinkOutlined,
  LoadingOutlined,
  OrderedListOutlined,
  QuestionCircleOutlined,
  RedoOutlined,
  RobotOutlined,
  SafetyCertificateOutlined,
  CheckOutlined,
  SearchOutlined,
  TeamOutlined,
  ToolOutlined,
} from '@ant-design/icons'
import { Mermaid } from '@ant-design/x'
import { App, Button, Collapse, Image, Modal, Tag, Tooltip, Typography } from 'antd'
import { isValidElement, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

import { downloadSessionFile, downloadUploadedFile, getSessionFile } from '../api/chat'
import {
  DISMISSED_CLARIFICATION_TEXT,
  type AttachmentView,
  type ChatMessage,
  type ContentBlock,
  type ToolRun,
} from '../types'
import { ChartBlock } from './ChartBlock'
import { parseTaskCreated } from './WorkflowTaskCard'
import { WorkflowTaskInlineCard } from './WorkflowTaskInlineCard'

/** 特殊工具:不参与聚合,各自独立渲染(WorkflowTaskCard / chat 层 HITL)。
 *  todo_write 不在此列——它在 MessageContent 入口被整体滤除（走顶栏胶囊）。 */
const SPECIAL_TOOLS = new Set([
  'dispatch_workflow',
  'ask_clarification',
  'confirm_workflow',
  'request_app_authorization',
  'delegate_to_subagent',
])

/** 一段连续的普通工具分组。特殊工具作为独立的 ToolRun 单独渲染,打断聚合。 */
type ToolGroup =
  | { kind: 'group'; tools: ToolRun[] }
  | { kind: 'single'; tool: ToolRun }

/** 渲染段:把 content blocks 拆成有序的渲染单元,保留 text/reasoning/tool 的交错顺序。 */
type RenderSegment =
  | { kind: 'text'; text: string }
  | { kind: 'reasoning'; text: string }
  | { kind: 'tools'; group: ToolGroup }

/** 遍历 content blocks,产出按原始顺序排列的渲染段。
 * - text block → text 段(Markdown)
 * - reasoning block → reasoning 段(思考过程 Collapse)
 * - 连续的 tool block → 用 groupTools 聚合(≥2 个普通工具合成一个卡片)
 * text 和 reasoning 不合并,各自独立成段。 */
function toRenderSegments(blocks: ContentBlock[]): RenderSegment[] {
  const segments: RenderSegment[] = []
  let toolBuffer: ToolRun[] = []
  const flushTools = () => {
    if (!toolBuffer.length) return
    for (const group of groupTools(toolBuffer)) {
      segments.push({ kind: 'tools', group })
    }
    toolBuffer = []
  }
  for (const block of blocks) {
    if (block.type === 'tool') {
      toolBuffer.push(block.tool)
    } else {
      flushTools()
      segments.push(
        block.type === 'text'
          ? { kind: 'text', text: block.text }
          : { kind: 'reasoning', text: block.text },
      )
    }
  }
  flushTools()
  return segments
}

/** 共享的 react-markdown components 配置(无光标)。 */
const MARKDOWN_COMPONENTS: Components = {
  a: ({ href, children: label }) => (
    <a href={href} target="_blank" rel="noreferrer">
      {label}
    </a>
  ),
  code: ({ className, children: codeChildren, ...props }) => {
    const language = /language-([^\s]+)/.exec(className ?? '')?.[1]
    const source = String(codeChildren).replace(/\n$/, '')
    if (language === 'echarts' || language === 'chart') {
      return <ChartBlock source={source} />
    }
    if (language === 'mermaid') {
      return <Mermaid>{source}</Mermaid>
    }
    return (
      <code className={className} {...props}>
        {codeChildren}
      </code>
    )
  },
  pre: ({ children: preChildren, ...props }) =>
    isValidElement(preChildren) &&
    (preChildren.type === ChartBlock || preChildren.type === Mermaid) ? (
      preChildren
    ) : (
      <pre {...props}>{preChildren}</pre>
    ),
  table: ({ children: tableChildren, ...props }) => (
    <div className="markdown-table-wrap">
      <table {...props}>{tableChildren}</table>
    </div>
  ),
}

/** Markdown 渲染(带统一的 components 配置)。产物预览等场景共用。 */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="md-host">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
        {children}
      </ReactMarkdown>
    </div>
  )
}

/** 中文"字数"口径（Word/WPS 同款，与 studio countZi 一致）：CJK 字符（含中文
 *  标点）每字计 1，连续的非 CJK 非空白串（英文单词、数字、emoji 等）整体计 1。
 *  思考内容多为英文，逐字符计数会数倍虚高于视觉感知。 */
const countZi = (s: string): number => {
  const cjkRe = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3000-\u30ff\uff00-\uffef]/
  let n = 0
  let inRun = false
  for (const ch of s) {
    if (cjkRe.test(ch)) {
      n += 1
      inRun = false
    } else if (/\s/.test(ch)) {
      inRun = false
    } else if (!inRun) {
      n += 1
      inRun = true
    }
  }
  return n
}

/** ── 过程段聚合：连续的 thinking/tool 块（无 text 隔断）= 一个执行段——
 *  段头「执行了 x 个工具」收起该段（点开段内明细），叙述文本隔断各段。
 *  顺序是过程可读性的底线（主人明确）。 */
type ProcessItem =
  | { type: 'thinking'; text: string }
  | { type: 'tool'; tool: ToolRun }

type FlatSegment =
  | { kind: 'text'; text: string }
  | { kind: 'process'; items: ProcessItem[] }

function toFlatSegments(blocks: ContentBlock[]): FlatSegment[] {
  const segs: FlatSegment[] = []
  let buf: Extract<FlatSegment, { kind: 'process' }> | null = null
  const flush = () => {
    if (buf) {
      segs.push(buf)
      buf = null
    }
  }
  for (const block of blocks) {
    if (block.type === 'text') {
      flush()
      segs.push({ kind: 'text', text: block.text })
      continue
    }
    const item: ProcessItem =
      block.type === 'reasoning'
        ? { type: 'thinking', text: block.text }
        : { type: 'tool', tool: block.tool }
    if (!buf) buf = { kind: 'process', items: [item] }
    else buf.items.push(item)
  }
  flush()
  return segs
}

/** 思考面板 —— 与 ToolLine 完全同构的自绘行（弃用 antd Collapse：
 *  Collapse 的 header/expand-icon 结构偏移导致思考行与命令行无法对齐）。
 * - 执行中（streaming）默认只显示「正在思考…」一行（v8.1 设计：过程不抢正文），
 *   用户点击才展开（展开态贴底跟随 + 末尾光标）；
 * - 思考结束：行变「思考过程 · N 字」；内容 pre-wrap 纯文本
 *  （流式半截 Markdown 渲染错乱防护），限高内部滚动。 */
function ReasoningPanel({ text, streaming }: { text: string; streaming: boolean }) {
  const [open, setOpen] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (streaming && open && contentRef.current) {
      contentRef.current.scrollTop = contentRef.current.scrollHeight
    }
  }, [text, streaming, open])

  return (
    <div className="tool-line think-line">
      <button
        type="button"
        className={`tool-line-row${streaming ? ' tool-line-thinking' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className="tool-timeline-node-icon">
          {streaming ? <LoadingOutlined spin /> : <BulbOutlined className="think-bulb" />}
        </span>
        <span className="tool-timeline-node-label">
          <span className="tool-timeline-node-name">
            {streaming ? (
              <>
                正在思考
                <span className="streaming-dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
              </>
            ) : (
              <>
                思考过程
                {text ? <span className="reasoning-count">{countZi(text)} 字</span> : null}
              </>
            )}
          </span>
        </span>
      </button>
      {open ? (
        <div className="tool-line-details">
          <div ref={contentRef} className="reasoning-text">
            {text}
            {streaming ? <span className="reasoning-caret">▍</span> : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function promotedCharts(blocks: ContentBlock[]): string[] {
  const seen = new Set<string>()
  const charts: string[] = []
  for (const block of blocks) {
    if (block.type !== 'tool') continue
    const tool = block.tool
    if (tool.name !== 'render_chart' || !tool.result) continue
    const match = tool.result.match(/```(?:echarts|chart)\s*\n([\s\S]*?)\n```/i)
    const source = match?.[1]?.trim()
    if (!source || seen.has(source)) continue
    seen.add(source)
    charts.push(source)
  }
  return charts
}

/** 工具类型 → 行类名：思考/命令/文件/网页/图表在形态上彼此区分
 *  （思考斜体最轻、命令 mono、其余常规——打破等高行的表格感）。 */
function toolTypeClass(name: string): string {
  if (['bash', 'run_command', 'execute'].includes(name)) return 'tool-type-bash'
  if (
    ['read_file', 'read', 'write_file', 'write', 'create_file', 'edit_file', 'edit',
     'apply_patch', 'glob', 'list_files', 'list_dir', 'parse_file'].includes(name)
  ) return 'tool-type-file'
  if (['web_search', 'search_web', 'fetch_url', 'open_url'].includes(name)) return 'tool-type-web'
  if (['load_skill', 'load_skills'].includes(name)) return 'tool-type-skill'
  if (name === 'render_chart') return 'tool-type-chart'
  return 'tool-type-other'
}

/** 工具类型图标（对齐 studio ToolTypeIcon 语义，antd 实现）——
 *  明细行左侧的类型标识，让用户一眼看出这步在干什么。 */
/** 工具类型 → 聚合组 key（类型聚合展开区的分组依据）。 */
function toolGroupKey(name: string): 'bash' | 'file' | 'web' | 'chart' | 'other' {
  if (['bash', 'run_command', 'execute'].includes(name)) return 'bash'
  if (name === 'render_chart') return 'chart'
  if (['web_search', 'search_web', 'fetch_url', 'open_url'].includes(name)) return 'web'
  if (
    ['read_file', 'read', 'write_file', 'write', 'create_file', 'edit_file', 'edit',
     'apply_patch', 'glob', 'list_files', 'list_dir', 'parse_file'].includes(name)
  ) return 'file'
  return 'other'
}

function toolTypeIcon(name: string): ReactNode {
  if (['bash', 'run_command', 'execute'].includes(name)) return <CodeOutlined />
  if (['read_file', 'read'].includes(name)) return <FileTextOutlined />
  if (['write_file', 'write', 'create_file'].includes(name)) return <EditOutlined />
  if (['edit_file', 'edit', 'apply_patch'].includes(name)) return <FormOutlined />
  if (['glob', 'list_files', 'list_dir'].includes(name)) return <FolderOpenOutlined />
  if (['grep', 'search_content'].includes(name)) return <SearchOutlined />
  if (['web_search', 'search_web'].includes(name)) return <GlobalOutlined />
  if (['fetch_url', 'open_url'].includes(name)) return <LinkOutlined />
  if (name === 'render_chart') return <BarChartOutlined />
  if (name === 'parse_file') return <FileSearchOutlined />
  if (['load_skill', 'load_skills'].includes(name)) return <BookOutlined />
  if (name === 'delegate_to_subagent') return <TeamOutlined />
  if (name === 'propose_plan') return <OrderedListOutlined />
  if (['dispatch_workflow', 'confirm_workflow'].includes(name)) return <ApartmentOutlined />
  if (['kb_retrieve', 'search_kb'].includes(name)) return <DatabaseOutlined />
  return <ToolOutlined />
}

function statusIcon(tool: ToolRun): ReactNode {
  if (tool.status === 'running') return <ClockCircleOutlined spin />
  if (tool.status === 'error') return <CloseCircleOutlined />
  return <CheckCircleOutlined />
}

/** 从 parse_file 的 args(JSON 字符串)里取展示文件名(path basename 或 file_id)。 */
function parseFileName(args?: string): string {
  try {
    const a: { path?: string; file_id?: string } = args ? JSON.parse(args) : {}
    const raw = String(a.path || a.file_id || '')
    return raw.split('/').pop() || '文件'
  } catch {
    return '文件'
  }
}

/** parse_file 成功结果 → 专属文件解析卡片(FileText 图标 + 文件名 + 元信息 Tag，
 * 内容 Markdown 渲染)。失败([parse_file] 前缀错误)回落到通用工具卡。 */
function ParseFileCard({ tool }: { tool: ToolRun }) {
  const meta = /^# .+（(.+?)）/.exec(tool.result ?? '')
  return (
    <Collapse
      className={`tool-run tool-run-${tool.status}`}
      size="small"
      ghost
      items={[
        {
          key: tool.id,
          label: (
            <div className="tool-title">
              {statusIcon(tool)}
              <FileTextOutlined />
              <span>文件解析 · {parseFileName(tool.args)}</span>
              {meta ? <Tag style={{ margin: 0 }}>{meta[1]}</Tag> : null}
            </div>
          ),
          children: (
            <div className="tool-details">
              <div className="tool-result-body">
                <Markdown>{tool.result ?? ''}</Markdown>
              </div>
            </div>
          ),
        },
      ]}
    />
  )
}

/** 从 delegate_to_subagent 的 args 里解析 {subagent_name, task}。 */
function parseSubagentArgs(args?: string): { name: string; task: string } {
  try {
    const a: { subagent_name?: string; task?: string } = args ? JSON.parse(args) : {}
    return { name: String(a.subagent_name || '子 Agent'), task: String(a.task || '') }
  } catch {
    return { name: '子 Agent', task: '' }
  }
}

/** 委派子 Agent 专属卡片:标题直接显示"哪个子 Agent 在执行什么"——
 * 用户一眼看到执行主体,而不是一个叫 delegate_to_subagent 的工具名。
 * 执行中显示动态文案;完成展开可见委派任务与结论。 */
function SubagentCard({ tool }: { tool: ToolRun }) {
  const { name, task } = parseSubagentArgs(tool.args)
  const running = tool.status === 'running'
  return (
    <Collapse
      className={`tool-run tool-run-${tool.status}`}
      size="small"
      ghost
      items={[
        {
          key: tool.id,
          label: (
            <div className="tool-title">
              {statusIcon(tool)}
              <RobotOutlined />
              <span>{running ? `${name} 正在执行子任务…` : `子 Agent · ${name}`}</span>
            </div>
          ),
          children: (
            <div className="tool-details">
              {task ? (
                <div className="tool-delegation-task">
                  <Typography.Text type="secondary">委派任务</Typography.Text>
                  <Typography.Paragraph
                    style={{ marginBottom: 8, whiteSpace: 'pre-wrap' }}
                    ellipsis={{ rows: 6, expandable: true, symbol: '展开全部' }}
                  >
                    {task}
                  </Typography.Paragraph>
                </div>
              ) : null}
              <div className="tool-result-body">
                <Markdown>{tool.result ?? ''}</Markdown>
              </div>
            </div>
          ),
        },
      ]}
    />
  )
}

/** 把扁平的 tools 数组按连续性分成"普通工具组"和"特殊工具"交替序列。
 * 特殊工具(dispatch_workflow / ask_clarification / confirm_workflow)独立成项,
 * 打断前后普通工具的聚合;连续的普通工具合并成一个 group。 */
function groupTools(tools: ToolRun[]): ToolGroup[] {
  const groups: ToolGroup[] = []
  let buffer: ToolRun[] = []
  for (const tool of tools) {
    if (SPECIAL_TOOLS.has(tool.name)) {
      if (buffer.length) {
        groups.push({ kind: 'group', tools: buffer })
        buffer = []
      }
      groups.push({ kind: 'single', tool })
    } else {
      buffer.push(tool)
    }
  }
  if (buffer.length) groups.push({ kind: 'group', tools: buffer })
  return groups
}

/** 工具名改写（对齐 studio chat/tool-details.tsx 的 toolSummary）：
 *  用户读的是「在做什么」（动词 + 关键参数）而非工具名。 */
function toolSummary(name: string, argsJson?: string): { verb: string; detail: string } {
  let args: Record<string, unknown> = {}
  try {
    args = argsJson ? (JSON.parse(argsJson) as Record<string, unknown>) : {}
  } catch { /* ignore */ }
  const pick = (...keys: string[]) => {
    for (const k of keys) if (args[k] != null && String(args[k])) return String(args[k])
    return ''
  }
  if (name === 'bash' || name === 'run_command' || name === 'execute')
    return { verb: '执行命令', detail: pick('command', 'cmd', 'script').replace(/\s*\n\s*/g, ' ').trim() }
  if (name === 'read_file' || name === 'read')
    return { verb: '读取文件', detail: pick('path', 'file_path', 'file_id', 'file') }
  if (name === 'write_file' || name === 'write' || name === 'create_file')
    return { verb: '写入文件', detail: pick('path', 'file_path', 'file') }
  if (name === 'edit_file' || name === 'edit' || name === 'apply_patch')
    return { verb: '编辑文件', detail: pick('path', 'file_path', 'file') }
  if (name === 'glob' || name === 'list_files' || name === 'list_dir')
    return { verb: '查找文件', detail: pick('pattern', 'path', 'dir') }
  if (name === 'grep' || name === 'search_content')
    return { verb: '搜索内容', detail: pick('pattern', 'query', 'keyword') }
  if (name === 'web_search' || name === 'search_web')
    return { verb: '搜索网页', detail: pick('query', 'keyword', 'q') }
  if (name === 'fetch_url' || name === 'open_url')
    return { verb: '访问网页', detail: pick('url', 'link') }
  if (name === 'render_chart')
    return { verb: '生成图表', detail: pick('title', 'chart_type') }
  if (name === 'parse_file')
    return { verb: '解析文件', detail: pick('path', 'file_id', 'file') }
  if (name === 'load_skill' || name === 'load_skills')
    return { verb: '加载技能', detail: pick('skill_name', 'name', 'skill') }
  if (name === 'delegate_to_subagent')
    return { verb: '委派子任务', detail: pick('subagent_name', 'task') }
  if (name === 'propose_plan')
    return { verb: '提交执行计划', detail: '' }
  if (name === 'dispatch_workflow')
    return { verb: '调度工作流', detail: pick('workflow_name', 'workflow_id') }
  if (name === 'ask_clarification')
    return { verb: '发起澄清', detail: '' }
  if (name === 'kb_retrieve' || name === 'search_kb')
    return { verb: '知识库检索', detail: pick('query', 'keyword') }
  if (name === 'todo_write')
    return { verb: '更新任务清单', detail: '' }
  // MCP 工具名剥掉 mcp__<server>__ 前缀（未映射工具的可读化兜底）
  return { verb: name.replace(/^mcp__.+?__/, '') || '调用工具', detail: '' }
}

/** 改写摘要单行：「动词 · 关键参数」（detail 为空则只返回动词）。 */
function toolSummaryText(name: string, argsJson?: string): string {
  const { verb, detail } = toolSummary(name, argsJson)
  return detail ? `${verb} · ${detail}` : verb
}

/** 单个工具节点的详情(请求参数 / 执行结果),timeline 中点击节点后行内展开。
 *  load_skill 不展示内容（技能全文对终端用户无意义）。 */
function ToolNodeDetails({ tool }: { tool: ToolRun }) {
  if (tool.name === 'load_skill' || tool.name === 'load_skills') return null
  // render_chart 成品已在外部产物层常驻展示，行内详情（参数 JSON + 结果再渲染
  // 一遍图表）纯冗余——统一不给详情（覆盖批内明细/工具组展开路径）
  if (tool.name === 'render_chart') return null
  return (
    <div className="tool-node-details">
      {tool.args ? (
        <section>
          <Typography.Text type="secondary">请求参数</Typography.Text>
          <pre>{tool.args}</pre>
        </section>
      ) : null}
      {tool.result ? (
        <section>
          <Typography.Text type="secondary">执行结果</Typography.Text>
          <div className="tool-result-body">
            <Markdown>{tool.result}</Markdown>
          </div>
        </section>
      ) : tool.status === 'running' ? (
        <Typography.Text type="secondary">正在执行...</Typography.Text>
      ) : null}
    </div>
  )
}

/** 聚合工具组:一行摘要(数量 + 状态)+ 展开后以 timeline(节点 + 竖线串联)列出工具,
 * 让用户清楚看到执行了哪些工具、进行到第几步。每个 timeline 节点可点击,行内展开
 * 该工具的请求参数/执行结果。折叠/展开交给 antd Collapse,不做「结束自动收缩」。 */
function ToolRunsGroup({ tools }: { tools: ToolRun[] }) {
  const running = tools.filter((t) => t.status === 'running')
  const errored = tools.filter((t) => t.status === 'error')
  const completedCount = tools.length - running.length - errored.length
  const isRunning = running.length > 0
  const hasError = errored.length > 0

  // 行内展开详情的工具 id(null = 都不展开)
  const [expandedToolId, setExpandedToolId] = useState<string | null>(null)

  // ChatGPT 式（主人定稿）：执行中组保持收起——正在执行的命令在摘要行
  // 以斜体实时切换（不展开明细），完成后摘要定格为「执行了 N 个工具」。

  // 整体状态点：与外壳/执行段合并行同语言（activity-dot）——running 琥珀转圈、
  // error 红叉、完成灰勾。不用 Collapse 自带展开箭头（主人明确砍过「下拉图标」）
  const overallIcon = (
    <span className={`activity-dot ${isRunning ? 'is-running' : hasError ? 'is-error' : 'is-done'}`}>
      {isRunning ? (
        <LoadingOutlined spin />
      ) : hasError ? (
        <CloseOutlined />
      ) : (
        <CheckOutlined />
      )}
    </span>
  )

  // 卡片状态类:运行中 tool-run-running;整组落定后回中性(失败红底)。
  const cls = isRunning ? 'running' : hasError ? 'error' : 'complete'

  // 摘要文案：running 时「N/M 完成 · 动词 参数摘要」——detail 截断防长命令
  // 撑爆摘要行；不再叠加「正在执行」（spinner 已表达进行中，双动词冗余）。
  const runningVerb = running.length === 1 ? toolSummary(running[0].name, running[0].args).verb : ''
  const runningDetail = running.length === 1 ? toolSummary(running[0].name, running[0].args).detail : ''
  const runningShort = runningDetail.length > 36 ? `${runningDetail.slice(0, 36)}…` : runningDetail
  const durSum = tools.reduce((s, t) => s + (t.durationMs ?? 0), 0)
  // <100ms 显示「0.0s」没有信息量，直接不显示
  const durLabel = durSum >= 100 ? ` · ${(durSum / 1000).toFixed(1)}s` : ''
  const summary = isRunning
    ? running.length === 1
      ? `正在${runningVerb}${runningShort ? ` ${runningShort}` : ''}…`
      : `正在执行 ${running.length} 个工具…`
    : `执行了 ${tools.length} 个工具${durLabel}`

  return (
    <Collapse
      className={`tool-run tool-run-group tool-run-${cls}`}
      size="small"
      ghost
      expandIcon={() => <span />}
      items={[
        {
          key: 'group',
          label: (
            <div className="tool-title gpt-running">
              {overallIcon}
              <span className="gpt-label">{summary}</span>
            </div>
          ),
          children: (
            <ol className="tool-timeline-list">
              {(() => {
                const segments = batchSegments(tools)
                return segments.map((seg, segIndex) => {
                const isLast = segIndex === segments.length - 1
                // 并行批（≥2 个连续 tool_call）：一次调用产生的多个工具合并一行，
                // 命名区别于外部段头（「一次调用 · x 个」而非「执行了 x 个」）
                if (seg.length >= 2) {
                  const allBash = seg.every((t) =>
                    ['bash', 'run_command', 'execute'].includes(t.name),
                  )
                  const durSum = seg.reduce((s, t) => s + (t.durationMs ?? 0), 0)
                  const label = `一次调用 · ${seg.length} 个${allBash ? '命令' : '工具'}`
                  return (
                    <li
                      key={`batch-${seg[0].id}`}
                      className={`tool-timeline-node tool-timeline-node-batch${isLast ? ' tool-timeline-node-last' : ''}`}
                    >
                      <div className="tool-timeline-node-row">
                        <span className="tool-timeline-node-icon">
                          <BranchesOutlined />
                        </span>
                        <span className="tool-timeline-node-label">
                          <span className="tool-timeline-node-name">{label}</span>
                          {durSum >= 100 ? (
                            <span className="tool-timeline-node-dur">{(durSum / 1000).toFixed(1)}s</span>
                          ) : null}
                        </span>
                      </div>
                    </li>
                  )
                }
                const tool = seg[0]
                const isOpen = expandedToolId === tool.id
                return (
                  <li
                    key={tool.id}
                    className={`tool-timeline-node tool-timeline-node-${tool.status}${isOpen ? ' tool-timeline-node-open' : ''}${isLast ? ' tool-timeline-node-last' : ''}`}
                  >
                    <button
                      type="button"
                      className="tool-timeline-node-row"
                      onClick={() => setExpandedToolId(isOpen ? null : tool.id)}
                      aria-expanded={isOpen}
                    >
                      <span className="tool-timeline-node-icon">{statusIcon(tool)}</span>
                      <span className="tool-timeline-node-label">
                        <ToolOutlined />
                        <span className="tool-timeline-node-name">{toolSummaryText(tool.name, tool.args)}</span>
                        {tool.auto ? <Tag className="tool-timeline-node-tag">自动召回</Tag> : null}
                        {tool.durationMs != null && tool.durationMs >= 100 ? (
                          <span className="tool-timeline-node-dur">{(tool.durationMs / 1000).toFixed(1)}s</span>
                        ) : null}
                      </span>
                    </button>
                    {isOpen ? (
                      <div className="tool-timeline-node-details-wrap">
                        <ToolNodeDetails tool={tool} />
                      </div>
                    ) : null}
                  </li>
                )
                })
              })()}
            </ol>
          ),
        },
      ]}
    />
  )
}

/** 按 batchId 分段：同批（一轮并行 tool_call）聚合为一段，单工具独立段。
 *  batchId undefined（旧数据）各自成段，保持逐行显示。 */
function batchSegments(tools: ToolRun[]): ToolRun[][] {
  const segments: ToolRun[][] = []
  for (const tool of tools) {
    const last = segments[segments.length - 1]
    if (tool.batchId != null && last && last[0].batchId === tool.batchId) {
      last.push(tool)
    } else {
      segments.push([tool])
    }
  }
  return segments
}

/** 解析 tool.args(JSON 字符串)为对象,失败返回空对象。 */
function parseToolArgs(tool: ToolRun): Record<string, unknown> {
  try {
    return tool.args ? JSON.parse(tool.args) : {}
  } catch {
    return {}
  }
}

/** ask_clarification 已答卡片:显示问题 + 用户的回答(参考 studio ClarificationCard 已答态)。
 * 等待回答时(tool 无 result)显示精简的"等待回答"提示(实际交互在 ChatView HITL Alert)。
 * 配色:蓝色(问答/澄清语义)。 */
function ClarificationAnsweredCard({ tool }: { tool: ToolRun }) {
  const args = parseToolArgs(tool)
  const question = String(args.question ?? '请补充信息后继续。')
  const answered = !!tool.result
  const dismissed = tool.result === DISMISSED_CLARIFICATION_TEXT

  // 解析 fields 拿到 name→label 映射
  const rawFields = args.fields
  let fieldLabels: Record<string, string> = {}
  if (Array.isArray(rawFields)) {
    for (const f of rawFields as Array<Record<string, unknown>>) {
      if (f.name && f.label) fieldLabels[String(f.name)] = String(f.label)
    }
  } else if (typeof rawFields === 'string' && rawFields) {
    try {
      const parsed = JSON.parse(rawFields)
      if (Array.isArray(parsed)) {
        for (const f of parsed) {
          if (f.name && f.label) fieldLabels[f.name] = f.label
        }
      }
    } catch { /* ignore */ }
  }

  // 解析回答结果（JSON 字符串 → 键值对）
  let answerPairs: Array<[string, string]> | null = null
  if (answered && tool.result) {
    try {
      const parsed = JSON.parse(tool.result)
      if (typeof parsed === 'object' && parsed && !Array.isArray(parsed)) {
        answerPairs = Object.entries(parsed).map(([k, v]) => [
          fieldLabels[k] || k,
          typeof v === 'boolean' ? (v ? '是' : '否') : String(v),
        ])
      }
    } catch { /* not JSON, show raw */ }
  }

  return (
    <div className="interactive-card interactive-card-clarification">
      <div className="interactive-card-header">
        <QuestionCircleOutlined />
        <span className="interactive-card-label">澄清提问</span>
        {answered ? (
          dismissed ? (
            <Tag style={{ margin: 0 }}>已忽略</Tag>
          ) : (
            <Tag color="blue" style={{ margin: 0 }}>已回答</Tag>
          )
        ) : (
          <Tag style={{ margin: 0 }}>等待回答</Tag>
        )}
      </div>
      <div className="interactive-card-inner">
        <div className="interactive-card-question">{question}</div>
        {dismissed ? (
          <div className="interactive-card-answer">
            <span>已忽略此问题——可直接在输入框重新描述需求或上传文件</span>
          </div>
        ) : answered && tool.result ? (
          <div className="interactive-card-answer">
            {answerPairs ? (
              <div className="clarification-form-answered">
                {answerPairs.map(([label, val]) => (
                  <div key={label} className="clarification-form-row">
                    <span className="clarification-form-key">{label}</span>
                    <span className="clarification-form-val">{val}</span>
                  </div>
                ))}
              </div>
            ) : (
              <span>{tool.result}</span>
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** confirm_workflow 已答卡片:显示工作流信息 + 确认/拒绝结果。
 * 等待回答时显示精简的"等待确认"提示。
 * 配色:紫色(工作流/自动化语义)。 */
function WorkflowConfirmAnsweredCard({ tool }: { tool: ToolRun }) {
  const args = parseToolArgs(tool)
  const workflowName = String(args.workflow_name ?? '')
  const description = String(args.description ?? '')
  const params = (args.params ?? {}) as Record<string, unknown>
  const answered = !!tool.result
  const isConfirmed = answered && !/取消|拒绝|忽略|cancel/i.test(tool.result ?? '')

  return (
    <div className="interactive-card interactive-card-workflow">
      <div className="interactive-card-header">
        <RobotOutlined />
        <span className="interactive-card-label">工作流确认</span>
        {answered ? (
          <Tag color={isConfirmed ? 'success' : 'default'} style={{ margin: 0 }}>
            {isConfirmed ? '已确认' : '已取消'}
          </Tag>
        ) : (
          <Tag style={{ margin: 0 }}>等待确认</Tag>
        )}
      </div>
      <div className="interactive-card-inner">
        {workflowName ? (
          <div className="interactive-card-row">
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>工作流:</Typography.Text>
            <Tag color="purple" style={{ margin: 0 }}>{workflowName}</Tag>
          </div>
        ) : null}
        {description ? (
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>{description}</Typography.Text>
        ) : null}
        {Object.keys(params).length > 0 ? (
          <div className="interactive-card-params">
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>输入参数:</Typography.Text>
            {Object.entries(params).map(([key, value]) => (
              <div key={key} className="interactive-card-param">
                <span className="interactive-card-param-key">{key}</span>
                <span className="interactive-card-param-value">
                  {typeof value === 'string' ? value : JSON.stringify(value)}
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** request_app_authorization 已答卡片：显示待授权应用 + 处理结果。
 * 等待授权时(tool 无 result)显示"等待授权"提示（实际交互在 ChatView 的
 * 授权表单卡）。独立成卡而非并入工具组——等待期间若作为普通工具渲染，
 * 会让同组已完成/失败的工具跟着变 running 样式。
 * 注意：tool.result 是给 LLM 的恢复指令（"请继续执行任务…"），不展示原文，
 * 只以固定文案表达结果。配色:琥珀(授权/凭证语义)。 */
function AppAuthorizationCard({ tool }: { tool: ToolRun }) {
  const args = parseToolArgs(tool)
  const appName = String(args.app_name ?? args.app_id ?? '应用')
  const answered = !!tool.result
  const declined = answered && /暂不授权|拒绝/.test(tool.result ?? '')

  return (
    <div className="interactive-card interactive-card-auth">
      <div className="interactive-card-header">
        <SafetyCertificateOutlined />
        <span className="interactive-card-label">应用授权</span>
        {answered ? (
          <Tag color={declined ? 'default' : 'success'} style={{ margin: 0 }}>
            {declined ? '✗ 已拒绝' : '✓ 已授权'}
          </Tag>
        ) : (
          <Tag style={{ margin: 0 }}>等待授权</Tag>
        )}
      </div>
      <div className="interactive-card-inner">
        <div className="interactive-card-question">{appName}</div>
        {answered ? (
          <div className="interactive-card-answer">
            <span>{declined ? '已按你的选择跳过授权' : '授权完成，任务继续执行'}</span>
          </div>
        ) : (
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            请在下方完成授权（或选择暂不授权）
          </Typography.Text>
        )}
      </div>
    </div>
  )
}

function ToolResult({
  tool,
  onOpenTaskBoard,
}: {
  tool: ToolRun
  onOpenTaskBoard?: (taskId: string) => void
}) {
  // dispatch_workflow：解析 task_created → 单行状态卡（详情/轮询/操作在任务看板）。
  // 解析失败则落到下方通用工具结果渲染。
  if (tool.name === 'dispatch_workflow') {
    const created = parseTaskCreated(tool.result)
    if (created)
      return <WorkflowTaskInlineCard created={created} onOpenBoard={onOpenTaskBoard} />
  }
  // ask_clarification：已答时显示"问题→回答"卡片(参考 studio ClarificationCard 已答态)。
  if (tool.name === 'ask_clarification') {
    return <ClarificationAnsweredCard tool={tool} />
  }
  // confirm_workflow：已答时显示"工作流确认→确认/拒绝"卡片。
  if (tool.name === 'confirm_workflow') {
    return <WorkflowConfirmAnsweredCard tool={tool} />
  }
  // request_app_authorization：等待授权/已授权/已拒绝 独立卡片。
  if (tool.name === 'request_app_authorization') {
    return <AppAuthorizationCard tool={tool} />
  }
  // parse_file：成功解析 → 专属文件解析卡片(文件名 + 元信息 + Markdown 内容)。
  if (
    tool.name === 'parse_file' &&
    tool.result &&
    !tool.result.startsWith('[parse_file]')
  ) {
    return <ParseFileCard tool={tool} />
  }
  // delegate_to_subagent：子 Agent 委派专属卡片(直接显示执行主体名)。
  if (tool.name === 'delegate_to_subagent') {
    return <SubagentCard tool={tool} />
  }
  // load_skill：只显示「加载技能 · 技能名」一行，内容（技能全文）不展示。
  if (tool.name === 'load_skill' || tool.name === 'load_skills') {
    return (
      <div className={`tool-run tool-run-${tool.status} tool-run-plain`}>
        <div className="tool-title">
          {statusIcon(tool)}
          <span>{toolSummaryText(tool.name, tool.args)}</span>
        </div>
      </div>
    )
  }
  return (
    <Collapse
      className={`tool-run tool-run-${tool.status}`}
      size="small"
      ghost
      items={[
        {
          key: tool.id,
          label: (
            <div className="tool-title">
              {statusIcon(tool)}
              <ToolOutlined />
              <span>{toolSummaryText(tool.name, tool.args)}</span>
              {tool.auto ? <Tag>自动召回</Tag> : null}
              {tool.durationMs != null && tool.durationMs >= 100 ? (
                <span className="tool-dur">{(tool.durationMs / 1000).toFixed(1)}s</span>
              ) : null}
            </div>
          ),
          children: (
            <div className="tool-details">
              {tool.args ? (
                <section>
                  <Typography.Text type="secondary">请求参数</Typography.Text>
                  <pre>{tool.args}</pre>
                </section>
              ) : null}
              {tool.result ? (
                <section>
                  <Typography.Text type="secondary">执行结果</Typography.Text>
                  <div className="tool-result-body">
                    <Markdown>{tool.result}</Markdown>
                  </div>
                </section>
              ) : tool.status === 'running' ? (
                <Typography.Text type="secondary">正在执行...</Typography.Text>
              ) : null}
            </div>
          ),
        },
      ]}
    />
  )
}

/** 产物/附件卡：点击预览（图片 Image / Markdown 渲染 / 文本 pre / pdf iframe），
 *  Modal 内提供下载；不可预览类型点击直接下载。output 产物 id 存
 *  `output:<相对 output/ 的路径>`，拉取时还原完整工作区路径。 */
function AttachmentItem({
  attachment,
  sessionId,
}: {
  attachment: AttachmentView
  sessionId: string
}) {
  const { message } = App.useApp()
  const [preview, setPreview] = useState<{
    kind: 'image' | 'pdf' | 'md' | 'text'
    url?: string
    text?: string
  } | null>(null)
  // 后端 /files/{file_path:path} 以 output/ 目录为根解析——output 产物传
  // 相对 output/ 的路径（id 存的 rel），不带前缀
  const workspacePath = attachment.id.startsWith('output:')
    ? attachment.id.slice('output:'.length)
    : attachment.name
  const download = () => {
    const task =
      attachment.source === 'upload'
        ? downloadUploadedFile(attachment.id, attachment.name)
        : downloadSessionFile(sessionId, workspacePath)
    void task.catch(() => message.error('文件下载失败'))
  }
  const openPreview = async () => {
    // 已有内联 url 的图片直接预览
    if (attachment.kind === 'image' && attachment.url) {
      setPreview({ kind: 'image', url: attachment.url })
      return
    }
    if (attachment.source === 'upload') {
      download()
      return
    }
    let blob: Blob
    try {
      blob = await getSessionFile(sessionId, workspacePath)
    } catch {
      message.error('文件读取失败')
      return
    }
    const name = attachment.name.toLowerCase()
    const mime = blob.type || ''
    if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/.test(name)) {
      setPreview({ kind: 'image', url: URL.createObjectURL(blob) })
    } else if (mime === 'application/pdf' || name.endsWith('.pdf')) {
      setPreview({ kind: 'pdf', url: URL.createObjectURL(blob) })
    } else if (/\.(md|markdown)$/.test(name)) {
      setPreview({ kind: 'md', text: await blob.text() })
    } else if (
      mime.startsWith('text/') ||
      /\.(txt|json|csv|html?|xml|ya?ml)$/.test(name)
    ) {
      setPreview({ kind: 'text', text: await blob.text() })
    } else {
      download()
    }
  }
  if (attachment.kind === 'image' && attachment.url) {
    return (
      <Image
        className="message-image"
        src={attachment.url}
        alt={attachment.name}
        preview
      />
    )
  }
  const previewable =
    attachment.source !== 'upload' ||
    (attachment.kind === 'image' && !!attachment.url)
  return (
    <>
      <Button
        className="message-file"
        icon={<FileOutlined />}
        onClick={() => void openPreview()}
      >
        {attachment.name}
      </Button>
      <Modal
        title={attachment.name}
        open={Boolean(preview)}
        width="min(760px, calc(100vw - 48px))"
        footer={
          <Button type="primary" icon={<DownloadOutlined />} onClick={download}>
            下载
          </Button>
        }
        onCancel={() => {
          if (preview?.url) URL.revokeObjectURL(preview.url)
          setPreview(null)
        }}
        destroyOnHidden
      >
        {preview?.kind === 'image' ? (
          <img className="file-preview-image" src={preview.url} alt={attachment.name} />
        ) : null}
        {preview?.kind === 'pdf' ? (
          <iframe className="file-preview-pdf" src={preview.url} title={attachment.name} />
        ) : null}
        {preview?.kind === 'md' ? (
          <div className="file-preview-md">
            <Markdown>{preview.text ?? ''}</Markdown>
          </div>
        ) : null}
        {preview?.kind === 'text' ? (
          <pre className="file-preview-text">{preview.text}</pre>
        ) : null}
        {!previewable && !preview ? null : null}
      </Modal>
    </>
  )
}

interface MessageContentProps {
  message: ChatMessage
  sessionId: string
  /** dispatch_workflow 一行状态卡点击 → ChatView 打开工作流任务看板并定位。 */
  onOpenTaskBoard?: (taskId: string) => void
  /** 重新生成（仅最后一条 assistant 消息传入）：用上一条用户输入重发。 */
  onRegenerate?: () => void
}


/** 单工具直接行（v7.1 终稿）：命令直接显示，点击展开请求参数/结果明细。
 *  render_chart 例外：成品已在外部产物层展示，行不可展开（无详情）。 */
function ToolLine({ tool, onOpenTaskBoard }: {
  tool: ToolRun
  onOpenTaskBoard?: (taskId: string) => void
}) {
  const [open, setOpen] = useState(false)
  const interactive = tool.name !== 'render_chart'
  const content = (
    <>
      <span className="tool-timeline-node-icon">{toolTypeIcon(tool.name)}</span>
      <span className="tool-timeline-node-label">
        <span className="tool-timeline-node-name">{toolSummaryText(tool.name, tool.args)}</span>
        {tool.durationMs != null && tool.durationMs >= 100 ? (
          <span className="tool-timeline-node-dur">{(tool.durationMs / 1000).toFixed(1)}s</span>
        ) : null}
      </span>
    </>
  )
  return (
    <div className={`tool-line ${toolTypeClass(tool.name)}`}>
      {interactive ? (
        <button
          type="button"
          className={`tool-line-row${tool.isError ? ' tool-line-error' : ''}`}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          {content}
        </button>
      ) : (
        <div className={`tool-line-row tool-line-static${tool.isError ? ' tool-line-error' : ''}`}>
          {content}
        </div>
      )}
      {interactive && open ? (
        <div className="tool-line-details">
          <ToolNodeDetails tool={tool} />
        </div>
      ) : null}
    </div>
  )
}

/** 段内明细渲染（严格时序）：思考=斜体淡灰可点开全文；命令=动词+mono 参数；
 *  并行批=「一次调用 · A；B」合并一段；每步点击展开参数/结果明细。
 *  openStepId 由 MessageContent 提供（跨段共享一个展开位）。 */
function renderProcessItems(items: ProcessItem[], openStepId: string | null, setOpenStepId: (v: string | null) => void): ReactNode[] {
  const rows: ReactNode[] = []
  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    if (item.type === 'thinking') {
      const isOpen = openStepId === `think:${i}`
      rows.push(
        <div key={`think:${i}`}>
          <div
            className="prose-step prose-click"
            onClick={() => setOpenStepId(isOpen ? null : `think:${i}`)}
            role="button"
            aria-expanded={isOpen}
          >
            <span className="prose-think">思考 · {countZi(item.text)} 字</span>
          </div>
          {isOpen ? (
            <div className="prose-detail">
              <div className="type-sub-reason">{item.text}</div>
            </div>
          ) : null}
        </div>,
      )
      continue
    }
    // 并行批（连续同 batchId）：一次调用产生的多个动作合并一段
    if (item.tool.batchId != null) {
      const batch: ToolRun[] = []
      let j = i
      while (
        j < items.length &&
        items[j].type === 'tool' &&
        (items[j] as Extract<ProcessItem, { type: 'tool' }>).tool.batchId === item.tool.batchId
      ) {
        batch.push((items[j] as Extract<ProcessItem, { type: 'tool' }>).tool)
        j += 1
      }
      if (batch.length >= 2) {
        const batchId = item.tool.batchId
        const isOpen = openStepId === `batch:${batchId}`
        rows.push(
          <div key={`batch:${batchId}`}>
            <div
              className="prose-step prose-click"
              onClick={() => setOpenStepId(isOpen ? null : `batch:${batchId}`)}
              role="button"
              aria-expanded={isOpen}
            >
              <span className="prose-verb">一次调用</span>
              <span className="prose-batch-list">
                {batch.map((t) => toolSummaryText(t.name, t.args)).join('；')}
              </span>
            </div>
            {isOpen ? (
              <div className="prose-detail">
                {batch.map((t) => <ToolLine key={t.id} tool={t} />)}
              </div>
            ) : null}
          </div>,
        )
        i = j - 1
        continue
      }
    }
    const tool = item.tool
    const isOpen = openStepId === `tool:${tool.id}`
    const { verb, detail } = toolSummary(tool.name, tool.args)
    rows.push(
      <div key={`tool:${tool.id}`}>
        <div
          className={`prose-step prose-click${tool.isError ? ' tool-line-error' : ''}`}
          onClick={() => setOpenStepId(isOpen ? null : `tool:${tool.id}`)}
          role="button"
          aria-expanded={isOpen}
        >
          <span className="prose-verb">{verb}</span>
          {detail ? <code className="prose-arg">{detail}</code> : null}
        </div>
        {isOpen ? (
          <div className="prose-detail">
            <ToolNodeDetails tool={tool} />
          </div>
        ) : null}
      </div>,
    )
  }
  return rows
}

/** 执行段合并（恢复）：文本之间的一段连续 thinking+tool 收起为
 *  「执行了 x 个工具」一行（点开段内时序明细）；纯思考段不岀段头。
 *  段头为裸文字行（无框无边框——主人要去掉的是框不是合并）。 */
function ProcessGroup({ items, openStepId, setOpenStepId }: {
  items: ProcessItem[]
  openStepId: string | null
  setOpenStepId: (v: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const toolCount = items.filter((i) => i.type === 'tool').length
  if (!toolCount) {
    return (
      <>
        {items.map((item, i) =>
          item.type === 'thinking' ? (
            <div key={`pure-think:${i}`} className="prose-step">
              <span className="prose-think">思考 · {countZi(item.text)} 字</span>
            </div>
          ) : null,
        )}
      </>
    )
  }
  return (
    <div className="process-group">
      <div
        className="process-group-head"
        onClick={() => setOpen((v) => !v)}
        role="button"
        aria-expanded={open}
      >
        <span>执行了 {toolCount} 个工具</span>
        <span className="process-group-toggle">{open ? '收起 ↑' : '展开 ↓'}</span>
      </div>
      {open ? (
        <div className="process-group-body">
          {renderProcessItems(items, openStepId, setOpenStepId)}
        </div>
      ) : null}
    </div>
  )
}

/** 外壳展开内容：严格按时序——叙述文本（正常墨色轻样式）与执行段
 *  （ProcessGroup 合并行「执行了 x 个工具」收起，段内明细交错）。 */
function ProcessSegments({ blocks }: { blocks: ContentBlock[] }) {
  const [openStepId, setOpenStepId] = useState<string | null>(null)
  return (
    <>
      {toFlatSegments(blocks).map((seg, index) =>
        seg.kind === 'text' ? (
          <div key={`flat:${index}`} className="process-text">
            <Markdown>{seg.text}</Markdown>
          </div>
        ) : (
          <ProcessGroup
            key={`flat:${index}`}
            items={seg.items}
            openStepId={openStepId}
            setOpenStepId={setOpenStepId}
          />
        ),
      )}
    </>
  )
}

/** 过程外壳（v10 方案一主人定稿）：脚注化收起态——无图标无粗体，11px 淡灰
 *  「已完成 · N 个动作 · 用时 · 展开↓」，比正文低两级；展开为类型聚合区。 */
function ActivityCard({ durationLabel, actionCount, children }: {
  durationLabel?: string
  actionCount: number
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="activity-card">
      <div
        className="activity-card-head"
        onClick={() => setOpen((v) => !v)}
        role="button"
        aria-expanded={open}
        tabIndex={0}
      >
        <span>已完成</span>
        {actionCount > 0 ? <span className="activity-sep">·</span> : null}
        {actionCount > 0 ? <span>{actionCount} 个动作</span> : null}
        {durationLabel ? <span className="activity-sep">·</span> : null}
        {durationLabel ? <span className="activity-dur">{durationLabel}</span> : null}
        <span className="activity-toggle">{open ? '收起 ↑' : '展开 ↓'}</span>
      </div>
      {open ? <div className="activity-body">{children}</div> : null}
    </div>
  )
}

export function MessageContent({ message, sessionId, onOpenTaskBoard, onRegenerate }: MessageContentProps) {
  const { message: toast } = App.useApp()
  // 快捷指令消息：user 气泡只渲染展示文案（label），隐藏实际发送给 AI 的指令。
  // 下游 segments / charts / fullText（复制）全部基于替换后的内容，保证不泄漏。
  const rawContent: ContentBlock[] =
    message.role === 'user' && message.displayText
      ? [{ type: 'text', text: message.displayText }]
      : message.content
  // todo_write 走顶栏「任务清单」胶囊（仅最新快照），会话流内零渲染（对齐
  // studio ActivityGroup 过滤语义）——入口滤除，下游聚合/明细/计数统一不见它。
  const content = rawContent.filter(
    (b) => !(b.type === 'tool' && b.tool.name === 'todo_write'),
  )
  const charts = [...promotedCharts(content), ...message.charts]
  const segments = toRenderSegments(content)
  // ── 过程/回答分割（final 权威锚点，对齐 studio MessageItem 语义）──
  // anchor = 最后一个 final=true 的 text block。流式中只认真 final（挂起/
  // 中间态无 final → 全量平铺，澄清卡等 HITL 卡正常渲染）；非流式兜底最后
  // 一个 text（历史终态，旧数据无 final 标志时最后 text 即答案）。
  // 完成后：anchor 之前的 reasoning/tool 聚合为过程折叠卡，final text 平铺
  // 在卡外作为回答；复制内容也只取回答区。 */
  const isStreaming = message.status === 'loading'
  let finalAnchor = -1
  let lastTextIdx = -1
  content.forEach((b, i) => {
    if (b.type !== 'text') return
    lastTextIdx = i
    if (b.final) finalAnchor = i
  })
  const anchor = finalAnchor >= 0 ? finalAnchor : isStreaming ? -1 : lastTextIdx
  const activityBlocks = anchor > 0 ? content.slice(0, anchor) : []
  const answerContent = anchor >= 0 ? content.slice(anchor) : content
  const answerSegments = anchor >= 0 ? toRenderSegments(answerContent) : segments
  const activityToolCount = activityBlocks.filter((b) => b.type === 'tool').length
  // 执行耗时（「已完成 · 用时X」）：llm+tool 毫秒求和 → 秒（1 位小数）
  const durationLabel = (() => {
    const ms = (message.execDuration?.llm ?? 0) + (message.execDuration?.tool ?? 0)
    if (!ms) return undefined
    return `${(ms / 1000).toFixed(1)}s`
  })()
  /** 渲染单个段（reasoning 折叠面板 / text Markdown / 工具卡）——过程卡明细
   *  与回答区共用同一套段渲染。 */
  const renderSegment = (segment: ReturnType<typeof toRenderSegments>[number], index: number) => {
    if (segment.kind === 'reasoning') {
      const streaming = message.status === 'loading' && index === (segments.length - 1)
      return <ReasoningPanel key={`seg:${index}`} text={segment.text} streaming={streaming} />
    }
    if (segment.kind === 'text') {
      return <Markdown key={`seg:${index}`}>{segment.text}</Markdown>
    }
    const { group } = segment
    if (group.kind === 'single') {
      return (
        <ToolResult
          key={group.tool.id}
          tool={group.tool}
          onOpenTaskBoard={onOpenTaskBoard}
        />
      )
    }
    return <ToolRunsGroup key={`group:${index}`} tools={group.tools} />
  }
  // 兜底去重:同名附件可能被上游重复收集,按 id 收敛,避免重复渲染 + 重复 React key
  const uniqueAttachments = useMemo(() => {
    const map = new Map<string, AttachmentView>()
    for (const att of message.attachments) map.set(att.id, att)
    return Array.from(map.values())
  }, [message.attachments])
  // 复制内容 = 回答区 text（final 锚点之后）；过程区 reasoning 不进复制
  const fullText = answerContent
    .filter((b): b is ContentBlock & { type: 'text' } => b.type === 'text')
    .map((b) => b.text)
    .join('')
  return (
    <div className={`message-content message-content-${message.role}`}>
      {/* v10 外壳（主人定稿方案一）：脚注化收起态「已完成 · N 个动作 · 用时 · 展开↓」，
          展开为类型聚合区（💭思考 / ▸命令 / 📄文件 / 🌐网页 / 📊图表 各一行）+ 中间
          叙述文本。流式中不渲染外壳（过程平铺可见：思考行 + 工具组摘要实时表达）。 */}
      {activityBlocks.length > 0 ? (
        <ActivityCard durationLabel={durationLabel} actionCount={activityToolCount}>
          <ProcessSegments blocks={activityBlocks} />
        </ActivityCard>
      ) : null}
      {/* 产物层（对齐 studio MessageItem）：图表在正文前常驻平铺——
          过程已收进外壳，图表是本轮「看得见的产出」，不随过程折叠 */}
      {charts.map((source, index) => (
        <ChartBlock key={`chart:${index}:${source.slice(0, 32)}`} source={source} />
      ))}
      {answerSegments.map((segment, index) => renderSegment(segment, index + activityBlocks.length))}
      {uniqueAttachments.length > 0 ? (
        <div
          className={`message-attachments ${
            uniqueAttachments.filter((a) => a.kind === 'image' && a.url).length >= 2
              ? 'multi-image'
              : ''
          }`}
        >
          {uniqueAttachments.map((attachment) => (
            <AttachmentItem
              key={attachment.id}
              attachment={attachment}
              sessionId={sessionId}
            />
          ))}
        </div>
      ) : null}
      {/* 执行中动效:三点跳动,放在消息末尾(不碰 markdown 内部,稳定不抖)。
          首 token 前额外显示「正在响应」文字,内容开始后只剩三点。 */}
      {message.role === 'assistant' && message.status === 'loading' ? (
        <div className="streaming-loading">
          {segments.length === 0 ? (
            <Typography.Text type="secondary">正在响应</Typography.Text>
          ) : null}
          <span className="streaming-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </div>
      ) : null}
      {message.error ? (
        <Typography.Text type="danger">{message.error}</Typography.Text>
      ) : null}
      {message.role === 'assistant' && fullText ? (
        <div className="message-actions">
          <Tooltip title="复制回答">
            <Button
              type="text"
              size="small"
              icon={<CopyOutlined />}
              onClick={() => {
                void navigator.clipboard.writeText(fullText)
                void toast.success('已复制')
              }}
              aria-label="复制回答"
            />
          </Tooltip>
          {onRegenerate ? (
            <Tooltip title="用上一条输入重新生成">
              <Button
                type="text"
                size="small"
                icon={<RedoOutlined />}
                onClick={onRegenerate}
                aria-label="重新生成"
              />
            </Tooltip>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
