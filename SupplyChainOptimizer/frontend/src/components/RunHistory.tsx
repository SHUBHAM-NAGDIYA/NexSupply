
import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
  Activity,
  CheckCircle2,
  Clock3,
  XCircle,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
  CalendarDays,
  Database,
} from 'lucide-react'

const API_BASE = '/api/v1/optimizations'
const PAGE_SIZE = 10
const API_LIMIT = 100

interface OptimizationRun {
  id: number
  run_name: string
  optimization_type: 'deterministic' | 'stochastic' | 'recovery'
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED'
  created_at: string
  completed_at: string | null
  error_message: string | null
}

interface OptimizationDetail extends OptimizationRun {
  result: {
    objective_value: number
    average_service_level: number | null
    average_shortage: number | null
    var_95: number | null
    cvar_95: number | null
  } | null
}

interface RunPageResponse {
  total: number
  offset: number
  limit: number
  items: OptimizationRun[]
}

const formatDate = (value: string | null) => {
  if (!value) return '—'
  return new Date(value).toLocaleString()
}

const formatDuration = (run: OptimizationRun) => {
  if (!run.completed_at) return 'In progress'
  const seconds =
    (new Date(run.completed_at).getTime() -
      new Date(run.created_at).getTime()) / 1000

  return `${Math.max(0, seconds).toFixed(1)} sec`
}

const formatCurrency = (value: number | null | undefined) => {
  if (value == null) return '—'
  return `₹${value.toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`
}

