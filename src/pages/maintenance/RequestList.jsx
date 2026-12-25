import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { Card, Button, Input, Select, Textarea, Modal, Spinner, EmptyState, Badge, Table } from '../../components/ui'
import { formatDate } from '../../lib/format'
import { Plus, Wrench, Search, Eye } from 'lucide-react'
import toast from 'react-hot-toast'

// Safe fallbacks so a missing/renamed constant can never crash the page
const CATEGORIES = ['plumbing', 'electrical', 'hvac', 'appliances', 'general', 'other']
const PRIORITIES = ['low', 'medium', 'high', 'urgent']
const STATUSES = ['pending', 'in_progress', 'resolved', 'cancelled']

const STATUS_COLORS = {
  pending: 'warning', in_progress: 'info', resolved: 'success', cancelled: 'default',
}
const PRIORITY_COLORS = {
  low: 'default', medium: 'info', high: 'warning', urgent: 'error',
}

const RequestList = () => {
  const [loading, setLoading] = useState(true)
  const [requests, setRequests] = useState([])
  const [units, setUnits] = useState([])
  const [myLease, setMyLease] = useState(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const { profile } = useAuth()
  const navigate = useNavigate()
  const isTenant = profile?.role === 'tenant'

  const { register, handleSubmit, reset, formState: { errors } } = useForm()

  useEffect(() => {
    fetchRequests()
    if (isTenant) fetchMyLease()
    else fetchUnits()
  }, [profile?.id])

  const fetchRequests = async () => {
    try {
      setLoading(true)
      let query = supabase
        .from('maintenance_requests')
        .select('*, unit:units(unit_number, property:properties(id, name)), tenant:profiles!tenant_id(full_name)')
        .order('created_at', { ascending: false })
      if (isTenant) query = query.eq('tenant_id', profile.id)
      const { data, error } = await query
      if (error) throw error
      setRequests(Array.isArray(data) ? data : [])
    } catch (e) {
      console.error('fetchRequests', e)
      toast.error('Failed to load maintenance requests')
      setRequests([])
    } finally {
      setLoading(false)
    }
  }

  const fetchUnits = async () => {
    const { data } = await supabase
      .from('units')
      .select('id, unit_number, property:properties(name)')
      .order('unit_number')
    setUnits(Array.isArray(data) ? data : [])
  }

  const fetchMyLease = async () => {
    const { data } = await supabase
      .from('leases')
      .select('*, unit:units(id, unit_number, property:properties(name))')
      .eq('tenant_id', profile.id)
      .eq('status', 'active')
      .maybeSingle()
    setMyLease(data || null)
  }

  const openCreate = () => {
    reset({ priority: 'medium', category: 'general', unit_id: myLease?.unit?.id || '' })
    setModalOpen(true)
  }

  const onSubmit = async (data) => {
    setSubmitting(true)
    try {
      const payload = {
        title: data.title,
        description: data.description,
        category: data.category || 'general',
        priority: data.priority || 'medium',
        status: 'pending',
        tenant_id: profile.id,
        unit_id: isTenant ? myLease.unit.id : data.unit_id,
      }
      const { error } = await supabase.from('maintenance_requests').insert([payload])
      if (error) throw error
      toast.success('Maintenance request submitted')
      setModalOpen(false)
      reset()
      fetchRequests()
    } catch (e) {
      console.error('submit', e)
      toast.error(e.message || 'Failed to submit request')
    } finally {
      setSubmitting(false)
    }
  }

  const updateStatus = async (id, status) => {
    try {
      const { error } = await supabase.from('maintenance_requests').update({ status }).eq('id', id)
      if (error) throw error
      toast.success('Status updated')
      fetchRequests()
    } catch (e) {
      toast.error('Failed to update status')
    }
  }

  const filtered = requests.filter(r => {
    const t = (r.title || '').toLowerCase()
    const matchesSearch = !search || t.includes(search.toLowerCase())
    const matchesStatus = !statusFilter || r.status === statusFilter
    return matchesSearch && matchesStatus
  })

  const columns = [
    { header: 'Title', cell: (r) => <span className="font-medium text-gray-900">{r.title || 'Untitled'}</span> },
    {
      header: 'Unit',
      cell: (r) => r.unit?.property?.name
        ? `${r.unit.property.name} — ${r.unit.unit_number || ''}`
        : '—',
    },
    ...(isTenant ? [] : [{ header: 'Tenant', cell: (r) => r.tenant?.full_name || '—' }]),
    { header: 'Category', cell: (r) => r.category || '—' },
    { header: 'Priority', cell: (r) => <Badge variant={PRIORITY_COLORS[r.priority] || 'default'}>{r.priority || 'medium'}</Badge> },
    { header: 'Status', cell: (r) => <Badge variant={STATUS_COLORS[r.status] || 'default'}>{(r.status || 'pending').replace('_', ' ')}</Badge> },
    { header: 'Created', cell: (r) => r.created_at ? formatDate(r.created_at) : '—' },
    {
      header: 'Actions',
      cell: (r) => (
        <div className="flex items-center space-x-2">
          {!isTenant && (
            <select
              value={r.status}
              onChange={(e) => updateStatus(r.id, e.target.value)}
              className="text-sm border border-gray-300 rounded px-2 py-1 focus:ring-2 focus:ring-primary-500 outline-none"
            >
              {STATUSES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
            </select>
          )}
          <button onClick={() => navigate(`/maintenance/${r.id}`)} className="text-primary-500 hover:text-primary-700" title="View">
            <Eye className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ]

  if (loading) return <div className="flex items-center justify-center h-96"><Spinner size="lg" /></div>

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Maintenance</h1>
          <p className="text-gray-600 mt-1">{isTenant ? 'Submit and track your requests' : 'Track and resolve maintenance requests'}</p>
        </div>
        <Button onClick={openCreate} disabled={isTenant && !myLease}>
          <Plus className="h-5 w-5 mr-2" /> New Request
        </Button>
      </div>

      {isTenant && !myLease && (
        <Card>
          <div className="flex items-start space-x-3">
            <Wrench className="h-5 w-5 text-warning-500 mt-0.5" />
            <div>
              <p className="font-medium text-gray-900">No active lease</p>
              <p className="text-sm text-gray-600">You need an active lease before you can submit a maintenance request. Contact your property manager.</p>
            </div>
          </div>
        </Card>
      )}

      <Card>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search requests..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none" />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            {STATUSES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </Select>
        </div>
      </Card>

      <Card>
        <Table columns={columns} data={filtered} emptyMessage="No maintenance requests found" />
      </Card>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="New Maintenance Request" size="md">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Title" placeholder="Leaking faucet" error={errors.title?.message}
            {...register('title', { required: 'Title is required' })} />
          <Textarea label="Description" rows={3} placeholder="Describe the issue..." error={errors.description?.message}
            {...register('description', { required: 'Description is required' })} />
          <div className="grid grid-cols-2 gap-4">
            <Select label="Category" {...register('category')}>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Select label="Priority" {...register('priority')}>
              {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
            </Select>
          </div>
          {!isTenant && (
            <Select label="Unit" error={errors.unit_id?.message} {...register('unit_id', { required: 'Select a unit' })}>
              <option value="">Select unit</option>
              {units.map(u => <option key={u.id} value={u.id}>{u.property?.name} — {u.unit_number}</option>)}
            </Select>
          )}
          <div className="flex justify-end space-x-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Submit Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default RequestList