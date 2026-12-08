
import { useEffect, useState } from 'react'
import axios from 'axios'
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  Play,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react'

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
const PAGE_SIZE = 10

const formatCurrency = (value: number | null | undefined) =>
  value == null
    ? '—'
    : new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0,
      }).format(value)

const formatNumber = (value: number | null | undefined, digits = 2) =>
  value == null
    ? '—'
    : new Intl.NumberFormat('en-US', {
        maximumFractionDigits: digits,
      }).format(value)

function StatusBadge({ status }: { status: RunStatus }) {
  const styles: Record<RunStatus, string> = {
    PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
    RUNNING: 'bg-blue-50 text-blue-700 border-blue-200',
    COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    FAILED: 'bg-red-50 text-red-700 border-red-200',
  }

  const icons = {
    PENDING: <Clock3 size={13} />,
    RUNNING: <LoaderCircle size={13} className="animate-spin" />,
    COMPLETED: <CheckCircle2 size={13} />,
    FAILED: <AlertCircle size={13} />,
  }

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[status]}`}>
      {icons[status]}
      {status}
    </span>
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
        <span className="rounded-lg bg-blue-50 p-2 text-blue-600">{icon}</span>
      </div>
      <p className="mt-3 text-2xl font-bold text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{description}</p>
    </div>
  )
}

export default function OptimizationCenter() {
  const [runName, setRunName] = useState('NexSupply Optimization Run')
  const [optimizationType, setOptimizationType] =
    useState<OptimizationType>('stochastic')
  const [run, setRun] = useState<OptimizationRun | null>(null)
  const [scenarios, setScenarios] = useState<Scenario[]>([])
  const [scenarioTotal, setScenarioTotal] = useState(0)
  const [scenarioOffset, setScenarioOffset] = useState(0)
  const [loading, setLoading] = useState(false)
  const [scenarioLoading, setScenarioLoading] = useState(false)
  const [error, setError] = useState('')

  const isActive = run?.status === 'PENDING' || run?.status === 'RUNNING'

  // Poll the existing run-details endpoint while a job is active.
  useEffect(() => {
    if (!run || !isActive) return

    const timer = window.setInterval(async () => {
      try {
        const response = await axios.get<OptimizationRun>(`${API}/${run.id}`)
        setRun(response.data)
      } catch {
        setError('Unable to refresh the optimization status. Check the API connection.')
      }
    }, 2000)

    return () => window.clearInterval(timer)
  }, [run?.id, run?.status])

  // Load scenario records after the run has completed.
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
              offset: scenarioOffset,
              limit: PAGE_SIZE,
            },
          },
        )

        if (!cancelled) {
          setScenarios(response.data.items)
          setScenarioTotal(response.data.total)
        }
      } catch {
        if (!cancelled) {
          setError('The run completed, but scenario results could not be loaded.')
        }
      } finally {
        if (!cancelled) setScenarioLoading(false)
      }
    }

    loadScenarios()

    return () => {
      cancelled = true
    }
  }, [run?.id, run?.status, scenarioOffset])

  const submitOptimization = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    setRun(null)
    setScenarios([])
    setScenarioTotal(0)
    setScenarioOffset(0)

    try {
      const response = await axios.post<OptimizationRun>(API, {
        run_name: runName.trim(),
        optimization_type: optimizationType,
      })

      setRun(response.data)
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const detail = err.response?.data?.detail
        setError(typeof detail === 'string' ? detail : 'Unable to submit optimization. Check that the backend is running.')
      } else {
        setError('An unexpected error occurred while submitting the run.')
      }
    } finally {
      setLoading(false)
    }
  }

  const result = run?.result
  const totalPages = Math.max(1, Math.ceil(scenarioTotal / PAGE_SIZE))
  const currentPage = Math.floor(scenarioOffset / PAGE_SIZE) + 1

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Optimization Center</h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure, execute and evaluate supply-chain optimization models
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          API workflow enabled
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Objective Cost"
          value={formatCurrency(result?.objective_value)}
          description="Optimization objective value"
          icon={<TrendingUp size={18} />}
        />
        <MetricCard
          label="Service Level"
          value={result?.average_service_level == null ? '—' : `${formatNumber(result.average_service_level)}%`}
          description="Average demand service"
          icon={<Activity size={18} />}
        />
        <MetricCard
          label="Value at Risk · 95%"
          value={formatCurrency(result?.var_95)}
          description="95th percentile scenario cost"
          icon={<ShieldAlert size={18} />}
        />
        <MetricCard
          label="Conditional VaR · 95%"
          value={formatCurrency(result?.cvar_95)}
          description="Average empirical upper-tail cost"
          icon={<AlertCircle size={18} />}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(340px,0.85fr)]">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-5">
            <h2 className="font-bold text-slate-900">Configure optimization</h2>
            <p className="mt-1 text-sm text-slate-500">
              Choose a model and submit a new optimization run
            </p>
          </div>

          <form onSubmit={submitOptimization} className="space-y-5">
            <div>
              <label htmlFor="runName" className="mb-2 block text-sm font-semibold text-slate-700">
                Run name
              </label>
              <input
                id="runName"
                value={runName}
                onChange={(event) => setRunName(event.target.value)}
                maxLength={100}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                placeholder="Enter optimization run name"
              />
            </div>

            <div>
              <p className="mb-2 block text-sm font-semibold text-slate-700">
                Optimization model
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                {([
                  {
                    value: 'deterministic',
                    title: 'Deterministic',
                    detail: 'Baseline network design',
                  },
                  {
                    value: 'stochastic',
                    title: 'Stochastic',
                    detail: 'Scenario-based planning',
                  },
                  {
                    value: 'recovery',
                    title: 'Recovery',
                    detail: 'Disruption response',
                  },
                ] as const).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setOptimizationType(option.value)}
                    className={`rounded-lg border p-3 text-left transition ${
                      optimizationType === option.value
                        ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <span className="block text-sm font-bold text-slate-800">
                      {option.title}
                    </span>
                    <span className="mt-1 block text-xs text-slate-500">
                      {option.detail}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-sm font-semibold text-slate-700">Model configuration</p>
              <p className="mt-1 text-sm leading-6 text-slate-500">
                {optimizationType === 'deterministic' &&
                  'Runs the baseline deterministic network optimization using the existing backend dataset.'}
                {optimizationType === 'stochastic' &&
                  'Evaluates the stochastic network model across its configured demand and disruption scenarios.'}
                {optimizationType === 'recovery' &&
                  'Evaluates the recovery model using the established warehouse network and disruption assumptions.'}
              </p>
              <p className="mt-2 text-xs text-slate-400">
                Scenario count and confidence level are currently controlled by the backend, not this form.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || !runName.trim()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <Play size={17} />
              )}
              {loading ? 'Submitting...' : 'Run optimization'}
            </button>
          </form>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle size={17} className="mt-0.5 shrink-0" />
              {error}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900">Execution monitor</h2>
              <p className="mt-1 text-sm text-slate-500">Latest submitted run</p>
            </div>
            {run && <StatusBadge status={run.status} />}
          </div>

          {!run ? (
            <div className="flex min-h-64 flex-col items-center justify-center text-center">
              <div className="rounded-full bg-slate-100 p-4 text-slate-400">
                <Activity size={25} />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-700">No active run</p>
              <p className="mt-1 max-w-xs text-xs leading-5 text-slate-400">
                Configure an optimization and submit it to monitor execution here.
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-5">
              <div>
                <p className="text-xs text-slate-400">Run ID</p>
                <p className="mt-1 text-lg font-bold text-slate-900">NS-{String(run.id).padStart(4, '0')}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Run name</p>
                <p className="mt-1 text-sm font-semibold text-slate-800">{run.run_name}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-slate-400">Model</p>
                  <p className="mt-1 text-sm font-semibold capitalize text-slate-800">{run.optimization_type}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Created</p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {new Date(run.created_at).toLocaleString()}
                  </p>
                </div>
              </div>

              {isActive && (
                <div className="rounded-lg border border-blue-100 bg-blue-50 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-blue-700">
                    <LoaderCircle size={16} className="animate-spin" />
                    Optimization is processing
                  </div>
                  <p className="mt-1 text-xs text-blue-600">
                    Status refreshes automatically every 2 seconds.
                  </p>
                </div>
              )}

              {run.status === 'COMPLETED' && (
                <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                    <CheckCircle2 size={17} />
                    Optimization completed successfully
                  </div>
                  {run.completed_at && (
                    <p className="mt-1 text-xs text-emerald-600">
                      Completed: {new Date(run.completed_at).toLocaleString()}
                    </p>
                  )}
                </div>
              )}

              {run.status === 'FAILED' && (
                <div className="rounded-lg border border-red-100 bg-red-50 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-red-700">
                    <AlertCircle size={17} />
                    Optimization failed
                  </div>
                  <p className="mt-2 break-words text-xs leading-5 text-red-600">
                    {run.error_message || 'The backend did not provide an error message.'}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={async () => {
                  try {
                    const response = await axios.get<OptimizationRun>(`${API}/${run.id}`)
                    setRun(response.data)
                    setError('')
                  } catch {
                    setError('Unable to refresh this run.')
                  }
                }}
                className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-800"
              >
                <RefreshCw size={15} />
                Refresh status
              </button>
            </div>
          )}
        </section>
      </div>

      {run?.status === 'COMPLETED' && result && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-5">
            <h2 className="font-bold text-slate-900">Optimization results</h2>
            <p className="mt-1 text-sm text-slate-500">
              Results returned by the optimization service
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Objective value</p>
              <p className="mt-2 text-xl font-bold text-slate-900">{formatCurrency(result.objective_value)}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Average shortage</p>
              <p className="mt-2 text-xl font-bold text-slate-900">{formatNumber(result.average_shortage)}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Service level</p>
              <p className="mt-2 text-xl font-bold text-slate-900">
                {result.average_service_level == null ? '—' : `${formatNumber(result.average_service_level)}%`}
              </p>
            </div>
          </div>
        </section>
      )}

      {run?.status === 'COMPLETED' && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
            <div>
              <h2 className="font-bold text-slate-900">Scenario results</h2>
              <p className="mt-1 text-sm text-slate-500">
                {scenarioTotal} scenarios returned by the backend
              </p>
            </div>
            <span className="text-xs text-slate-400">Page size: {PAGE_SIZE}</span>
          </div>

          {scenarioLoading ? (
            <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
              <LoaderCircle size={17} className="animate-spin" />
              Loading scenarios...
            </div>
          ) : scenarios.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">No scenario records available for this run.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Scenario</th>
                    <th className="px-5 py-3 text-right font-semibold">Total cost</th>
                    <th className="px-5 py-3 text-right font-semibold">Service level</th>
                    <th className="px-5 py-3 text-right font-semibold">Shortage quantity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scenarios.map((scenario) => (
                    <tr key={scenario.scenario_number} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-semibold text-slate-800">#{scenario.scenario_number}</td>
                      <td className="px-5 py-3 text-right tabular-nums text-slate-700">{formatCurrency(scenario.total_cost)}</td>
                      <td className="px-5 py-3 text-right tabular-nums text-slate-700">{formatNumber(scenario.service_level)}%</td>
                      <td className="px-5 py-3 text-right tabular-nums text-slate-700">{formatNumber(scenario.shortage_quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4">
            <p className="text-xs text-slate-500">
              Page {currentPage} of {totalPages}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={scenarioOffset === 0 || scenarioLoading}
                onClick={() => setScenarioOffset(Math.max(0, scenarioOffset - PAGE_SIZE))}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={scenarioOffset + PAGE_SIZE >= scenarioTotal || scenarioLoading}
                onClick={() => setScenarioOffset(scenarioOffset + PAGE_SIZE)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
