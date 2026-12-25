import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { supabase } from '../../lib/supabase'
import { Card, Badge, Spinner, Button, Table, Modal, Select, Input, Textarea } from '../../components/ui'
import { formatCurrency, formatDate } from '../../lib/format'
import { ArrowLeft, Mail, Phone, Calendar, DollarSign, Plus } from 'lucide-react'
import toast from 'react-hot-toast'
import LeaseTimeline from '../../components/LeaseTimeline'

const TenantDetails = () => {
  const [loading, setLoading] = useState(true)
  const [tenant, setTenant] = useState(null)
  const [leases, setLeases] = useState([])
  const [payments, setPayments] = useState([])
  const [availableUnits, setAvailableUnits] = useState([])
  const [leaseModalOpen, setLeaseModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const { id } = useParams()
  const navigate = useNavigate()

  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm()
  const selectedUnitId = watch('unit_id')

  useEffect(() => {
    fetchTenantDetails()
    fetchAvailableUnits()
  }, [id])

  const fetchTenantDetails = async () => {
    try {
      setLoading(true)
      const { data: tenantData, error: tenantError } = await supabase
        .from('profiles').select('*').eq('id', id).single()
      if (tenantError) throw tenantError

      const { data: leasesData, error: leasesError } = await supabase
        .from('leases')
        .select(`*, unit:units(*, property:properties(name))`)
        .eq('tenant_id', id).order('start_date', { ascending: false })
      if (leasesError) throw leasesError

      const { data: paymentsData, error: paymentsError } = await supabase
        .from('payments')
        .select(`*, lease:leases(unit:units(unit_number, property:properties(name)))`)
        .in('lease_id', leasesData?.map(l => l.id) || [])
        .order('payment_date', { ascending: false })
      if (paymentsError) throw paymentsError

      setTenant(tenantData)
      setLeases(leasesData || [])
      setPayments(paymentsData || [])
    } catch (error) {
      console.error(error)
      toast.error('Failed to load tenant details')
      navigate('/tenants')
    } finally {
      setLoading(false)
    }
  }

  const fetchAvailableUnits = async () => {
    const { data } = await supabase
      .from('units')
      .select('*, property:properties(name)')
      .eq('status', 'available')
      .order('unit_number')
    setAvailableUnits(data || [])
  }

  const onSubmitLease = async (data) => {
    setSubmitting(true)
    try {
      const { error } = await supabase.from('leases').insert([{
        unit_id: data.unit_id,
        tenant_id: id,
        start_date: data.start_date,
        end_date: data.end_date,
        monthly_rent: parseFloat(data.monthly_rent),
        security_deposit: parseFloat(data.security_deposit || 0),
        status: 'active',
        terms: data.terms || null,
      }])
      if (error) throw error

      await supabase.from('units').update({ status: 'occupied' }).eq('id', data.unit_id)
      toast.success('Lease created')
      setLeaseModalOpen(false)
      reset()
      fetchTenantDetails()
      fetchAvailableUnits()
    } catch (error) {
      console.error(error)
      toast.error(error.message || 'Failed to create lease')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="flex items-center justify-center h-96"><Spinner size="lg" /></div>
  if (!tenant) return null

  const activeLease = leases.find(l => l.status === 'active')
  const totalPaid = payments.reduce((sum, p) => sum + parseFloat(p.amount), 0)

  const paymentColumns = [
    { header: 'Date', cell: (row) => formatDate(row.payment_date) },
    { header: 'Property', cell: (row) => row.lease?.unit?.property?.name },
    { header: 'Unit', cell: (row) => row.lease?.unit?.unit_number },
    { header: 'Amount', cell: (row) => formatCurrency(row.amount) },
    { header: 'Method', cell: (row) => row.payment_method.replace('_', ' ') },
    {
      header: 'Status',
      cell: (row) => <Badge variant={row.status === 'completed' ? 'success' : 'warning'}>{row.status}</Badge>
    }
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button onClick={() => navigate('/tenants')} className="text-gray-500 hover:text-gray-700">
            <ArrowLeft className="h-6 w-6" />
          </button>
          <div className="flex items-center space-x-4">
            <div className="h-16 w-16 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 text-2xl font-bold">
              {tenant.full_name?.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{tenant.full_name}</h1>
              <p className="text-gray-600">Tenant</p>
            </div>
          </div>
        </div>
        {!activeLease && (
          <Button onClick={() => setLeaseModalOpen(true)}>
            <Plus className="h-5 w-5 mr-2" /> Create Lease
          </Button>
        )}
      </div>

      <Card>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Contact Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="flex items-center space-x-3">
            <Mail className="h-5 w-5 text-gray-400" />
            <div><p className="text-sm text-gray-500">Email</p><p className="font-medium text-gray-900">{tenant.email}</p></div>
          </div>
          <div className="flex items-center space-x-3">
            <Phone className="h-5 w-5 text-gray-400" />
            <div><p className="text-sm text-gray-500">Phone</p><p className="font-medium text-gray-900">{tenant.phone || 'Not provided'}</p></div>
          </div>
          <div className="flex items-center space-x-3">
            <Calendar className="h-5 w-5 text-gray-400" />
            <div><p className="text-sm text-gray-500">Member Since</p><p className="font-medium text-gray-900">{formatDate(tenant.created_at)}</p></div>
          </div>
          <div className="flex items-center space-x-3">
            <DollarSign className="h-5 w-5 text-gray-400" />
            <div><p className="text-sm text-gray-500">Total Paid</p><p className="font-medium text-gray-900">{formatCurrency(totalPaid)}</p></div>
          </div>
        </div>
      </Card>

      {activeLease && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Current Lease</h3>
            <div className="space-y-3">
              <div className="flex justify-between"><span className="text-gray-500">Property</span><span className="font-medium">{activeLease.unit?.property?.name}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Unit</span><span className="font-medium">{activeLease.unit?.unit_number}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Monthly Rent</span><span className="font-medium">{formatCurrency(activeLease.monthly_rent)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Security Deposit</span><span className="font-medium">{formatCurrency(activeLease.security_deposit)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Status</span><Badge variant="success">{activeLease.status}</Badge></div>
            </div>
          </Card>
          <LeaseTimeline lease={activeLease} />
        </div>
      )}

      <Card>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Payment History</h3>
        <Table columns={paymentColumns} data={payments} emptyMessage="No payment history" />
      </Card>

      {/* CREATE LEASE MODAL */}
      <Modal isOpen={leaseModalOpen} onClose={() => setLeaseModalOpen(false)} title="Create Lease" size="lg">
        <form onSubmit={handleSubmit(onSubmitLease)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Select label="Unit" error={errors.unit_id?.message} {...register('unit_id', { required: 'Select a unit' })}>
              <option value="">Select available unit</option>
              {availableUnits.map(u => (
                <option key={u.id} value={u.id}>
                  {u.property?.name} — Unit {u.unit_number} ({formatCurrency(u.monthly_rent)}/mo)
                </option>
              ))}
            </Select>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tenant</label>
              <input type="text" value={tenant.full_name} disabled className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-100" />
            </div>
            <Input label="Start Date" type="date" error={errors.start_date?.message}
              {...register('start_date', { required: 'Required' })} />
            <Input label="End Date" type="date" error={errors.end_date?.message}
              {...register('end_date', { required: 'Required' })} />
            <Input label="Monthly Rent ($)" type="number" step="0.01" min="0"
              placeholder={selectedUnitId ? availableUnits.find(u => u.id === selectedUnitId)?.monthly_rent : ''}
              error={errors.monthly_rent?.message}
              {...register('monthly_rent', { required: 'Required', valueAsNumber: true })} />
            <Input label="Security Deposit ($)" type="number" step="0.01" min="0" placeholder="0"
              {...register('security_deposit', { valueAsNumber: true })} />
          </div>
          <Textarea label="Terms / Notes" rows={3} {...register('terms')} />
          <div className="flex justify-end space-x-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setLeaseModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Create Lease</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default TenantDetails