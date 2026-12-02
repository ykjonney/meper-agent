import { useMemo, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Bot, Check, ChevronDown, ChevronRight, FileText,
  FolderKanban, FolderOpen, LayoutGrid, LockKeyhole, MoreHorizontal,
  Plus, Search, Share2, Sparkles, Users, X, BookOpen, FileCode2,
  FileSpreadsheet, Image as ImageIcon, ShieldCheck, GitCompareArrows,
} from 'lucide-react';
import { SharedResourceConflictDemo } from './SharedResourceConflictDemo';

type ProjectTab = 'overview' | 'knowledge' | 'artifacts' | 'agents' | 'members';

const projects = [
  { id: 'atlas', name: 'Atlas 产品重构', description: '统一个人 Agent 与团队协作体验，推进新一代工作台。', color: 'from-indigo-500 to-violet-500', members: 8, artifacts: 12, updated: '刚刚更新', initials: ['林', '陈', '周', '＋'] },
  { id: 'platform', name: '智能平台建设', description: 'Agent Runtime、工具接入与企业级安全能力。', color: 'from-cyan-500 to-blue-500', members: 6, artifacts: 8, updated: '昨天更新', initials: ['王', '赵', '孙', '＋'] },
  { id: 'research', name: '行业研究', description: '收集市场信息、竞品动态与产品机会。', color: 'from-amber-500 to-orange-500', members: 4, artifacts: 5, updated: '周一更新', initials: ['李', '吴', '＋'] },
];

const artifacts = [
  { id: 'a1', title: 'Personal Agent 产品体验方案', type: '文档', ext: 'DOC', owner: '林晓', date: '今天 10:42', description: '梳理个人助手首页、工作进展与跨项目体验。' },
  { id: 'a2', title: 'Project 协作边界说明', type: '文档', ext: 'MD', owner: '陈宇', date: '今天 09:18', description: '明确项目共享资源与个人 Conversation、Work 的边界。' },
  { id: 'a3', title: '工作台交互流程', type: '原型', ext: 'FIG', owner: '周宁', date: '昨天 17:36', description: '从个人对话进入项目空间，再回到个人 Agent。' },
  { id: 'a4', title: '竞品体验对比', type: '表格', ext: 'XLS', owner: '林晓', date: '昨天 15:20', description: 'WorkBuddy、Grok Bot 与内部产品能力对比。' },
];

const knowledge = [
  { title: '项目目标与范围', detail: '产品定位、核心用户和阶段目标', kind: '项目说明', updated: '今天更新' },
  { title: '产品设计原则', detail: 'Personal 优先、协作共享、执行过程按需呈现', kind: '规范', updated: '昨天更新' },
  { title: '已确认的产品决策', detail: '来自项目讨论并经过确认的关键决策', kind: 'Project Memory', updated: '11 月 28 日' },
];

const agents = [
  { name: '产品研究员', desc: '竞品研究、用户场景分析与产品方案', icon: Search, access: '项目可用' },
  { name: '架构顾问', desc: '系统架构评估、技术方案与风险分析', icon: Bot, access: '项目可用' },
  { name: '文档助手', desc: '整理项目知识、沉淀规范和决策', icon: BookOpen, access: '项目可用' },
];

const members = [
  { name: '林晓', role: '项目负责人', initials: '林', color: 'bg-violet-100 text-violet-700' },
  { name: '陈宇', role: '产品设计', initials: '陈', color: 'bg-sky-100 text-sky-700' },
  { name: '周宁', role: '工程师', initials: '周', color: 'bg-emerald-100 text-emerald-700' },
  { name: '王敏', role: '工程师', initials: '王', color: 'bg-amber-100 text-amber-700' },
];

