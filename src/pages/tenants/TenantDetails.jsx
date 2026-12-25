import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { Card, Badge, Spinner, Button, Table } from '../../components/ui'
import { formatCurrency, formatDate } from '../../lib/format'
import { ArrowLeft, User, Mail, Phone, Calendar, DollarSign } from 'lucide-react'
import toast from 'react-hot-toast'
import LeaseTimeline from '../../components/LeaseTimeline'

const TenantDetails = () => {
  const [loading, setLoading] = useState(true)
  const [tenant, setTenant] = useState(null)
  const [leases, setLeases] = useState([])
  const [payments, setPayments] = useState([])
  const { id } = useParams()
  const navigate = useNavigate()

  useEffect(() => {
    fetchTenantDetails()
  }, [id])

  const fetchTenantDetails = async () => {
    try {
      setLoading(true)

      const { data: tenantData, error: tenantError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', id)
        .single()

      if (tenantError) throw tenantError

      const { data: leasesData, error: leasesError } = await supabase
        .from('leases')
        .select(`
          *,
          unit:units(
            *,
            property:properties(name)
          )
        `)
        .eq('tenant_id', id)
        .order('start_date', { ascending: false })

      if (leasesError) throw leasesError

      const { data: paymentsData, error: paymentsError } = await supabase
        .from('payments')
        .select(`
          *,
          lease:leases(
            unit:units(
              unit_number,
              property:properties(name)
            )
          )
        `)
        .in('lease_id', leasesData?.map(l => l.id) || [])
        .order('payment_date', { ascending: false })

      if (paymentsError) throw paymentsError

      setTenant(tenantData)
      setLeases(leasesData || [])
      setPayments(paymentsData || [])
    } catch (error) {
      console.error('Error fetching tenant details:', error)
      toast.error('Failed to load tenant details')
      navigate('/tenants')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Spinner size="lg" />
      </div>
    )
  }

  if (!tenant) {
    return null
  }

  const activeLease = leases.find(l => l.status === 'active')
  const totalPaid = payments.reduce((sum, p) => sum + parseFloat(p.amount), 0)

  const paymentColumns = [
    {
      header: 'Date',
      accessor: 'payment_date',
      cell: (row) => formatDate(row.payment_date)
    },
    {
      header: 'Property',
      cell: (row) => row.lease?.unit?.property?.name
    },
    {
      header: 'Unit',
      cell: (row) => row.lease?.unit?.unit_number
    },
    {
      header: 'Amount',
      accessor: 'amount',
      cell: (row) => formatCurrency(row.amount)
    },
    {
      header: 'Method',
      accessor: 'payment_method',
      cell: (row) => row.payment_method.replace('_', ' ')
    },
    {
      header: 'Status',
      accessor: 'status',
      cell: (row) => (
        <Badge variant={row.status === 'completed' ? 'success' : 'warning'}>
          {row.status}
        </Badge>
      )
    }
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-4">
        <button
          onClick={() => navigate('/tenants')}
          className="text-gray-500 hover:text-gray-700"
        >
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

      {/* Tenant Info */}
      <Card>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Contact Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="flex items-center space-x-3">
            <Mail className="h-5 w-5 text-gray-400" />
            <div>
              <p className="text-sm text-gray-500">Email</p>
              <p className="font-medium text-gray-900">{tenant.email}</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <Phone className="h-5 w-5 text-gray-400" />
            <div>
              <p className="text-sm text-gray-500">Phone</p>
              <p className="font-medium text-gray-900">{tenant.phone || 'Not provided'}</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <Calendar className="h-5 w-5 text-gray-400" />
            <div>
              <p className="text-sm text-gray-500">Member Since</p>
              <p className="font-medium text-gray-900">{formatDate(tenant.created_at)}</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <DollarSign className="h-5 w-5 text-gray-400" />
            <div>
              <p className="text-sm text-gray-500">Total Paid</p>
              <p className="font-medium text-gray-900">{formatCurrency(totalPaid)}</p>
            </div>
          </div>
        </div>
      </Card>

      {/* Active Lease */}
      {activeLease && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Current Lease</h3>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-500">Property</span>
                <span className="font-medium">{activeLease.unit?.property?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Unit</span>
                <span className="font-medium">{activeLease.unit?.unit_number}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Monthly Rent</span>
                <span className="font-medium">{formatCurrency(activeLease.monthly_rent)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Security Deposit</span>
                <span className="font-medium">{formatCurrency(activeLease.security_deposit)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Status</span>
                <Badge variant="success">{activeLease.status}</Badge>
              </div>
            </div>
          </Card>

          <LeaseTimeline lease={activeLease} />
        </div>
      )}

      {/* Payment History */}
      <Card>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Payment History</h3>
        <Table
          columns={paymentColumns}
          data={payments}
          emptyMessage="No payment history"
        />
      </Card>
    </div>
  )
}

export default TenantDetails