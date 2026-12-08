
import { useState, type FormEvent } from 'react'
import axios from 'axios'
import {
  AlertCircle,
  BarChart3,
  LoaderCircle,
  RefreshCw,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

type OptimizationType = 'deterministic' | 'stochastic' | 'recovery'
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
  optimization_type: OptimizationType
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

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleString() : '—'

function buildHistogram(
  scenarios: Scenario[],
  key: 'total_cost' | 'shortage_quantity',
  binCount = 10,
) {
  if (!scenarios.length) return []

  const values = scenarios.map((scenario) => scenario[key])
  const min = Math.min(...values)
  const max = Math.max(...values)

  if (min === max) {
    return [{ range: formatNumber(min, 1), count: values.length }]
  }

  const width = (max - min) / binCount
  const bins = Array.from({ length: binCount }, (_, index) => {
    const start = min + index * width
    const end = index === binCount - 1 ? max : start + width

    return {
      range: `${formatNumber(start, 0)}–${formatNumber(end, 0)}`,
      count: 0,
    }
  })

  values.forEach((value) => {
    const index = Math.min(
      Math.floor((value - min) / width),
      binCount - 1,
    )
    bins[index].count += 1
  })

  return bins
}

function MetricCard({
  label,
  value,
  description,
  icon: Icon,
}: {
  label: string
  value: string
  description: string
  icon: typeof ShieldAlert
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
          <Icon size={18} />
        </div>
      </div>
      <p className="mt-3 text-2xl font-bold text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </div>
  )
}

export default function RiskAnalytics() {
  const [runId, setRunId] = useState('')
  const [run, setRun] = useState<OptimizationRun | null>(null)
  const [scenarios, setScenarios] = useState<Scenario[]>([])
  const [scenarioTotal, setScenarioTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const loadAnalytics = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const id = Number(runId.trim())

    if (!Number.isInteger(id) || id <= 0) {
      setError('Enter a valid positive optimization run ID.')
      return
    }

    setLoading(true)
    setError('')
    setRun(null)
    setScenarios([])
    setScenarioTotal(0)

    try {
      const runResponse = await axios.get<OptimizationRun>(`${API}/${id}`)
      const runData = runResponse.data

      if (runData.status !== 'COMPLETED') {
        setRun(runData)
        setError(
          `This run is ${runData.status}. Risk Analytics requires a completed run.`,
        )
        return
      }

      const scenarioResponse = await axios.get<ScenarioPage>(
        `${API}/${id}/scenarios`,
        {
          params: { offset: 0, limit: 500 },
        },
      )

      setRun(runData)
      setScenarios(scenarioResponse.data.items)
      setScenarioTotal(scenarioResponse.data.total)
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const detail = err.response?.data?.detail
        setError(
          typeof detail === 'string'
            ? detail
            : `Unable to load run ${id}. Check the run ID and API connection.`,
        )
      } else {
        setError('An unexpected error occurred while loading risk analytics.')
      }
    } finally {
      setLoading(false)
    }
  }

  const result = run?.result
  const costHistogram = buildHistogram(scenarios, 'total_cost')
  const shortageHistogram = buildHistogram(scenarios, 'shortage_quantity')

  const worstScenarios = [...scenarios]
    .sort((a, b) => b.total_cost - a.total_cost)
    .slice(0, 10)

  const zeroShortageCount = scenarios.filter(
    (scenario) => scenario.shortage_quantity === 0,
  ).length

  const zeroShortagePercentage =
    scenarios.length > 0
      ? (zeroShortageCount / scenarios.length) * 100
      : null

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Risk Analytics</h2>
          <p className="mt-1 text-sm text-slate-500">
            Analyze cost exposure, service risk, and disruption scenarios.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldAlert size={16} />
          Live optimization API
        </div>
      </div>

      <form
        onSubmit={loadAnalytics}
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label
            htmlFor="risk-run-id"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Completed optimization run ID
          </label>
          <input
            id="risk-run-id"
            type="number"
            min="1"
            value={runId}
            onChange={(event) => setRunId(event.target.value)}
            placeholder="Example: 39"
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <LoaderCircle size={16} className="animate-spin" />
          ) : (
            <RefreshCw size={16} />
          )}
          {loading ? 'Loading...' : 'Load risk analysis'}
        </button>
      </form>

      {error && (
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {run && (
        <>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                  Selected optimization run
                </p>
                <h3 className="mt-1 text-lg font-bold text-slate-900">
                  {run.run_name}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Run #{run.id} · {run.optimization_type}
                </p>
              </div>
              <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                {run.status}
              </span>
            </div>
            <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500 sm:grid-cols-2">
              <p>Created: {formatDate(run.created_at)}</p>
              <p>Completed: {formatDate(run.completed_at)}</p>
              <p>Scenarios returned: {scenarioTotal}</p>
              <p>Scenarios loaded: {scenarios.length}</p>
            </div>
          </div>

          {result && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                label="Objective value"
                value={formatNumber(result.objective_value)}
                description="Optimization objective"
                icon={BarChart3}
              />
              <MetricCard
                label="VaR 95%"
                value={formatNumber(result.var_95)}
                description="95th percentile cost threshold"
                icon={TrendingUp}
              />
              <MetricCard
                label="CVaR 95%"
                value={formatNumber(result.cvar_95)}
                description="Average cost in the worst 5% tail"
                icon={ShieldAlert}
              />
              <MetricCard
                label="Average shortage"
                value={formatNumber(result.average_shortage)}
                description="Average unmet demand"
                icon={TrendingDown}
              />
            </div>
          )}

          <div className="grid gap-4 xl:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="font-bold text-slate-900">Scenario cost distribution</h3>
              <p className="mt-1 text-xs text-slate-500">
                Number of scenarios within each total-cost range
              </p>
              {costHistogram.length > 0 ? (
                <div className="mt-5 h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={costHistogram}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="range" tick={{ fontSize: 10 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar
                        dataKey="count"
                        name="Scenarios"
                        fill="#2563eb"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="py-16 text-center text-sm text-slate-400">
                  No scenario data returned for this run.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="font-bold text-slate-900">Shortage distribution</h3>
              <p className="mt-1 text-xs text-slate-500">
                Number of scenarios within each shortage range
              </p>
              {shortageHistogram.length > 0 ? (
                <div className="mt-5 h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={shortageHistogram}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="range" tick={{ fontSize: 10 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar
                        dataKey="count"
                        name="Scenarios"
                        fill="#d97706"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="py-16 text-center text-sm text-slate-400">
                  No shortage data available.
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">
                Average service level
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {result?.average_service_level == null
                  ? '—'
                  : `${formatNumber(result.average_service_level)}%`}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Reported by the optimization service
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">
                Zero-shortage scenarios
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {zeroShortageCount} / {scenarios.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {zeroShortagePercentage == null
                  ? 'No scenario data'
                  : `${formatNumber(zeroShortagePercentage)}% of loaded scenarios`}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">
                Maximum scenario shortage
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {formatNumber(
                  scenarios.length
                    ? Math.max(...scenarios.map((scenario) => scenario.shortage_quantity))
                    : null,
                )}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Highest shortage in loaded scenarios
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 p-5">
              <h3 className="font-bold text-slate-900">
                Worst-case scenarios
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Top 10 scenarios ranked by total cost, highest first
              </p>
            </div>
            {worstScenarios.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Scenario</th>
                      <th className="px-5 py-3">Total cost</th>
                      <th className="px-5 py-3">Service level</th>
                      <th className="px-5 py-3">Shortage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {worstScenarios.map((scenario) => (
                      <tr key={scenario.scenario_number}>
                        <td className="px-5 py-3 font-semibold text-slate-800">
                          #{scenario.scenario_number}
                        </td>
                        <td className="px-5 py-3 tabular-nums">
                          {formatNumber(scenario.total_cost)}
                        </td>
                        <td className="px-5 py-3 tabular-nums">
                          {formatNumber(scenario.service_level)}%
                        </td>
                        <td className="px-5 py-3 tabular-nums">
                          {formatNumber(scenario.shortage_quantity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="p-8 text-center text-sm text-slate-400">
                No scenarios available for this run.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  )
}
