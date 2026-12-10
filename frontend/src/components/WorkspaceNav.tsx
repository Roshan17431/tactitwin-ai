import { Activity, ChartNoAxesCombined, ChevronRight, ClipboardList, Database, LayoutDashboard, Monitor, ScanLine, Swords } from 'lucide-react'

export function WorkspaceNav({ arena, ready, results }: { arena: boolean; ready: boolean; results: boolean }) {
  const sections = [
    { label: 'Results', href: results ? '#comparison-title' : '#results-title', icon: ChartNoAxesCombined },
    { label: 'Tactical analysis', href: '#analysis-tools-title', icon: ScanLine },
    { label: 'Coaching & practice', href: '#coach-tools-title', icon: ClipboardList },
    { label: 'Sources & validation', href: '#source-tools-title', icon: Database },
  ]
  return <aside className="workspace-nav">
    <div className="brand">
      <img src="/tactitwin.svg" width="39" height="39" alt="" />
      <div><strong>TactiTwin <em>AI</em></strong><small>Football intelligence</small></div>
    </div>
    <nav aria-label="Workspace navigation">
      <span className="nav-label">Workspace</span>
      <a href="#studio" aria-current={!arena ? 'page' : undefined}><LayoutDashboard /> Tactical Sandbox <ChevronRight className="nav-arrow" /></a>
      <a href="#arena" aria-current={arena ? 'page' : undefined}><Swords /> Challenge Arena <ChevronRight className="nav-arrow" /></a>
      {!arena && ready && <div className="section-nav">
        <span className="nav-label">Analysis tools</span>
        {sections.map(({ label, href, icon: Icon }) => <a href={href} key={label}><Icon />{label}</a>)}
      </div>}
    </nav>
    <div className="nav-foot"><Monitor size={16} /><div><strong>Local workspace</strong><small>Uncalibrated model</small></div><Activity size={16} /></div>
  </aside>
}
