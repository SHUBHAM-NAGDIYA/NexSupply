
import { useMemo, useState, type FormEvent } from 'react'
import axios from 'axios'
import {
  AlertCircle,
  Database,
  Search,
  SlidersHorizontal,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react'

type OptimizationType = 'deterministic' | 'stochastic' | 'recovery'
type RunStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED'

interface OptimizationRun {
  id: number
  run_name: string
  optimization_type: OptimizationType
  status: RunStatus
  created_at: string
  completed_at: string | null
  error_message: string | null
  result: {
    objective_value: number
    average_service_level: number | null
    average_shortage: number | null
    var_95: number | null
    cvar_95: number | null
  } | null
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
const PAGE_SIZE = 15

const formatNumber = (value: number, digits = 2) =>
  new Intl.NumberFormat('en-US', {
    maximumFractionDigits: digits,
  }).format(value)

export default function ScenarioExplorer() {
  const [runId, setRunId] = useState('')
  const [run, setRun] = useState<OptimizationRun | null>(null)
  const [scenarios, setScenarios] = useState<Scenario[]>([])
  const [scenarioTotal, setScenarioTotal] = useState(0)

  const [search, setSearch] = useState('')
  const [minCost, setMinCost] = useState('')
  const [maxCost, setMaxCost] = useState('')
  const [minService, setMinService] = useState('')
  const [shortageFilter, setShortageFilter] = useState('all')
  const [sortBy, setSortBy] = useState('scenario_number')
  const [sortOrder, setSortOrder] = useState('asc')
  const [page, setPage] = useState(0)

  const [selectedScenario, setSelectedScenario] =
    useState<Scenario | null>(null)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const loadScenarios = async (event: FormEvent<HTMLFormElement>) => {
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
    setSelectedScenario(null)
    setPage(0)

    try {
      const runResponse = await axios.get<OptimizationRun>(`${API}/${id}`)
      const runData = runResponse.data

      if (runData.status !== 'COMPLETED') {
        setRun(runData)
        setError(
          `Run ${id} is ${runData.status}. Scenario Explorer requires a completed run.`,
        )
        return
      }

      const scenarioResponse = await axios.get<ScenarioPage>(
        `${API}/${id}/scenarios`,
        { params: { offset: 0, limit: 500 } },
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
        setError('Unexpected error while loading scenarios.')
      }
    } finally {
      setLoading(false)
    }
  }

  const filteredScenarios = useMemo(() => {
    let data = [...scenarios]

    if (search.trim()) {
      data = data.filter((scenario) =>
        String(scenario.scenario_number).includes(search.trim()),
      )
    }

    if (minCost !== '') {
      data = data.filter(
        (scenario) => scenario.total_cost >= Number(minCost),
      )
    }

    if (maxCost !== '') {
      data = data.filter(
        (scenario) => scenario.total_cost <= Number(maxCost),
      )
    }

    if (minService !== '') {
      data = data.filter(
        (scenario) => scenario.service_level >= Number(minService),
      )
    }

    if (shortageFilter === 'zero') {
      data = data.filter((scenario) => scenario.shortage_quantity === 0)
    } else if (shortageFilter === 'positive') {
      data = data.filter((scenario) => scenario.shortage_quantity > 0)
    }

    data.sort((a, b) => {
      const first = a[sortBy as keyof Scenario] as number
      const second = b[sortBy as keyof Scenario] as number
      return sortOrder === 'asc' ? first - second : second - first
    })

    return data
  }, [
    scenarios,
    search,
    minCost,
    maxCost,
    minService,
    shortageFilter,
    sortBy,
    sortOrder,
  ])

  const totalPages = Math.ceil(filteredScenarios.length / PAGE_SIZE)

  const visibleScenarios = filteredScenarios.slice(
    page * PAGE_SIZE,
    (page + 1) * PAGE_SIZE,
  )

  const resetFilters = () => {
    setSearch('')
    setMinCost('')
    setMaxCost('')
    setMinService('')
    setShortageFilter('all')
    setSortBy('scenario_number')
    setSortOrder('asc')
    setPage(0)
    setSelectedScenario(null)
  }

  const changeFilter = (callback: (value: string) => void, value: string) => {
    callback(value)
    setPage(0)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Scenario Explorer
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Search, filter, compare, and inspect individual optimization scenarios.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Database size={16} />
          Live optimization API
        </div>
      </div>

      <form
        onSubmit={loadScenarios}
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label className="mb-2 block text-sm font-semibold text-slate-700">
            Completed optimization run ID
          </label>
          <input
            type="number"
            min="1"
            value={runId}
            onChange={(event) => setRunId(event.target.value)}
            placeholder="Example: 42"
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          {loading ? 'Loading...' : 'Load scenarios'}
        </button>
      </form>

      {error && (
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} className="shrink-0" />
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
            <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500 sm:grid-cols-3">
              <p>Scenarios in database: {scenarioTotal}</p>
              <p>Scenarios loaded: {scenarios.length}</p>
              <p>Filtered scenarios: {filteredScenarios.length}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal size={17} className="text-blue-600" />
                <h3 className="font-bold text-slate-900">Scenario filters</h3>
              </div>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-blue-600 hover:text-blue-800"
              >
                Reset filters
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Scenario number
                </label>
                <div className="relative">
                  <Search
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    value={search}
                    onChange={(event) =>
                      changeFilter(setSearch, event.target.value)
                    }
                    placeholder="Search scenario..."
                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Minimum total cost
                </label>
                <input
                  type="number"
                  min="0"
                  value={minCost}
                  onChange={(event) =>
                    changeFilter(setMinCost, event.target.value)
                  }
                  placeholder="Minimum cost"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Maximum total cost
                </label>
                <input
                  type="number"
                  min="0"
                  value={maxCost}
                  onChange={(event) =>
                    changeFilter(setMaxCost, event.target.value)
                  }
                  placeholder="Maximum cost"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Minimum service level (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={minService}
                  onChange={(event) =>
                    changeFilter(setMinService, event.target.value)
                  }
                  placeholder="Minimum service level"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Shortage filter
                </label>
                <select
                  value={shortageFilter}
                  onChange={(event) =>
                    changeFilter(setShortageFilter, event.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                >
                  <option value="all">All scenarios</option>
                  <option value="zero">Zero shortage</option>
                  <option value="positive">Positive shortage</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Sort by
                </label>
                <div className="flex gap-2">
                  <select
                    value={sortBy}
                    onChange={(event) =>
                      changeFilter(setSortBy, event.target.value)
                    }
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  >
                    <option value="scenario_number">Scenario number</option>
                    <option value="total_cost">Total cost</option>
                    <option value="service_level">Service level</option>
                    <option value="shortage_quantity">Shortage</option>
                  </select>
                  <select
                    value={sortOrder}
                    onChange={(event) =>
                      changeFilter(setSortOrder, event.target.value)
                    }
                    className="rounded-lg border border-slate-300 px-2 py-2 text-sm outline-none focus:border-blue-500"
                  >
                    <option value="asc">Ascending</option>
                    <option value="desc">Descending</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 p-5">
              <h3 className="font-bold text-slate-900">Scenario register</h3>
              <p className="mt-1 text-xs text-slate-500">
                Select a scenario to inspect its available metrics.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Scenario</th>
                    <th className="px-5 py-3">Total cost</th>
                    <th className="px-5 py-3">Service level</th>
                    <th className="px-5 py-3">Shortage</th>
                    <th className="px-5 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleScenarios.map((scenario) => (
                    <tr
                      key={scenario.scenario_number}
                      className="hover:bg-blue-50/50"
                    >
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
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedScenario(scenario)}
                          className="rounded-lg border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                  {visibleScenarios.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-10 text-center text-sm text-slate-400"
                      >
                        No scenarios match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 p-4">
              <p className="text-xs text-slate-500">
                Showing {filteredScenarios.length === 0 ? 0 : page * PAGE_SIZE + 1}
                {' '}to {Math.min((page + 1) * PAGE_SIZE, filteredScenarios.length)}
                {' '}of {filteredScenarios.length} filtered scenarios
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((current) => Math.max(0, current - 1))}
                  className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-40"
                >
                  <ChevronLeft size={14} />
                  Previous
                </button>
                <span className="text-xs text-slate-500">
                  Page {totalPages === 0 ? 0 : page + 1} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages - 1}
                  onClick={() =>
                    setPage((current) => Math.min(totalPages - 1, current + 1))
                  }
                  className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-40"
                >
                  Next
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>

          {selectedScenario && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                    Scenario details
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-slate-900">
                    Scenario #{selectedScenario.scenario_number}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedScenario(null)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-white"
                  aria-label="Close scenario details"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-lg bg-white p-4">
                  <p className="text-xs text-slate-500">Scenario number</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    #{selectedScenario.scenario_number}
                  </p>
                </div>
                <div className="rounded-lg bg-white p-4">
                  <p className="text-xs text-slate-500">Total cost</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {formatNumber(selectedScenario.total_cost)}
                  </p>
                </div>
                <div className="rounded-lg bg-white p-4">
                  <p className="text-xs text-slate-500">Service level</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {formatNumber(selectedScenario.service_level)}%
                  </p>
                </div>
                <div className="rounded-lg bg-white p-4">
                  <p className="text-xs text-slate-500">Shortage quantity</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {formatNumber(selectedScenario.shortage_quantity)}
                  </p>
                </div>
              </div>
              <p className="mt-4 text-xs text-slate-500">
                These are the scenario-level fields exposed by the current API.
                Supplier assignments and route-level decisions are not available here.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  )
}
