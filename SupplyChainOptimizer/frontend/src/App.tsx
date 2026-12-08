import DisruptionMonitor from './components/DisruptionMonitor'

import ScenarioExplorer from './components/ScenarioExplorer'
import OptimizationCenter from './components/OptimizationCenter'
import RiskAnalytics from './components/RiskAnalytics'
import NetworkMap from './components/NetworkMap'
import RecoveryCenter from './components/RecoveryCenter'
import RunHistory from './components/RunHistory'
import { useState } from 'react'
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Database,
  GitBranch,
  LayoutDashboard,
  MapPin,
  Menu,
  Network,
  Play,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Truck,
  Warehouse,
  X,
  Zap,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const navigation = [
  { label: 'Overview', icon: LayoutDashboard, section: 'WORKSPACE' },
  { label: 'Network Map', icon: Network },
  { label: 'Optimization Center', icon: SlidersHorizontal },
  { label: 'Risk Analytics', icon: ShieldAlert },
  { label: 'Disruption Monitor', icon: Activity, section: 'OPERATIONS' },
  { label: 'Recovery Center', icon: RotateCcw },
  { label: 'Scenario Explorer', icon: Database },
  { label: 'Run History', icon: Clock3, section: 'SYSTEM' },
]

const costData = [
  { day: 'Mon', deterministic: 390, stochastic: 430 },
  { day: 'Tue', deterministic: 420, stochastic: 455 },
  { day: 'Wed', deterministic: 400, stochastic: 440 },
  { day: 'Thu', deterministic: 460, stochastic: 490 },
  { day: 'Fri', deterministic: 430, stochastic: 470 },
  { day: 'Sat', deterministic: 480, stochastic: 520 },
  { day: 'Sun', deterministic: 450, stochastic: 495 },
]

const runs = [
  { id: 'NS-0010', model: 'Recovery Optimization', status: 'Completed', cost: '$474,907', time: '2 min ago' },
  { id: 'NS-0009', model: 'Stochastic Optimization', status: 'Completed', cost: '$496,880', time: '18 min ago' },
  { id: 'NS-0008', model: 'Deterministic Optimization', status: 'Completed', cost: '$450,600', time: '1 hr ago' },
]