const StatusBadge = ({ status }: { status: string }) => {
  const styles: Record<string, string> = {
    COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    FAILED: 'bg-red-50 text-red-700 border-red-200',
    RUNNING: 'bg-blue-50 text-blue-700 border-blue-200',
    PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  }

  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[status] ?? 'bg-slate-100 text-slate-600 border-slate-200'}`}>
      {status}
    </span>
  )
}

export default function RunHistory() {
  const [runs, setRuns] = useState<OptimizationRun[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [typeFilter, setTypeFilter] = useState('ALL')
  const [sortOrder, setSortOrder] = useState('NEWEST')
  const [page, setPage] = useState(0)
  const [selectedRun, setSelectedRun] = useState<OptimizationDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')

  const fetchRuns = async () => {
    try {
      setLoading(true)
      setError('')

      const response = await axios.get<RunPageResponse>(API_BASE, {
        params: { offset: 0, limit: API_LIMIT },
      })

      setRuns(response.data.items)
      setTotal(response.data.total)
      setPage(0)
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.detail ?? 'Unable to load optimization history.'
          : 'An unexpected error occurred.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetchRuns()
  }, [])

  const filteredRuns = useMemo(() => {
    let data = runs.filter((run) => {
      const matchesSearch =
        run.id.toString().includes(search.trim()) ||
        run.run_name.toLowerCase().includes(search.trim().toLowerCase())

      const matchesStatus =
        statusFilter === 'ALL' || run.status === statusFilter

      const matchesType =
        typeFilter === 'ALL' || run.optimization_type === typeFilter

      return matchesSearch && matchesStatus && matchesType
    })

    data = [...data].sort((a, b) => {
      const difference =
        new Date(a.created_at).getTime() -
        new Date(b.created_at).getTime()

      return sortOrder === 'NEWEST' ? -difference : difference
    })

    return data
  }, [runs, search, statusFilter, typeFilter, sortOrder])

  const totalPages = Math.ceil(filteredRuns.length / PAGE_SIZE)

  const visibleRuns = filteredRuns.slice(
    page * PAGE_SIZE,
    (page + 1) * PAGE_SIZE,
  )

  const statistics = useMemo(() => ({
    completed: runs.filter((run) => run.status === 'COMPLETED').length,
    failed: runs.filter((run) => run.status === 'FAILED').length,
    active: runs.filter(
      (run) => run.status === 'PENDING' || run.status === 'RUNNING',
    ).length,
  }), [runs])

  const inspectRun = async (id: number) => {
    try {
      setDetailLoading(true)
      setDetailError('')
      setSelectedRun(null)

      const response = await axios.get<OptimizationDetail>(
        `${API_BASE}/${id}`,
      )

      setSelectedRun(response.data)
    } catch (err) {
      setDetailError(
        axios.isAxiosError(err)
          ? err.response?.data?.detail ?? 'Unable to load run details.'
          : 'An unexpected error occurred.',
      )
    } finally {
      setDetailLoading(false)
    }
  }

  const changeFilter = (setter: (value: string) => void, value: string) => {
    setter(value)
    setPage(0)
  }

  return (
    <div className="space-y-6">

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Run History</h2>
          <p className="mt-1 text-sm text-slate-500">
            Track, search and inspect your optimization executions.
          </p>
        </div>

        <button
          onClick={() => void fetchRuns()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Runs"
          value={total}
          icon={<Database size={20} />}
          color="blue"
        />
        <StatCard
          title="Completed"
          value={statistics.completed}
          icon={<CheckCircle2 size={20} />}
          color="green"
        />
        <StatCard
          title="Failed"
          value={statistics.failed}
          icon={<XCircle size={20} />}
          color="red"
        />
        <StatCard
          title="In Progress"
          value={statistics.active}
          icon={<Activity size={20} />}
          color="amber"
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-slate-900">Optimization Register</h3>
            <p className="mt-1 text-xs text-slate-500">
              Showing the latest {runs.length} of {total} database runs
            </p>
          </div>

          <button
            onClick={() => {
              setSearch('')
              setStatusFilter('ALL')
              setTypeFilter('ALL')
              setSortOrder('NEWEST')
              setPage(0)
            }}
            className="text-sm font-medium text-blue-600 hover:text-blue-700"
          >
            Reset filters
          </button>
        </div>

        <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-3 text-slate-400" />
            <input
              value={search}
              onChange={(e) => changeFilter(setSearch, e.target.value)}
              placeholder="Search ID or run name..."
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-400"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => changeFilter(setStatusFilter, e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-400"
          >
            <option value="ALL">All statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="FAILED">Failed</option>
            <option value="RUNNING">Running</option>
            <option value="PENDING">Pending</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => changeFilter(setTypeFilter, e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-400"
          >
            <option value="ALL">All optimization types</option>
            <option value="deterministic">Deterministic</option>
            <option value="stochastic">Stochastic</option>
            <option value="recovery">Recovery</option>
          </select>

          <select
            value={sortOrder}
            onChange={(e) => changeFilter(setSortOrder, e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-400"
          >
            <option value="NEWEST">Newest first</option>
            <option value="OLDEST">Oldest first</option>
          </select>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">
            <RefreshCw size={22} className="mx-auto mb-3 animate-spin" />
            Loading optimization history...
          </div>
        ) : visibleRuns.length === 0 ? (
          <div className="py-16 text-center">
            <Database size={28} className="mx-auto mb-3 text-slate-300" />
            <p className="font-medium text-slate-700">No matching runs found</p>
            <p className="mt-1 text-sm text-slate-500">
              Try changing your search or filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead>
                <tr className="border-y border-slate-100 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Run</th>
                  <th className="px-4 py-3">Optimization Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created At</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>

              <tbody>
                {visibleRuns.map((run) => (
                  <tr
                    key={run.id}
                    className="border-b border-slate-100 transition hover:bg-slate-50"
                  >
                    <td className="px-4 py-4">
                      <p className="font-semibold text-slate-800">#{run.id}</p>
                      <p className="mt-1 text-xs text-slate-500">{run.run_name}</p>
                    </td>

                    <td className="px-4 py-4 capitalize text-slate-600">
                      {run.optimization_type}
                    </td>

                    <td className="px-4 py-4">
                      <StatusBadge status={run.status} />
                    </td>

                    <td className="px-4 py-4 text-xs text-slate-500">
                      {formatDate(run.created_at)}
                    </td>

                    <td className="px-4 py-4 text-xs text-slate-600">
                      {formatDuration(run)}
                    </td>

                    <td className="px-4 py-4 text-right">
                      <button
                        onClick={() => void inspectRun(run.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50"
                      >
                        <Eye size={14} />
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filteredRuns.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <p className="text-xs text-slate-500">
              Showing {page * PAGE_SIZE + 1} to{' '}
              {Math.min((page + 1) * PAGE_SIZE, filteredRuns.length)} of{' '}
              {filteredRuns.length} filtered runs
            </p>

            <div className="flex items-center gap-3">
              <button
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft size={16} /> Previous
              </button>

              <span className="text-xs text-slate-500">
                Page {page + 1} of {totalPages}
              </span>

              <button
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                Next <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {(detailLoading || detailError || selectedRun) && (
        <div className="rounded-xl border border-blue-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                Optimization details
              </p>
              <h3 className="mt-1 text-lg font-bold text-slate-900">
                {selectedRun ? `Run #${selectedRun.id}` : 'Loading run details'}
              </h3>
            </div>

            <button
              onClick={() => {
                setSelectedRun(null)
                setDetailError('')
              }}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close details"
            >
              <X size={19} />
            </button>
          </div>

          {detailLoading && (
            <p className="text-sm text-slate-500">Loading run details...</p>
          )}

          {detailError && (
            <p className="text-sm text-red-600">{detailError}</p>
          )}

          {selectedRun && (
            <>
              <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <DetailCard label="Run Name" value={selectedRun.run_name} />
                <DetailCard label="Optimization Type" value={selectedRun.optimization_type} />
                <DetailCard label="Status" value={selectedRun.status} />
                <DetailCard label="Duration" value={formatDuration(selectedRun)} />
              </div>

              <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                <DetailCard
                  label="Created At"
                  value={formatDate(selectedRun.created_at)}
                  icon={<CalendarDays size={16} />}
                />
                <DetailCard
                  label="Completed At"
                  value={formatDate(selectedRun.completed_at)}
                  icon={<Clock3 size={16} />}
                />
              </div>

              {selectedRun.result && (
                <>
                  <h4 className="mb-3 font-semibold text-slate-800">
                    Optimization Results
                  </h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <DetailCard
                      label="Objective Value"
                      value={formatCurrency(selectedRun.result.objective_value)}
                    />
                    <DetailCard
                      label="Average Service Level"
                      value={selectedRun.result.average_service_level == null
                        ? '—'
                        : `${selectedRun.result.average_service_level.toFixed(2)}%`}
                    />
                    <DetailCard
                      label="Average Shortage"
                      value={selectedRun.result.average_shortage?.toFixed(2) ?? '—'}
                    />
                    <DetailCard
                      label="VaR 95%"
                      value={formatCurrency(selectedRun.result.var_95)}
                    />
                    <DetailCard
                      label="CVaR 95%"
                      value={formatCurrency(selectedRun.result.cvar_95)}
                    />
                  </div>
                </>
              )}

              {selectedRun.error_message && (
                <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4">
                  <p className="mb-2 text-sm font-semibold text-red-800">
                    Execution error
                  </p>
                  <pre className="whitespace-pre-wrap break-words text-xs text-red-700">
                    {selectedRun.error_message}
                  </pre>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}

function StatCard({
  title,
  value,
  icon,
  color,
}: {
  title: string
  value: number
  icon: React.ReactNode
  color: string
}) {
  const styles: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-emerald-50 text-emerald-600',
    red: 'bg-red-50 text-red-600',
    amber: 'bg-amber-50 text-amber-600',
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{title}</p>
        <span className={`rounded-lg p-2 ${styles[color]}`}>{icon}</span>
      </div>
      <p className="mt-3 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  )
}

function DetailCard({
  label,
  value,
  icon,
}: {
  label: string
  value: string
  icon?: React.ReactNode
}) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50 p-4">
      <div className="mb-2 flex items-center gap-2 text-xs text-slate-500">
        {icon}
        {label}
      </div>
      <p className="break-words text-sm font-semibold capitalize text-slate-900">
        {value}
      </p>
    </div>
  )
}