export function ProjectSpace({ onBackToChat }: { onBackToChat?: () => void }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<ProjectTab>('overview');
  const [query, setQuery] = useState('');
  const [publishOpen, setPublishOpen] = useState(false);
  const [published, setPublished] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [showAllProjects, setShowAllProjects] = useState(false);
  const [conflictDemoOpen, setConflictDemoOpen] = useState(false);
  const selected = projects.find((p) => p.id === selectedId);
  const filtered = useMemo(() => projects.filter((p) => (p.name + p.description).toLowerCase().includes(query.toLowerCase())), [query]);
  const preview = artifacts.find((a) => a.id === previewId);

  const tabs: { id: ProjectTab; label: string; icon: typeof LayoutGrid }[] = [
    { id: 'overview', label: '概览', icon: LayoutGrid },
    { id: 'knowledge', label: '项目知识', icon: BookOpen },
    { id: 'artifacts', label: '共享成果', icon: FolderOpen },
    { id: 'agents', label: '项目 Agent', icon: Bot },
    { id: 'members', label: '成员', icon: Users },
  ];

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-page text-ink">
      <div className="max-w-[1180px] mx-auto px-6 md:px-10 py-8 md:py-10">
        <div className="flex items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 text-xs text-ink-faint mb-2"><span>协作空间</span><ChevronRight size={13} /><span>{selected ? selected.name : 'Projects'}</span></div>
            <h1 className="text-[26px] md:text-[30px] font-semibold tracking-tight">{selected ? selected.name : '项目空间'}</h1>
            <p className="text-sm text-ink-dim mt-2">{selected ? selected.description : '和团队共享项目背景、知识与工作成果。'}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {selected ? (
              <button onClick={() => setSelectedId(null)} className="inline-flex items-center gap-2 rounded-xl border border-line bg-panel px-3 py-2 text-sm hover:bg-raise transition"><ArrowLeft size={15} />所有项目</button>
            ) : (
              <button onClick={() => setShowAllProjects(true)} className="inline-flex items-center gap-2 rounded-xl bg-brand text-white px-4 py-2.5 text-sm font-medium hover:opacity-90 transition"><Plus size={16} />新建项目</button>
            )}
          </div>
        </div>

        {!selected ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_280px] gap-5 mb-8">
              <div className="rounded-2xl bg-gradient-to-br from-[#242b59] via-[#343b78] to-[#5750a5] text-white p-7 md:p-8 relative overflow-hidden">
                <div className="absolute -right-12 -top-16 w-64 h-64 rounded-full border border-white/10" />
                <div className="absolute right-8 -bottom-24 w-64 h-64 rounded-full border border-white/10" />
                <div className="relative max-w-[560px]">
                  <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[.16em] text-indigo-100/80 mb-4"><Sparkles size={13} /> Team workspace</div>
                  <h2 className="text-2xl md:text-[27px] font-semibold leading-snug">让个人 Agent，成为团队协作的起点。</h2>
                  <p className="text-sm text-indigo-100/80 mt-3 leading-6">每个人保留自己的对话与工作，同时把有价值的知识和成果沉淀到项目中。</p>
                  <button onClick={() => setSelectedId('atlas')} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white text-[#343b78] px-4 py-2.5 text-sm font-semibold hover:bg-indigo-50 transition">进入示例项目 <ArrowRight size={15} /></button>
                </div>
              </div>
              <div className="rounded-2xl border border-line bg-panel p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck size={17} className="text-brand" />协作边界</div>
                  <p className="text-xs text-ink-dim leading-5 mt-3">项目成员共享项目知识与发布的成果。个人 Conversation 和 Work 默认保持私有。</p>
                </div>
                <div className="mt-5 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-ink-dim"><Users size={14} />项目成员与授权</div>
                  <div className="flex items-center gap-2 text-xs text-ink-dim"><BookOpen size={14} />共享知识与记忆</div>
                  <div className="flex items-center gap-2 text-xs text-ink-dim"><FolderOpen size={14} />项目共享成果</div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 mb-4">
              <div><h2 className="text-base font-semibold">最近访问</h2><p className="text-xs text-ink-faint mt-1">继续上次的项目协作</p></div>
              <div className="relative w-[220px] max-w-[48%]"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索项目" className="w-full rounded-xl border border-line bg-panel pl-9 pr-3 py-2 text-xs outline-none focus:border-brand" /></div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map((project) => (
                <button key={project.id} onClick={() => { setSelectedId(project.id); setTab('overview'); }} className="text-left rounded-2xl border border-line bg-panel p-5 hover:border-brand/40 hover:shadow-[var(--shadow-card)] transition group">
                  <div className="flex items-start justify-between gap-3">
                    <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${project.color} flex items-center justify-center text-white shadow-sm`}><FolderKanban size={20} /></div>
                    <button onClick={(e) => e.stopPropagation()} className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-faint hover:bg-raise"><MoreHorizontal size={17} /></button>
                  </div>
                  <h3 className="font-semibold text-[15px] mt-4 group-hover:text-brand transition">{project.name}</h3>
                  <p className="text-xs text-ink-dim leading-5 mt-2 min-h-[40px]">{project.description}</p>
                  <div className="flex items-center justify-between mt-5 pt-4 border-t border-line">
                    <div className="flex items-center -space-x-2">{project.initials.map((x, i) => <span key={i} className="w-7 h-7 rounded-full border-2 border-panel bg-raise text-ink-dim text-[10px] flex items-center justify-center">{x}</span>)}</div>
                    <span className="text-[11px] text-ink-faint">{project.members} 位成员 · {project.artifacts} 份成果</span>
                  </div>
                  <div className="text-[10px] text-ink-faint mt-3">{project.updated}</div>
                </button>
              ))}
            </div>
            {filtered.length === 0 && <div className="text-center py-16 text-sm text-ink-faint">没有找到匹配的项目</div>}
            <div className="mt-8 rounded-2xl border border-dashed border-line-strong p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div><div className="text-sm font-medium">从个人工作开始协作</div><p className="text-xs text-ink-dim mt-1">完成一份方案后，可以将成果发布到对应项目，供团队成员继续使用。</p></div>
              <button onClick={onBackToChat} className="text-sm text-brand font-medium inline-flex items-center gap-2 hover:gap-3 transition-all">返回个人 Agent <ArrowRight size={15} /></button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 border-b border-line mb-6 overflow-x-auto">
              {tabs.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setTab(id)} className={`inline-flex items-center gap-2 px-3 py-3 text-sm whitespace-nowrap border-b-2 transition ${tab === id ? 'border-brand text-brand font-semibold' : 'border-transparent text-ink-dim hover:text-ink'}`}><Icon size={15} />{label}</button>)}
              <div className="ml-auto hidden md:flex items-center gap-2 pb-2 text-[11px] text-ink-faint"><LockKeyhole size={12} />仅项目成员可见</div>
            </div>

            {tab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-5">
                  <section className="rounded-2xl border border-line bg-panel p-6">
                    <div className="flex items-center justify-between"><h2 className="font-semibold">项目动态</h2><span className="text-[11px] text-ink-faint">最近 7 天</span></div>
                    <div className="mt-5 space-y-5">
                      {[
                        { name: '陈宇', action: '发布了共享成果', item: 'Project 协作边界说明', time: '今天 09:18', color: 'bg-sky-100 text-sky-700', icon: FileText },
                        { name: '周宁', action: '更新了项目知识', item: '产品设计原则', time: '昨天 16:42', color: 'bg-emerald-100 text-emerald-700', icon: BookOpen },
                        { name: '林晓', action: '将 Agent 授权给项目', item: '产品研究员', time: '昨天 11:06', color: 'bg-violet-100 text-violet-700', icon: Bot },
                      ].map((item, i) => { const ActivityIcon = item.icon; return <div key={i} className="flex gap-3"><div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs shrink-0 ${item.color}`}>{item.name[0]}</div><div className="min-w-0 flex-1"><div className="text-xs leading-5"><span className="font-medium">{item.name}</span><span className="text-ink-dim"> {item.action} </span><span className="font-medium">{item.item}</span></div><div className="text-[10px] text-ink-faint mt-1">{item.time}</div></div><ActivityIcon size={15} className="text-ink-faint mt-1" /></div>; })
                    </div>
                  </section>
                  <section className="rounded-2xl border border-line bg-panel p-6">
                    <div className="flex items-center justify-between"><h2 className="font-semibold">项目成员</h2><button onClick={() => setTab('members')} className="text-xs text-brand">查看全部</button></div>
                    <div className="mt-5 space-y-3">{members.slice(0, 3).map((m) => <div key={m.name} className="flex items-center gap-3"><div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs ${m.color}`}>{m.initials}</div><div className="min-w-0"><div className="text-xs font-medium">{m.name}</div><div className="text-[10px] text-ink-faint">{m.role}</div></div></div>)}</div>
                    <button onClick={() => setTab('members')} className="mt-5 w-full rounded-lg border border-line py-2 text-xs text-ink-dim hover:bg-raise">管理成员</button>
                  </section>
                </div>
                <section>
                  <div className="flex items-center justify-between mb-3"><div><h2 className="font-semibold">最近共享成果</h2><p className="text-xs text-ink-faint mt-1">团队可以在自己的 Agent 对话中引用这些内容</p></div><button onClick={() => setTab('artifacts')} className="text-xs text-brand">查看全部 <ArrowRight size={13} className="inline" /></button></div>
                  <ArtifactGrid onPreview={setPreviewId} limit={3} />
                </section>
                <section className="rounded-2xl bg-brand-soft/50 border border-brand/10 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex gap-3"><div className="w-9 h-9 rounded-xl bg-panel flex items-center justify-center text-brand"><Sparkles size={17} /></div><div><div className="text-sm font-semibold">使用项目 Agent 开始工作</div><p className="text-xs text-ink-dim mt-1">在授权范围内使用项目可用的专业 Agent。</p></div></div>
                  <button onClick={() => setTab('agents')} className="text-sm font-medium text-brand">查看项目 Agent <ArrowRight size={14} className="inline ml-1" /></button>
                </section>
              </div>
            )}

            {tab === 'knowledge' && (
              <section className="rounded-2xl border border-line bg-panel">
                <div className="p-5 border-b border-line flex items-center justify-between"><div><h2 className="font-semibold">项目知识</h2><p className="text-xs text-ink-faint mt-1">Agent 在获得授权后，可以将这些内容作为项目背景</p></div><button className="rounded-lg border border-line px-3 py-2 text-xs hover:bg-raise"><Plus size={13} className="inline mr-1" />添加知识</button></div>
                {knowledge.map((k) => <div key={k.title} className="px-5 py-4 border-b border-line last:border-0 flex items-center gap-3"><div className="w-9 h-9 rounded-lg bg-brand-soft text-brand flex items-center justify-center"><BookOpen size={16} /></div><div className="flex-1 min-w-0"><div className="text-sm font-medium">{k.title}</div><div className="text-xs text-ink-dim mt-1">{k.detail}</div></div><span className="text-[10px] rounded-md bg-well px-2 py-1 text-ink-dim">{k.kind}</span><span className="text-[10px] text-ink-faint hidden sm:block">{k.updated}</span></div>)}
              </section>
            )}

            {tab === 'artifacts' && (
              <section><div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4"><div><h2 className="font-semibold">共享成果</h2><p className="text-xs text-ink-faint mt-1">仅展示明确发布到此项目的成果</p></div><div className="flex items-center gap-2"><button onClick={() => setConflictDemoOpen(true)} className="rounded-xl border border-line bg-panel px-3 py-2.5 text-xs font-medium hover:bg-raise"><GitCompareArrows size={14} className="inline mr-1.5" />演示版本冲突</button><button onClick={() => setPublishOpen(true)} className="rounded-xl bg-brand text-white px-4 py-2.5 text-xs font-medium hover:opacity-90"><Share2 size={14} className="inline mr-1.5" />发布成果</button></div></div><ArtifactGrid onPreview={setPreviewId} /></section>
            )}

            {tab === 'agents' && (
              <section><div className="mb-4"><h2 className="font-semibold">项目 Agent</h2><p className="text-xs text-ink-faint mt-1">由成员授权给项目使用的 Agent；项目成员仍在自己的 Conversation 中使用。</p></div><div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">{agents.map((a) => <div key={a.name} className="rounded-2xl border border-line bg-panel p-5"><div className="w-10 h-10 rounded-xl bg-brand-soft text-brand flex items-center justify-center"><a.icon size={18} /></div><div className="font-semibold mt-4 text-sm">{a.name}</div><div className="text-xs text-ink-dim mt-2 leading-5 min-h-[40px]">{a.desc}</div><div className="mt-4 pt-3 border-t border-line flex items-center justify-between"><span className="text-[10px] text-emerald-600 flex items-center gap-1"><Check size={12} />{a.access}</span><button className="text-xs text-brand">查看权限</button></div></div>)}</div></section>
            )}

            {tab === 'members' && (
              <section className="rounded-2xl border border-line bg-panel"><div className="p-5 border-b border-line flex items-center justify-between"><div><h2 className="font-semibold">项目成员</h2><p className="text-xs text-ink-faint mt-1">管理项目成员与项目内访问范围</p></div><button className="rounded-xl bg-brand text-white px-3 py-2 text-xs"><Plus size={13} className="inline mr-1" />邀请成员</button></div>{members.map((m) => <div key={m.name} className="px-5 py-4 border-b border-line last:border-0 flex items-center gap-3"><div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs ${m.color}`}>{m.initials}</div><div className="flex-1"><div className="text-sm font-medium">{m.name}</div><div className="text-xs text-ink-faint mt-0.5">{m.role}</div></div><button className="text-xs text-ink-dim hover:text-ink">项目权限 <ChevronDown size={12} className="inline" /></button></div>)}</section>
            )}
          </>
        )}
      </div>

      {publishOpen && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={() => setPublishOpen(false)}>
          <div className="w-full max-w-[480px] rounded-2xl bg-panel border border-line shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between"><h3 className="font-semibold">发布成果到项目</h3><button onClick={() => setPublishOpen(false)} className="text-ink-faint hover:text-ink"><X size={18} /></button></div>
            <p className="text-xs text-ink-dim mt-2">选择要共享的成果。发布后，项目成员可以查看并在自己的 Agent 工作中引用。</p>
            <div className="mt-5 rounded-xl border border-brand/30 bg-brand-soft/40 p-3 flex gap-3"><div className="w-9 h-9 rounded-lg bg-panel flex items-center justify-center text-brand"><FileText size={17} /></div><div><div className="text-sm font-medium">本次会话生成的产品方案</div><div className="text-[10px] text-ink-faint mt-1">文档 · 最近修改</div></div><Check size={16} className="ml-auto text-brand mt-1" /></div>
            <div className="mt-4"><label className="text-xs text-ink-dim">发布到</label><div className="mt-2 border border-line rounded-xl px-3 py-2.5 text-sm flex items-center justify-between">Atlas 产品重构 <ChevronDown size={15} /></div></div>
            <div className="mt-4 rounded-xl bg-well p-3 text-xs text-ink-dim flex gap-2"><LockKeyhole size={14} className="shrink-0 mt-0.5" />只共享所选成果，不会共享当前 Conversation、Work 或其他执行过程。</div>
            {published && <div className="mt-3 text-xs text-emerald-600 flex items-center gap-1"><Check size={13} />已加入项目共享成果（原型演示状态）</div>}
            <div className="flex justify-end gap-2 mt-6"><button onClick={() => setPublishOpen(false)} className="rounded-xl border border-line px-4 py-2 text-xs">取消</button><button onClick={() => setPublished(true)} className="rounded-xl bg-brand text-white px-4 py-2 text-xs">确认发布</button></div>
          </div>
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={() => setPreviewId(null)}>
          <div className="w-full max-w-[680px] rounded-2xl bg-panel border border-line shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between"><div className="flex items-center gap-2 text-xs text-ink-faint"><FileText size={14} />共享成果预览</div><button onClick={() => setPreviewId(null)} className="text-ink-faint hover:text-ink"><X size={18} /></button></div>
            <h2 className="text-xl font-semibold mt-5">{preview.title}</h2><p className="text-xs text-ink-faint mt-2">由 {preview.owner} 发布 · {preview.date}</p>
            <div className="mt-6 rounded-xl bg-well p-6 min-h-[180px]"><div className="text-sm font-semibold mb-3">内容摘要</div><p className="text-sm text-ink-dim leading-7">{preview.description}</p><p className="text-sm text-ink-dim leading-7 mt-3">这份成果已发布到项目空间。项目成员可以阅读、引用，也可以在自己的 Agent Conversation 中继续推进相关工作。</p></div>
            <div className="flex justify-end gap-2 mt-5"><button onClick={() => setPreviewId(null)} className="rounded-xl border border-line px-4 py-2 text-xs">关闭</button><button onClick={() => { setPreviewId(null); onBackToChat?.(); }} className="rounded-xl bg-brand text-white px-4 py-2 text-xs">带入个人 Agent</button></div>
          </div>
        </div>
      )}

      {conflictDemoOpen && <SharedResourceConflictDemo onClose={() => setConflictDemoOpen(false)} />}

      {showAllProjects && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={() => setShowAllProjects(false)}>
          <div className="w-full max-w-[420px] rounded-2xl bg-panel border border-line shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between"><h3 className="font-semibold">创建项目</h3><button onClick={() => setShowAllProjects(false)}><X size={18} /></button></div>
            <p className="text-xs text-ink-dim mt-2">原型中暂用示例数据演示项目创建入口。</p>
            <input placeholder="项目名称" className="mt-5 w-full rounded-xl border border-line bg-well px-3 py-2.5 text-sm outline-none focus:border-brand" />
            <div className="flex justify-end gap-2 mt-5"><button onClick={() => setShowAllProjects(false)} className="rounded-xl border border-line px-4 py-2 text-xs">取消</button><button onClick={() => setShowAllProjects(false)} className="rounded-xl bg-brand text-white px-4 py-2 text-xs">创建</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

function ArtifactGrid({ onPreview, limit }: { onPreview: (id: string) => void; limit?: number }) {
  const items = limit ? artifacts.slice(0, limit) : artifacts;
  const icons = [FileText, FileCode2, ImageIcon, FileSpreadsheet];
  return <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">{items.map((a, i) => { const Icon = icons[i % icons.length]; return <button key={a.id} onClick={() => onPreview(a.id)} className="text-left rounded-xl border border-line bg-panel p-4 hover:border-brand/40 transition"><div className="flex items-start justify-between"><div className="w-9 h-9 rounded-lg bg-brand-soft text-brand flex items-center justify-center"><Icon size={17} /></div><span className="text-[9px] font-semibold tracking-wide text-ink-faint bg-well px-2 py-1 rounded">{a.ext}</span></div><div className="text-sm font-semibold mt-3 leading-5">{a.title}</div><div className="text-xs text-ink-dim mt-1">{a.description}</div><div className="flex items-center justify-between mt-4 pt-3 border-t border-line text-[10px] text-ink-faint"><span>{a.owner}</span><span>{a.date}</span></div></button>; })}</div>;
}
