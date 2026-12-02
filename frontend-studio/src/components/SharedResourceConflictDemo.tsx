import { useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowLeft, Check, Code2,
  FileImage, FileText, GitCompareArrows, History, LockKeyhole,
  RotateCcw, Save, ShieldCheck,
} from 'lucide-react';

type FileKind = 'document' | 'code' | 'binary';
type Stage = 'editing' | 'conflict' | 'resolved';

const scenarios: Record<FileKind, {
  label: string;
  filename: string;
  icon: typeof FileText;
  base: string;
  current: string;
  mine: string;
  canMerge: boolean;
}> = {
  document: {
    label: '产品方案文档',
    filename: 'product-experience.md',
    icon: FileText,
    base: '## 首页体验\n\n首页以个人 Agent 对话为主入口。\n\n## 项目协作\n\n项目用于共享知识与交付成果。\n\n## 权限边界\n\n个人 Conversation 默认私有。',
    current: '## 首页体验\n\n首页以个人 Agent 对话为主入口，并展示近期工作。\n\n## 项目协作\n\n项目用于共享知识、交付成果和项目 Work。\n\n## 权限边界\n\n个人 Conversation 默认私有。',
    mine: '## 首页体验\n\n首页以个人 Agent 对话为主入口。\n\n## 项目协作\n\n项目用于共享知识与交付成果。\n\n## 权限边界\n\n个人 Conversation 默认私有，发布成果前展示可见范围。',
    canMerge: true,
  },
  code: {
    label: '前端组件代码',
    filename: 'ProjectHome.tsx',
    icon: Code2,
    base: 'export function ProjectHome() {\n  return <main>\n    <ProjectWorkList />\n  </main>\n}',
    current: 'export function ProjectHome() {\n  return <main>\n    <ProjectWorkList compact />\n    <RecentArtifacts />\n  </main>\n}',
    mine: 'export function ProjectHome() {\n  return <main>\n    <ProjectWorkList />\n    <ProjectMembers />\n  </main>\n}',
    canMerge: true,
  },
  binary: {
    label: '设计稿图片',
    filename: 'project-home.fig',
    icon: FileImage,
    base: '二进制文件 · Version 12 · 8.4 MB',
    current: '二进制文件 · Version 13 · 8.7 MB（周宁更新）',
    mine: '二进制文件 · 本地修改 · 8.6 MB（林晓修改）',
    canMerge: false,
  },
};