function App() {
  const [activePage, setActivePage] = useState('Overview')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="min-h-screen bg-[#f5f7fb] text-slate-800">
      {sidebarOpen && (
        <button
          className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[258px] flex-col bg-[#111c32] text-slate-300 transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-[76px] items-center justify-between border-b border-white/10 px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500 text-white">
              <GitBranch size={21} />
            </div>
            <div>
              <div className="text-lg font-bold tracking-tight text-white">NexSupply</div>
              <div className="text-[10px] font-semibold uppercase tracking-[2px] text-slate-400">
                Control Tower
              </div>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-4 pt-7">
          <div className="mb-3 px-3 text-[10px] font-bold tracking-[1.8px] text-slate-500">
            NAVIGATION
          </div>
          {navigation.map((item) => {
            const Icon = item.icon
            return (
              <div key={item.label}>
                {item.section && (
                  <div className="mb-3 mt-6 px-3 text-[10px] font-bold tracking-[1.8px] text-slate-500">
                    {item.section}
                  </div>
                )}
                <button
                  onClick={() => {
                    setActivePage(item.label)
                    setSidebarOpen(false)
                  }}
                  className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-[13px] font-medium transition ${
                    activePage === item.label
                      ? 'bg-blue-500 text-white shadow-lg shadow-blue-950/30'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon size={17} strokeWidth={1.8} />
                  {item.label}
                  {item.label === 'Disruption Monitor' && (
                    <span className="ml-auto h-2 w-2 rounded-full bg-amber-400" />
                  )}
                </button>
              </div>
            )
          })}
        </div>

        <div className="mt-auto p-4">
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <div className="mb-3 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="text-xs font-semibold text-white">System operational</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Optimization services are ready. Network data is available.
            </p>
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-[10px] text-slate-500">
              <span>API connection</span>
              <span className="font-semibold text-emerald-400">UI preview</span>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-3 border-t border-white/10 px-2 pt-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500/20 text-xs font-bold text-blue-300">
              SN
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-white">Workspace Admin</div>
              <div className="text-[10px] text-slate-500">Administrator</div>
            </div>
            <Settings size={16} className="text-slate-500" />
          </div>
        </div>
      </aside>

      <main className="min-h-screen lg:ml-[258px]">
        <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200 bg-white/95 px-5 backdrop-blur sm:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </button>
            <div>
              <div className="text-sm font-bold text-slate-800">{activePage}</div>
              <div className="mt-0.5 hidden text-[11px] text-slate-400 sm:block">
                Supply chain intelligence / {activePage}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-5">
            <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 md:flex">
              <Search size={15} className="text-slate-400" />
              <input
                placeholder="Search anything..."
                className="w-36 bg-transparent text-xs outline-none placeholder:text-slate-400"
              />
              <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[9px] text-slate-400">
                /
              </span>
            </div>
            <button className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Notifications">
              <Bell size={18} />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full border-2 border-white bg-rose-500" />
            </button>
            <div className="hidden h-8 border-l border-slate-200 sm:block" />
            <button className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <span className="hidden sm:inline">Main Network</span>
              <ChevronDown size={14} />
            </button>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] space-y-6 p-5 sm:p-8">
          {activePage === 'Overview' ? (
          <>
          <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[1.5px] text-blue-600">
                <Zap size={13} />
                Decision intelligence platform
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
                Supply Chain Overview
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                Monitor network performance, risk exposure and optimization results.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 shadow-sm hover:bg-slate-50">
                <CalendarDays size={15} />
                Last 7 days
                <ChevronDown size={13} />
              </button>
              <button
                onClick={() => setActivePage('Optimization Center')}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm shadow-blue-200 transition hover:bg-blue-700"
              >
                <Play size={14} fill="currentColor" />
                New optimization
              </button>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              title="Total network cost"
              value="$474.9K"
              change="5.2%"
              direction="down"
              detail="vs. deterministic baseline"
              icon={Database}
              iconColor="blue"
            />
            <KpiCard
              title="Service level"
              value="99.57%"
              change="8.55%"
              direction="up"
              detail="vs. stochastic baseline"
              icon={CheckCircle2}
              iconColor="emerald"
            />
            <KpiCard
              title="Active facilities"
              value="12"
              change="Across 3 regions"
              detail="Suppliers and warehouses"
              icon={Warehouse}
              iconColor="violet"
            />
            <KpiCard
              title="Risk exposure (CVaR 95)"
              value="$692.5K"
              change="95% confidence"
              detail="Recovery model estimate"
              icon={ShieldAlert}
              iconColor="amber"
            />
          </section>

          <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-800">Network cost performance</h2>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Illustrative weekly cost trend · USD thousands
                  </p>
                </div>
                <div className="flex items-center gap-4 text-[10px] font-medium text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-blue-500" />
                    Deterministic
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-violet-400" />
                    Stochastic
                  </span>
                </div>
              </div>
              <div className="mt-5 h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={costData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="blueFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.18} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="violetFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#a78bfa" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#a78bfa" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#eef1f6" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} dy={10} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={(v) => `$${v}k`} />
                    <Tooltip
                      contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 11 }}
                      formatter={(value) => [`$${value}K`]}
                    />
                    <Area type="monotone" dataKey="stochastic" stroke="#a78bfa" strokeWidth={2} fill="url(#violetFill)" />
                    <Area type="monotone" dataKey="deterministic" stroke="#3b82f6" strokeWidth={2.5} fill="url(#blueFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-2 text-[10px] text-slate-400">
                Demo visualization data. Replace with persisted optimization results when API integration is added.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-800">Network health</h2>
                  <p className="mt-1 text-[11px] text-slate-400">Current network snapshot</p>
                </div>
                <span className="rounded-md bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-600">
                  Operational
                </span>
              </div>
              <div className="mt-5 space-y-5">
                <HealthRow icon={Truck} label="Suppliers" value="5" status="All available" />
                <HealthRow icon={Warehouse} label="Warehouses" value="4" status="All operational" />
                <HealthRow icon={MapPin} label="Regions" value="3" status="Connected" />
                <HealthRow icon={GitBranch} label="Active routes" value="18" status="Network connected" />
              </div>
              <button
                onClick={() => setActivePage('Network Map')}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Explore network <ArrowUpRight size={14} />
              </button>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-800">Recent optimization runs</h2>
                  <p className="mt-1 text-[11px] text-slate-400">Latest model execution records</p>
                </div>
                <button
                  onClick={() => setActivePage('Run History')}
                  className="text-[11px] font-semibold text-blue-600 hover:text-blue-700"
                >
                  View history
                </button>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[540px] text-left">
                  <thead>
                    <tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400">
                      <th className="pb-3 font-semibold">Run ID</th>
                      <th className="pb-3 font-semibold">Model</th>
                      <th className="pb-3 font-semibold">Status</th>
                      <th className="pb-3 font-semibold">Objective cost</th>
                      <th className="pb-3 text-right font-semibold">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {runs.map((run) => (
                      <tr key={run.id} className="border-b border-slate-50 last:border-0">
                        <td className="py-4 text-xs font-semibold text-blue-600">{run.id}</td>
                        <td className="py-4 text-xs text-slate-600">{run.model}</td>
                        <td className="py-4">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            {run.status}
                          </span>
                        </td>
                        <td className="py-4 text-xs font-semibold text-slate-700">{run.cost}</td>
                        <td className="py-4 text-right text-[10px] text-slate-400">{run.time}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-800">Risk & recovery</h2>
                  <p className="mt-1 text-[11px] text-slate-400">Latest recovery model metrics</p>
                </div>
                <ShieldAlert size={17} className="text-amber-500" />
              </div>
              <div className="mt-5 rounded-lg bg-amber-50/70 p-4">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-700">
                  CVaR at 95%
                </div>
                <div className="mt-1 text-2xl font-bold tracking-tight text-slate-800">$692,505</div>
                <div className="mt-1 text-[10px] text-slate-500">Average cost in the worst 5% tail</div>
              </div>
              <div className="mt-4 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">VaR 95%</span>
                  <span className="text-xs font-bold text-slate-700">$599,635</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">Average shortage</span>
                  <span className="text-xs font-bold text-slate-700">16.72 units</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">Average service level</span>
                  <span className="text-xs font-bold text-emerald-600">99.57%</span>
                </div>
              </div>
              <button
                onClick={() => setActivePage('Risk Analytics')}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                View risk analysis <ArrowUpRight size={14} />
              </button>
            </div>
          </section>
        </>


        ) : activePage === 'Disruption Monitor' ? (
          <DisruptionMonitor />
        ) : activePage === 'Risk Analytics' ? (
          <RiskAnalytics />
        ) : activePage === 'Optimization Center' ? (
          <OptimizationCenter />
        ) : activePage === 'Network Map' ? (
          <NetworkMap />
        ) : activePage === 'Recovery Center' ? (
          <RecoveryCenter />
        ) : activePage === 'Scenario Explorer' ? (
          <ScenarioExplorer />
        ) : activePage === 'Run History' ? (
          <RunHistory />
        ) : (
        

        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <h2 className="text-lg font-bold text-slate-800">{activePage}</h2>
          <p className="mt-2 text-sm text-slate-500">
            This module is under development.
          </p>
        </div>
      )}
          <footer className="flex flex-col justify-between gap-2 border-t border-slate-200 py-4 text-[10px] text-slate-400 sm:flex-row">
            <span>NexSupply Control Tower · Supply Chain Optimization Platform</span>
            <span>Dashboard preview · Backend integration pending</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

function KpiCard({
  title,
  value,
  change,
  direction,
  detail,
  icon: Icon,
  iconColor,
}: {
  title: string
  value: string
  change: string
  direction?: 'up' | 'down'
  detail: string
  icon: React.ElementType
  iconColor: 'blue' | 'emerald' | 'violet' | 'amber'
}) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    violet: 'bg-violet-50 text-violet-600',
    amber: 'bg-amber-50 text-amber-600',
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500">{title}</span>
        <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${colors[iconColor]}`}>
          <Icon size={18} />
        </span>
      </div>
      <div className="mt-4 flex items-end justify-between gap-2">
        <div className="text-[25px] font-bold tracking-tight text-slate-900">{value}</div>
        {change && (
          <span className={`mb-1 flex items-center gap-1 text-[10px] font-semibold ${
            direction === 'down' ? 'text-emerald-600' : direction === 'up' ? 'text-emerald-600' : 'text-slate-500'
          }`}>
            {direction === 'down' && <ArrowDownRight size={13} />}
            {direction === 'up' && <ArrowUpRight size={13} />}
            {change}
          </span>
        )}
      </div>
      <div className="mt-1 text-[10px] text-slate-400">{detail}</div>
    </div>
  )
}

function HealthRow({
  icon: Icon,
  label,
  value,
  status,
}: {
  icon: React.ElementType
  label: string
  value: string
  status: string
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-50 text-slate-500">
        <Icon size={17} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold text-slate-700">{label}</div>
        <div className="mt-0.5 text-[10px] text-slate-400">{status}</div>
      </div>
      <div className="text-sm font-bold text-slate-800">{value}</div>
    </div>
  )
}

export default App


