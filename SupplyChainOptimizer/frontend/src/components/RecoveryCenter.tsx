
import { useEffect, useState, type FormEvent } from 'react'
import axios from 'axios'
import {
  AlertCircle,
  Activity,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  Play,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

type RunStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED'

interface OptimizationResult {
  objective_value: number
  average_service_level: number | null
  average_shortage: number | null
  var_95: number | null
  cvar_95: number | null
}

interface OptimizationRun {
  id: number
  run_name: string
  optimization_type: 'deterministic' | 'stochastic' | 'recovery'
  status: RunStatus
  created_at: string
  completed_at: string | null
  error_message: string | null
  result: OptimizationResult | null
}

interface Scenario {
  scenario_number: number
  total_cost: number
  service_level: number
  shortage_quantity: number
}

interface ScenarioPage {
  total: number
  offset: number
  limit: number
  items: Scenario[]
}

const API = '/api/v1/optimizations'

const formatNumber = (value: number | null | undefined, digits = 2) =>
  value == null
    ? '—'
    : new Intl.NumberFormat('en-US', {
        maximumFractionDigits: digits,
      }).format(value)

const formatCurrency = (value: number | null | undefined) =>
  value == null ? '—' : `$${formatNumber(value, 2)}`

const statusStyles: Record<RunStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  RUNNING: 'bg-blue-50 text-blue-700 border-blue-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FAILED: 'bg-red-50 text-red-700 border-red-200',
}