export function SharedResourceConflictDemo({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState<FileKind>('document');
  const [stage, setStage] = useState<Stage>('editing');
  const [resolution, setResolution] = useState<'keep' | 'replace' | 'merge' | 'copy' | null>(null);
  const [mergedText, setMergedText] = useState('');
  const [version, setVersion] = useState(13);
  const scenario = scenarios[kind];
  const Icon = scenario.icon;

  const reset = (nextKind = kind) => {
    setKind(nextKind);
    setStage('editing');
    setResolution(null);
    setMergedText('');
    setVersion(13);
  };

  const beginMerge = () => {
    setMergedText(scenario.current + (kind === 'code'
      ? '\n\n// 保留双方修改：成员列表由当前版本保留，导航改动由本次修改补入。'
      : '\n\n## 补充权限说明\n\n发布成果前展示可见范围。'));
    setResolution('merge');
  };

  const resolvedMessage = useMemo(() => {
    if (resolution === 'keep') return '已保留当前版本。你的修改作为未采纳版本保存，可随时重新打开。';
    if (resolution === 'replace') return '已用你的修改生成新版本。原当前版本仍保留在历史记录中。';
    if (resolution === 'merge') return '合并结果已提交为新版本，基于最新版本再次校验后成为当前版本。';
    if (resolution === 'copy') return '已将你的修改另存为一个独立 Artifact。项目当前文件保持不变，双方内容都可以继续使用。';
    return '';
  }, [resolution]);

  return (
    <div className="fixed inset-0 z-[70] bg-page text-ink flex flex-col">
      <header className="h-14 shrink-0 border-b border-line bg-panel flex items-center px-5 gap-3">
        <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-raise flex items-center justify-center" aria-label="返回项目">
          <ArrowLeft size={17} />
        </button>
        <div className="min-w-0">
          <div className="text-sm font-semibold">共享资源 · 版本冲突</div>
          <div className="text-[11px] text-ink-faint">Atlas 产品重构 / Workspace</div>
        </div>
        <div className="ml-auto flex items-center gap-2 text-[11px] text-ink-faint">
          <LockKeyhole size={13} /> 修改在个人工作副本中进行
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-[1120px] mx-auto px-5 md:px-8 py-7">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="text-xs text-brand font-medium mb-2">交互原型 · 场景演示</div>
              <h1 className="text-2xl font-semibold tracking-tight">有人先提交了修改，怎么办？</h1>
              <p className="text-sm text-ink-dim mt-2 max-w-2xl leading-6">两个人从同一个版本开始修改。周宁先提交了 Version 13；林晓提交时发现基础版本已经过期。系统保留双方修改，不静默覆盖。</p>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-line bg-panel p-1">
              {(['document', 'code', 'binary'] as FileKind[]).map((item) => (
                <button key={item} onClick={() => reset(item)} className={`px-3 py-2 rounded-lg text-xs transition ${kind === item ? 'bg-brand text-white' : 'text-ink-dim hover:bg-raise'}`}>
                  {item === 'document' ? '文档' : item === 'code' ? '代码' : '二进制'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-5 mt-7">
            <main className="min-w-0 space-y-5">
              <section className="rounded-2xl border border-line bg-panel p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-brand-soft text-brand flex items-center justify-center"><Icon size={19} /></div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">{scenario.filename}</div>
                    <div className="text-xs text-ink-faint mt-1">{scenario.label} · 当前 Version {version}</div>
                  </div>
                  <span className="text-[10px] px-2.5 py-1 rounded-full bg-well text-ink-dim">项目共享资源</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-5">
                  <VersionCard title="共同起点" version="Version 12" person="两人开始编辑" body={scenario.base} />
                  <VersionCard title="当前版本" version="Version 13" person="周宁 · 先提交" body={scenario.current} accent="current" />
                  <VersionCard title="你的修改" version="基于 Version 12" person="林晓 · 尚未提交" body={scenario.mine} accent="mine" />
                </div>
                {stage === 'editing' && (
                  <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-well p-4">
                    <div className="text-xs text-ink-dim leading-5">你编辑时依据的是 Version 12，但项目当前已经是 Version 13。现在尝试提交，系统会先检查基础版本。</div>
                    <button onClick={() => setStage('conflict')} className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-brand text-white px-4 py-2.5 text-xs font-medium hover:opacity-90">
                      <Save size={14} />提交我的修改
                    </button>
                  </div>
                )}
                {stage === 'conflict' && !resolution && (
                  <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                    <div className="flex items-start gap-3">
                      <AlertTriangle size={18} className="text-amber-600 mt-0.5 shrink-0" />
                      <div>
                        <div className="text-sm font-semibold">提交未生效：文件已被其他人更新</div>
                        <p className="text-xs text-ink-dim mt-1 leading-5">项目当前版本保持不变。你的修改已安全保留为候选版本，不会丢失，也不会覆盖周宁的修改。</p>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button onClick={() => { setResolution('keep'); setStage('resolved'); }} className="rounded-lg border border-line bg-panel px-3 py-2 text-xs hover:bg-raise">保留当前版本</button>
                      <button onClick={() => { setResolution('replace'); setVersion(14); setStage('resolved'); }} className="rounded-lg border border-line bg-panel px-3 py-2 text-xs hover:bg-raise">用我的修改替换</button>
                      {scenario.canMerge && <button onClick={beginMerge} className="rounded-lg bg-brand text-white px-3 py-2 text-xs hover:opacity-90">对比并合并</button>}
                      {!scenario.canMerge && <button onClick={() => { setResolution('copy'); setStage('resolved'); }} className="rounded-lg border border-line bg-panel px-3 py-2 text-xs hover:bg-raise">另存为新文件</button>}
                    </div>
                  </div>
                )}
                {resolution === 'merge' && (
                  <div className="mt-5 rounded-xl border border-brand/30 bg-brand-soft/20 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div><div className="text-sm font-semibold">合并候选</div><div className="text-xs text-ink-dim mt-1">请检查合并内容，再提交为新版本</div></div>
                      <span className="text-[10px] text-brand bg-panel rounded-full px-2 py-1">未提交</span>
                    </div>
                    <textarea value={mergedText} onChange={(e) => setMergedText(e.target.value)} rows={9} className="mt-3 w-full rounded-lg border border-line bg-panel p-3 text-xs leading-5 font-mono text-ink outline-none focus:border-brand resize-y" />
                    <div className="flex justify-end gap-2 mt-3">
                      <button onClick={() => setResolution(null)} className="rounded-lg border border-line px-3 py-2 text-xs">返回选择</button>
                      <button onClick={() => { setVersion(14); setStage('resolved'); }} disabled={!mergedText.trim()} className="rounded-lg bg-brand text-white px-3 py-2 text-xs disabled:opacity-40">提交合并结果</button>
                    </div>
                  </div>
                )}
                {stage === 'resolved' && (
                  <div className="mt-5 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4">
                    <div className="flex items-start gap-3"><Check size={18} className="text-emerald-600 mt-0.5" /><div><div className="text-sm font-semibold">处理完成 · 当前 Version {version}</div><p className="text-xs text-ink-dim mt-1 leading-5">{resolvedMessage}</p></div></div>
                    <div className="mt-3 flex items-center gap-2 text-[11px] text-ink-faint"><History size={13} />Version 12、13 和本次修改均保留在历史记录中</div>
                    <button onClick={() => reset()} className="mt-4 inline-flex items-center gap-2 text-xs text-brand font-medium"><RotateCcw size={13} />重新演示一次</button>
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-line bg-panel p-5">
                <div className="flex items-center gap-2"><GitCompareArrows size={16} className="text-brand" /><h2 className="text-sm font-semibold">版本变化</h2></div>
                <div className="mt-4 space-y-3">
                  <HistoryRow version="12" title="共同基础版本" detail="林晓、周宁开始各自修改" status="基础版本" />
                  <HistoryRow version="13" title="周宁提交修改" detail="更新了项目共享文件 · 今天 10:32" status="当前版本" active />
                  {stage !== 'editing' && <HistoryRow version={resolution === 'replace' || resolution === 'merge' ? '14' : resolution === 'copy' ? '副本' : '候选'} title={resolution === 'replace' ? '林晓提交并替换当前内容' : resolution === 'merge' ? '合并结果' : resolution === 'copy' ? '林晓另存为独立文件' : resolution === 'keep' ? '林晓的未采纳修改' : '林晓的修改候选'} detail="基于 Version 12 创建，原版本不被改写" status={resolution === 'copy' ? '独立文件' : resolution === 'keep' ? '未采纳' : stage === 'resolved' ? '新当前版本' : '待处理'} />}
                </div>
              </section>
            </main>

            <aside className="space-y-4">
              <section className="rounded-2xl border border-line bg-panel p-5">
                <div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck size={17} className="text-brand" />冲突处理规则</div>
                <ul className="mt-4 space-y-3 text-xs text-ink-dim leading-5">
                  <li>• 每次修改记录开始时所依据的版本。</li>
                  <li>• 基础版本过期时拒绝提交，不覆盖当前版本。</li>
                  <li>• 双方修改都保留，可选择后续处理方式。</li>
                  <li>• 所有采纳操作都会生成新版本，历史版本不可改写。</li>
                </ul>
              </section>
              <section className="rounded-2xl border border-line bg-panel p-5">
                <div className="text-sm font-semibold">谁来决定？</div>
                <p className="text-xs text-ink-dim mt-2 leading-5">Agent 可以提出合并建议，但不能自行覆盖项目共享资源。项目资源由项目工作负责人确认采纳。</p>
                <div className="mt-3 rounded-lg bg-well p-3 flex items-center gap-2 text-xs"><span className="w-7 h-7 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center">陈</span><div><div className="font-medium">陈宇</div><div className="text-[10px] text-ink-faint">项目工作负责人 · 确认人</div></div></div>
              </section>
              <button onClick={onClose} className="w-full rounded-xl border border-line bg-panel py-3 text-xs font-medium hover:bg-raise">返回项目空间</button>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}

function VersionCard({ title, version, person, body, accent }: { title: string; version: string; person: string; body: string; accent?: 'current' | 'mine' }) {
  return (
    <div className={`rounded-xl border p-3 min-w-0 ${accent === 'current' ? 'border-emerald-500/30 bg-emerald-500/5' : accent === 'mine' ? 'border-brand/30 bg-brand-soft/20' : 'border-line bg-well'}`}>
      <div className="text-[11px] font-semibold">{title}</div>
      <div className="text-[10px] text-ink-faint mt-1">{version} · {person}</div>
      <pre className="mt-3 text-[10px] leading-4 text-ink-dim whitespace-pre-wrap break-words max-h-36 overflow-hidden font-mono">{body}</pre>
    </div>
  );
}

function HistoryRow({ version, title, detail, status, active }: { version: string; title: string; detail: string; status: string; active?: boolean }) {
  return (
    <div className="flex items-start gap-3">
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-semibold shrink-0 ${active ? 'bg-emerald-500/10 text-emerald-700' : 'bg-well text-ink-dim'}`}>v{version}</div>
      <div className="min-w-0 flex-1"><div className="text-xs font-medium">{title}</div><div className="text-[10px] text-ink-faint mt-1">{detail}</div></div>
      <span className="text-[9px] rounded-full bg-well px-2 py-1 text-ink-faint">{status}</span>
    </div>
  );
}
