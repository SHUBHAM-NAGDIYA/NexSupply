
import { useEffect, useState } from 'react'
import axios from 'axios'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  type Node,
  type Edge,
  type NodeProps,
} from '@xyflow/react'
import {
  AlertCircle,
  LoaderCircle,
  RefreshCw,
  Truck,
  Warehouse,
  MapPin,
  X,
} from 'lucide-react'

type Supplier = {
  supplier_id: string
  capacity: number
  unit_cost: number
  failure_probability: number
}

type Warehouse = {
  warehouse_id: string
  capacity: number
  fixed_cost: number
}

type Region = {
  region_id: string
  expected_demand: number
  shortage_penalty: number
}

type InboundCost = {
  supplier_id: string
  warehouse_id: string
  transport_cost: number
}

type OutboundCost = {
  warehouse_id: string
  region_id: string
  transport_cost: number
}

type NetworkData = {
  suppliers: Supplier[]
  warehouses: Warehouse[]
  regions: Region[]
  inbound_costs: InboundCost[]
  outbound_costs: OutboundCost[]
}

type FacilityNodeData = {
  label: string
  subtitle: string
  color: string
  details: Record<string, string | number>
}

type FacilityNode = Node<FacilityNodeData>

function FacilityNodeView({ data }: NodeProps<FacilityNode>) {
  const Icon =
    data.color === 'blue'
      ? Truck
      : data.color === 'emerald'
        ? Warehouse
        : MapPin

  const colors = {
    blue: 'border-blue-200 bg-blue-50 text-blue-700',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    violet: 'border-violet-200 bg-violet-50 text-violet-700',
  }

  const colorClass =
    colors[data.color as keyof typeof colors] ?? colors.blue

  return (
    <div className={`min-w-[155px] rounded-xl border-2 ${colorClass} px-4 py-3 shadow-sm`}>
      <Handle type="target" position={Position.Left} />
      <div className="flex items-center gap-2">
        <Icon size={17} />
        <span className="text-sm font-bold">{data.label}</span>
      </div>
      <div className="mt-1 text-[10px] opacity-75">{data.subtitle}</div>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}

const nodeTypes = {
  facility: FacilityNodeView,
}

export default function NetworkMap() {
  const [network, setNetwork] = useState<NetworkData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<FacilityNodeData | null>(null)

  useEffect(() => {
    let mounted = true

    async function loadNetwork() {
      try {
        setLoading(true)
        setError('')

        const response = await axios.get<NetworkData>('/api/v1/network')

        if (mounted) {
          setNetwork(response.data)
        }
      } catch (err) {
        if (mounted) {
          setError(
            axios.isAxiosError(err)
              ? err.response?.data?.detail ?? err.message
              : 'Unable to load network data.',
          )
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }

    loadNetwork()

    return () => {
      mounted = false
    }
  }, [])

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <LoaderCircle className="animate-spin" size={20} />
          Loading supply-chain network...
        </div>
      </div>
    )
  }

  if (error || !network) {
    return (
      <div className="rounded-xl border border-rose-200 bg-white p-8">
        <AlertCircle className="mb-3 text-rose-500" size={28} />
        <h3 className="font-bold text-slate-800">Unable to load network</h3>
        <p className="mt-2 text-sm text-slate-500">{error || 'No network data returned.'}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-4 flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
        >
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    )
  }

  const nodes: FacilityNode[] = [
    ...network.suppliers.map((supplier, index) => ({
      id: supplier.supplier_id,
      type: 'facility',
      position: { x: 50, y: 70 + index * 145 },
      data: {
        label: supplier.supplier_id,
        subtitle: 'Supplier',
        color: 'blue',
        details: {
          Capacity: supplier.capacity,
          'Unit cost': supplier.unit_cost,
          'Failure probability': `${(supplier.failure_probability * 100).toFixed(1)}%`,
        },
      },
    })),
    ...network.warehouses.map((warehouse, index) => ({
      id: warehouse.warehouse_id,
      type: 'facility',
      position: { x: 390, y: 100 + index * 210 },
      data: {
        label: warehouse.warehouse_id,
        subtitle: 'Warehouse',
        color: 'emerald',
        details: {
          Capacity: warehouse.capacity,
          'Fixed cost': warehouse.fixed_cost,
        },
      },
    })),
    ...network.regions.map((region, index) => ({
      id: region.region_id,
      type: 'facility',
      position: { x: 730, y: 35 + index * 125 },
      data: {
        label: region.region_id,
        subtitle: 'Demand region',
        color: 'violet',
        details: {
          'Expected demand': region.expected_demand,
          'Shortage penalty': region.shortage_penalty,
        },
      },
    })),
  ] as FacilityNode[]

  const edges: Edge[] = [
    ...network.inbound_costs.map((route, index) => ({
      id: `in-${index}`,
      source: route.supplier_id,
      target: route.warehouse_id,
      label: `Cost: ${route.transport_cost}`,
      type: 'smoothstep',
      animated: false,
      style: { stroke: '#3B82F6', strokeWidth: 1.8 },
      labelStyle: { fill: '#64748B', fontSize: 10 },
    })),
    ...network.outbound_costs.map((route, index) => ({
      id: `out-${index}`,
      source: route.warehouse_id,
      target: route.region_id,
      label: `Cost: ${route.transport_cost}`,
      type: 'smoothstep',
      animated: false,
      style: { stroke: '#10B981', strokeWidth: 1.8 },
      labelStyle: { fill: '#64748B', fontSize: 10 },
    })),
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Supply Chain Network</h2>
          <p className="mt-1 text-xs text-slate-500">
            Live topology loaded from the NexSupply API
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          API connected
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Suppliers', value: network.suppliers.length },
          { label: 'Warehouses', value: network.warehouses.length },
          { label: 'Regions', value: network.regions.length },
          { label: 'Connections', value: edges.length },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">{item.label}</div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{item.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_270px]">
        <div className="h-[620px] overflow-hidden rounded-xl border border-slate-200 bg-white">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            fitView
            fitViewOptions={{ padding: 0.2 }}
            onNodeClick={(_, node) => setSelected(node.data as FacilityNodeData)}
            onPaneClick={() => setSelected(null)}
            minZoom={0.3}
            maxZoom={2}
          >
            <Background color="#CBD5E1" gap={22} />
            <Controls />
            <MiniMap />
          </ReactFlow>
        </div>

        <aside className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">Facility details</h3>
            {selected && (
              <button onClick={() => setSelected(null)} aria-label="Close details">
                <X size={16} className="text-slate-400" />
              </button>
            )}
          </div>

          {selected ? (
            <>
              <div className="mt-5 text-lg font-bold text-slate-900">{selected.label}</div>
              <div className="mt-1 text-xs text-slate-500">{selected.subtitle}</div>
              <div className="mt-5 space-y-4">
                {Object.entries(selected.details).map(([key, value]) => (
                  <div key={key} className="border-b border-slate-100 pb-3">
                    <div className="text-[10px] uppercase tracking-wide text-slate-400">{key}</div>
                    <div className="mt-1 text-sm font-semibold text-slate-800">{value}</div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-5 text-xs leading-6 text-slate-500">
              Select a supplier, warehouse, or demand region on the map to inspect its
              operational details.
            </p>
          )}

          <div className="mt-8 border-t border-slate-100 pt-4">
            <h4 className="mb-3 text-xs font-bold text-slate-700">Connection legend</h4>
            <div className="space-y-3 text-xs text-slate-500">
              <div className="flex items-center gap-2">
                <span className="h-1 w-6 rounded bg-blue-500" />
                Supplier → Warehouse
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1 w-6 rounded bg-emerald-500" />
                Warehouse → Region
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