export default function RecoveryCenter() {
  const [runName, setRunName] = useState('NexSupply Recovery Analysis')
  const [run, setRun] = useState<OptimizationRun | null>(null)
  const [scenarios, setScenarios] = useState<Scenario[]>([])
  const [scenarioTotal, setScenarioTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [scenarioLoading, setScenarioLoading] = useState(false)
  const [error, setError] = useState('')

  const isActive =
    run?.status === 'PENDING' || run?.status === 'RUNNING'

  // Poll the run status while the recovery optimization is executing.
  useEffect(() => {
    if (!run || !isActive) return

    const timer = window.setInterval(async () => {
      try {
        const response = await axios.get<OptimizationRun>(
          `${API}/${run.id}`,
        )
        setRun(response.data)
      } catch {
        setError('Unable to refresh recovery status. Check the API connection.')
      }
    }, 2000)

    return () => window.clearInterval(timer)
  }, [run?.id, run?.status])

  // Retrieve scenario results after successful completion.
  useEffect(() => {
    if (!run || run.status !== 'COMPLETED') {
      setScenarios([])
      setScenarioTotal(0)
      return
    }

    let cancelled = false

    const loadScenarios = async () => {
      setScenarioLoading(true)

      try {
        const response = await axios.get<ScenarioPage>(
          `${API}/${run.id}/scenarios`,
          {
            params: {
              offset: 0,
              limit: 500,
            },
          },
        )

        if (!cancelled) {
          setScenarios(response.data.items)
          setScenarioTotal(response.data.total)
        }
      } catch {
        if (!cancelled) {
          setError('Recovery completed, but scenario results could not be loaded.')
        }
      } finally {
        if (!cancelled) setScenarioLoading(false)
      }
    }

    loadScenarios()

    return () => {
      cancelled = true
    }
  }, [run?.id, run?.status])

  const submitRecovery = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!runName.trim()) {
      setError('Please enter a recovery run name.')
      return
    }

    setError('')
    setLoading(true)
    setRun(null)
    setScenarios([])
    setScenarioTotal(0)

    try {
      const response = await axios.post<OptimizationRun>(API, {
        run_name: runName.trim(),
        optimization_type: 'recovery',
      })

      setRun(response.data)
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const detail = err.response?.data?.detail
        setError(
          typeof detail === 'string'
            ? detail
            : 'Unable to submit recovery optimization. Check that the backend is running.',
        )
      } else {
        setError('An unexpected error occurred while submitting recovery.')
      }
    } finally {
      setLoading(false)
    }
  }

  const result = run?.result

  const costChart = scenarios.slice(0, 500).map((scenario) => ({
    scenario: `S${scenario.scenario_number}`,
    cost: scenario.total_cost,
  }))

  const shortageChart = scenarios.slice(0, 500).map((scenario) => ({
    scenario: `S${scenario.scenario_number}`,
    shortage: scenario.shortage_quantity,
  }))

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
            <ShieldCheck size={23} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Supply Chain Recovery Center
            </h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
              Evaluate the recovery model under disruption scenarios and
              inspect the resulting cost, service level, and shortage metrics.
            </p>
          </div>
        </div>

        <form
          onSubmit={submitRecovery}
          className="mt-6 flex flex-col gap-3 sm:flex-row"
        >
          <input
            value={runName}
            onChange={(event) => setRunName(event.target.value)}
            maxLength={100}
            placeholder="Enter recovery run name"
            className="min-w-0 flex-1 rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />

          <button
            type="submit"
            disabled={loading || isActive}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <LoaderCircle size={17} className="animate-spin" />
            ) : (
              <Play size={17} />
            )}
            Run recovery analysis
          </button>
        </form>

        <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Current model assumptions
          </p>
          <ul className="mt-2 space-y-1 text-xs leading-5 text-slate-600">
            <li>• Existing warehouses are treated as open.</li>
            <li>• Backup supplier and region connections are assumed available.</li>
            <li>• Results represent scenario-level recovery performance, not live outage assignments.</li>
          </ul>
        </div>
      </section>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={17} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {run && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-900">Recovery execution</h3>
              <p className="mt-1 text-sm text-slate-500">
                {run.run_name} · Run #{run.id}
              </p>
            </div>

            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${statusStyles[run.status]}`}
            >
              {run.status === 'PENDING' && <Clock3 size={14} />}
              {run.status === 'RUNNING' && (
                <LoaderCircle size={14} className="animate-spin" />
              )}
              {run.status === 'COMPLETED' && <CheckCircle2 size={14} />}
              {run.status === 'FAILED' && <AlertCircle size={14} />}
              {run.status}
            </span>
          </div>

          {isActive && (
            <div className="mt-5 flex items-center gap-3 rounded-lg bg-blue-50 p-4 text-sm text-blue-700">
              <LoaderCircle size={19} className="animate-spin" />
              Recovery optimization is running. Status refreshes automatically.
            </div>
          )}

          {run.status === 'FAILED' && (
            <div className="mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
              {run.error_message || 'Recovery optimization failed.'}
            </div>
          )}

          {run.status === 'COMPLETED' && (
            <div className="mt-5 flex items-center gap-2 rounded-lg border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-700">
              <CheckCircle2 size={18} />
              Recovery analysis completed successfully.
              {run.completed_at && (
                <span className="ml-auto text-xs">
                  {new Date(run.completed_at).toLocaleString()}
                </span>
              )}
            </div>
          )}
        </section>
      )}

      {run?.status === 'COMPLETED' && result && (
        <>
          <section>
            <div className="mb-4">
              <h3 className="font-bold text-slate-900">Recovery performance</h3>
              <p className="mt-1 text-sm text-slate-500">
                Metrics returned by the recovery optimization backend.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <MetricCard
                label="Objective value"
                value={formatCurrency(result.objective_value)}
                description="Recovery model objective"
                icon={<TrendingUp size={18} />}
              />
              <MetricCard
                label="Average service level"
                value={
                  result.average_service_level == null
                    ? '—'
                    : `${formatNumber(result.average_service_level)}%`
                }
                description="Average scenario service level"
                icon={<Activity size={18} />}
              />
              <MetricCard
                label="Average shortage"
                value={formatNumber(result.average_shortage)}
                description="Average unmet demand quantity"
                icon={<RefreshCw size={18} />}
              />
              <MetricCard
                label="VaR (95%)"
                value={formatCurrency(result.var_95)}
                description="95th percentile cost risk"
                icon={<TrendingUp size={18} />}
              />
              <MetricCard
                label="CVaR (95%)"
                value={formatCurrency(result.cvar_95)}
                description="Mean cost in the worst 5% tail"
                icon={<ShieldCheck size={18} />}
              />
              <MetricCard
                label="Scenarios evaluated"
                value={formatNumber(scenarioTotal, 0)}
                description="Scenario records returned by API"
                icon={<Activity size={18} />}
              />
            </div>
          </section>

          <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="font-bold text-slate-900">Scenario recovery costs</h3>
              <p className="mt-1 text-xs text-slate-500">
                Total cost for each returned recovery scenario
              </p>

              <div className="mt-5 h-72">
                {scenarioLoading ? (
                  <ChartLoading />
                ) : costChart.length === 0 ? (
                  <ChartEmpty />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={costChart}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="scenario" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="cost" name="Total cost" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="font-bold text-slate-900">Scenario shortage quantities</h3>
              <p className="mt-1 text-xs text-slate-500">
                Unmet demand quantity across returned scenarios
              </p>

              <div className="mt-5 h-72">
                {scenarioLoading ? (
                  <ChartLoading />
                ) : shortageChart.length === 0 ? (
                  <ChartEmpty />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={shortageChart}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="scenario" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="shortage" name="Shortage" radius={[4, 4, 0, 0]}>
                        {shortageChart.map((item) => (
                          <Cell
                            key={item.scenario}
                            fill={item.shortage > 0 ? '#f59e0b' : '#10b981'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 p-5">
              <h3 className="font-bold text-slate-900">Recovery scenario register</h3>
              <p className="mt-1 text-sm text-slate-500">
                {scenarioTotal} scenarios retrieved · displaying up to 500 records
              </p>
            </div>

            {scenarioLoading ? (
              <ChartLoading />
            ) : scenarios.length === 0 ? (
              <ChartEmpty />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Scenario</th>
                      <th className="px-5 py-3 text-right">Total cost</th>
                      <th className="px-5 py-3 text-right">Service level</th>
                      <th className="px-5 py-3 text-right">Shortage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {scenarios.map((scenario) => (
                      <tr
                        key={scenario.scenario_number}
                        className="hover:bg-slate-50"
                      >
                        <td className="px-5 py-3 font-semibold text-slate-800">
                          #{scenario.scenario_number}
                        </td>
                        <td className="px-5 py-3 text-right tabular-nums">
                          {formatCurrency(scenario.total_cost)}
                        </td>
                        <td className="px-5 py-3 text-right tabular-nums">
                          {formatNumber(scenario.service_level)}%
                        </td>
                        <td className="px-5 py-3 text-right tabular-nums">
                          {formatNumber(scenario.shortage_quantity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

function MetricCard({
  label,
  value,
  description,
  icon,
}: {
  label: string
  value: string
  description: string
  icon: React.ReactNode
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{label}</p>
        <span className="rounded-lg bg-blue-50 p-2 text-blue-600">
          {icon}
        </span>
      </div>
      <p className="mt-3 text-2xl font-bold text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{description}</p>
    </div>
  )
}

function ChartLoading() {
  return (
    <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
      <LoaderCircle size={17} className="animate-spin" />
      Loading scenario data...
    </div>
  )
}

function ChartEmpty() {
  return (
    <div className="flex h-64 items-center justify-center text-sm text-slate-500">
      No scenario records available.
    </div>
  )
}
