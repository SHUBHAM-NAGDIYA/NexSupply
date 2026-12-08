import type React from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  LoaderCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  Truck,
} from 'lucide-react'

type Supplier = {
  supplier_id: string
  capacity: number
  unit_cost: number
  failure_probability: number
}

type NetworkData = {
  suppliers: Supplier[]
  warehouses: unknown[]
  regions: unknown[]
  inbound_costs: unknown[]
  outbound_costs: unknown[]
}

type RiskLevel = 'Low' | 'Moderate' | 'High'
type RiskFilter = 'All' | RiskLevel

function getRiskLevel(probability: number): RiskLevel {
  if (probability < 0.07) return 'Low'
  if (probability < 0.10) return 'Moderate'
  return 'High'
}

function riskStyles(level: RiskLevel) {
  switch (level) {
    case 'Low':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200'
    case 'Moderate':
      return 'bg-amber-50 text-amber-700 border-amber-200'
    case 'High':
      return 'bg-rose-50 text-rose-700 border-rose-200'
  }
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 2,
  }).format(value)
}

function formatProbability(value: number) {
  return `${(value * 100).toFixed(1)}%`
}

export default function DisruptionMonitor() {
  const [network, setNetwork] = useState<NetworkData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<RiskFilter>('All')
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const loadNetwork = useCallback(async () => {
    try {
      setLoading(true)
      setError('')

      const response = await axios.get<NetworkData>('/api/v1/network')

      setNetwork(response.data)
      setLastUpdated(new Date())
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.detail ?? err.message
          : 'Unable to load supplier risk data.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadNetwork()
  }, [loadNetwork])

  const suppliers = useMemo(() => {
    if (!network) return []

    return network.suppliers
      .filter((supplier) => {
        const matchesSearch = supplier.supplier_id
          .toLowerCase()
          .includes(search.toLowerCase())

        const matchesRisk =
          filter === 'All' ||
          getRiskLevel(supplier.failure_probability) === filter

        return matchesSearch && matchesRisk
      })
      .sort(
        (a, b) => b.failure_probability - a.failure_probability,
      )
  }, [network, search, filter])

  const summary = useMemo(() => {
    const all = network?.suppliers ?? []

    return {
      total: all.length,
      high: all.filter(
        (s) => getRiskLevel(s.failure_probability) === 'High',
      ).length,
      moderate: all.filter(
        (s) => getRiskLevel(s.failure_probability) === 'Moderate',
      ).length,
      low: all.filter(
        (s) => getRiskLevel(s.failure_probability) === 'Low',
      ).length,
      totalCapacity: all.reduce((sum, s) => sum + s.capacity, 0),
      weightedExposure: all.reduce(
        (sum, s) => sum + s.capacity * s.failure_probability,
        0,
      ),
    }
  }, [network])

  if (loading && !network) {
    return (
      <div className="flex min-h-[400px] items-center justify-center rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <LoaderCircle className="animate-spin" size={20} />
          Loading supplier disruption data...
        </div>
      </div>
    )
  }

  if (error && !network) {
    return (
      <div className="rounded-xl border border-rose-200 bg-white p-8">
        <AlertCircle className="mb-3 text-rose-500" size={28} />
        <h3 className="font-bold text-slate-800">
          Unable to load disruption data
        </h3>
        <p className="mt-2 text-sm text-slate-500">{error}</p>
        <button
          onClick={() => void loadNetwork()}
          className="mt-4 flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
        >
          <RefreshCw size={14} />
          Retry
        </button>
      </div>
    )
  }

  const maxProbability = Math.max(
    ...(network?.suppliers.map((s) => s.failure_probability) ?? [1]),
    0.01,
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="text-blue-600" size={22} />
            <h2 className="text-xl font-bold text-slate-800">
              Disruption Monitor
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Supplier failure-risk assessment and capacity exposure
          </p>
        </div>

        <button
          onClick={() => void loadNetwork()}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={14}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh data
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Refresh failed. Showing the previously loaded data: {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Total suppliers"
          value={String(summary.total)}
          subtitle="Suppliers in network"
          icon={<Truck size={19} />}
        />
        <MetricCard
          title="High-risk suppliers"
          value={String(summary.high)}
          subtitle="Failure probability ≥ 10%"
          icon={<AlertTriangle size={19} />}
        />
        <MetricCard
          title="Total supply capacity"
          value={formatNumber(summary.totalCapacity)}
          subtitle="Units across suppliers"
          icon={<Activity size={19} />}
        />
        <MetricCard
          title="Weighted capacity exposure"
          value={formatNumber(summary.weightedExposure)}
          subtitle="Capacity × failure probability"
          icon={<ShieldAlert size={19} />}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-5">
            <h3 className="font-bold text-slate-800">
              Supplier risk distribution
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Classification based on configured probability thresholds
            </p>
          </div>

          <div className="space-y-4">
            {(
              [
                ['High', summary.high, 'bg-rose-500'],
                ['Moderate', summary.moderate, 'bg-amber-500'],
                ['Low', summary.low, 'bg-emerald-500'],
              ] as const
            ).map(([label, count, color]) => (
              <div key={label}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="font-medium text-slate-700">
                    {label} risk
                  </span>
                  <span className="text-slate-500">
                    {count} suppliers
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${color}`}
                    style={{
                      width: `${
                        summary.total
                          ? (count / summary.total) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600">
            <strong>Risk thresholds:</strong> Low below 7%, Moderate
            from 7% to below 10%, High at or above 10%.
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-5">
            <h3 className="font-bold text-slate-800">
              Supplier failure probability
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Ranked from highest to lowest probability
            </p>
          </div>

          <div className="space-y-5">
            {(network?.suppliers ?? [])
              .slice()
              .sort(
                (a, b) =>
                  b.failure_probability - a.failure_probability,
              )
              .map((supplier) => {
                const level = getRiskLevel(
                  supplier.failure_probability,
                )

                return (
                  <div key={supplier.supplier_id}>
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-slate-700">
                        {supplier.supplier_id}
                      </span>
                      <span className="text-sm font-bold text-slate-800">
                        {formatProbability(
                          supplier.failure_probability,
                        )}
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${
                          level === 'High'
                            ? 'bg-rose-500'
                            : level === 'Moderate'
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                        }`}
                        style={{
                          width: `${
                            (supplier.failure_probability /
                              maxProbability) *
                            100
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                )
              })}
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
          <div>
            <h3 className="font-bold text-slate-800">
              Supplier risk register
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Detailed supplier-level risk indicators
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            {suppliers.length} results
          </span>
        </div>

        <div className="flex flex-wrap gap-3 p-5">
          <div className="relative min-w-[200px] flex-1">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search supplier..."
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-400"
            />
          </div>

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as RiskFilter)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none"
          >
            <option value="All">All risk levels</option>
            <option value="High">High risk</option>
            <option value="Moderate">Moderate risk</option>
            <option value="Low">Low risk</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[750px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Supplier</th>
                <th className="px-5 py-3">Capacity</th>
                <th className="px-5 py-3">Unit cost</th>
                <th className="px-5 py-3">Failure probability</th>
                <th className="px-5 py-3">Weighted exposure</th>
                <th className="px-5 py-3">Risk level</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {suppliers.map((supplier) => {
                const level = getRiskLevel(
                  supplier.failure_probability,
                )

                return (
                  <tr
                    key={supplier.supplier_id}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-5 py-4 font-semibold text-slate-800">
                      {supplier.supplier_id}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatNumber(supplier.capacity)}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatNumber(supplier.unit_cost)}
                    </td>
                    <td className="px-5 py-4 font-medium text-slate-700">
                      {formatProbability(
                        supplier.failure_probability,
                      )}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatNumber(
                        supplier.capacity *
                          supplier.failure_probability,
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${riskStyles(level)}`}
                      >
                        {level}
                      </span>
                    </td>
                  </tr>
                )
              })}

              {suppliers.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-sm text-slate-500"
                  >
                    No suppliers match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <CheckCircle2 size={14} className="text-emerald-500" />
          Data source: NexSupply network API
        </div>
        <span>
          {lastUpdated
            ? `Last refreshed: ${lastUpdated.toLocaleTimeString()}`
            : 'Not refreshed yet'}
        </span>
      </div>
    </div>
  )
}

function MetricCard({
  title,
  value,
  subtitle,
  icon,
}: {
  title: string
  value: string
  subtitle: string
  icon: React.ReactNode
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-slate-500">{title}</p>
        <span className="rounded-lg bg-blue-50 p-2 text-blue-600">
          {icon}
        </span>
      </div>
      <p className="mt-3 text-2xl font-bold text-slate-800">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
    </div>
  )
}
