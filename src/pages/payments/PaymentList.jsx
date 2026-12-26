import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useSettings } from '../../context/SettingsContext'
import { Card, Button, Input, Select, Spinner, Badge, Table } from '../../components/ui'
import { formatCurrency, formatDate, formatPaymentMethod } from '../../lib/format'
import { generateReceiptPDF, downloadPDF } from '../../lib/pdf'
import { Plus, Search, CreditCard, Download, Mail, Eye, Edit, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'

const PAYMENT_METHODS = ['bank_transfer', 'online_payment', 'cash', 'check', 'other']
const PAYMENT_STATUSES = ['pending', 'completed', 'failed', 'refunded']

const STATUS_COLORS = {
  pending: 'warning',
  completed: 'success',
  failed: 'error',
  refunded: 'default',
}

const PaymentList = () => {
  const [loading, setLoading] = useState(true)
  const [payments, setPayments] = useState([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [methodFilter, setMethodFilter] = useState('')
  const { profile } = useAuth()
  const { settings } = useSettings()
  const navigate = useNavigate()
  const isTenant = profile?.role === 'tenant'

  useEffect(() => {
    fetchPayments()
  }, [profile?.id])

  const fetchPayments = async () => {
    try {
      setLoading(true)
      let query = supabase
        .from('payments')
        .select(`
          *,
          invoice:invoice_view(id, amount_due, computed_late_fee),
          lease:leases(
            id,
            monthly_rent,
            tenant:profiles!tenant_id(id, full_name),
            unit:units(id, unit_number, property:properties(id, name))
          )
        `)
        .order('payment_date', { ascending: false })

      if (isTenant) {
        const { data: leases } = await supabase
          .from('leases')
          .select('id')
          .eq('tenant_id', profile.id)
        const leaseIds = leases?.map(l => l.id) || []
        query = query.in('lease_id', leaseIds)
      }

      const { data, error } = await query
      if (error) throw error
      setPayments(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error('fetchPayments error:', error)
      if (error.code !== 'PGRST116') toast.error('Failed to load payments')
      setPayments([])
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = (row) => {
    try {
      const receiptData = {
        id: row.id,
        referenceNumber: row.reference_number || row.id,
        payment_date: row.payment_date,
        tenantName: row.lease?.tenant?.full_name || 'Unknown',
        propertyName: row.lease?.unit?.property?.name || 'Unknown',
        unitNumber: row.lease?.unit?.unit_number || 'Unknown',
        amount: parseFloat(row.amount) || 0,
        monthlyRent: parseFloat(row.invoice?.amount_due ?? row.lease?.monthly_rent) || 0,
        lateFees: parseFloat(row.invoice?.computed_late_fee) || 0,
        paymentMethod: formatPaymentMethod(row.payment_method),
      }

      const doc = generateReceiptPDF(receiptData, settings || {})
      if (doc && typeof downloadPDF === 'function') {
        downloadPDF(doc, `receipt-${row.id}.pdf`)
      }
      toast.success('Receipt downloaded')
    } catch (error) {
      console.error('PDF generation failed:', error)
      toast.error('Failed to generate receipt')
    }
  }

  const handleEmail = () => {
    toast.error('Email functionality not yet configured')
  }

  const handleDelete = async (payment) => {
    if (!window.confirm(`Delete payment of ${formatCurrency(payment.amount)}? This cannot be undone.`)) return
    try {
      const { error } = await supabase.from('payments').delete().eq('id', payment.id)
      if (error) throw error
      toast.success('Payment deleted')
      fetchPayments()
    } catch (error) {
      console.error('deletePayment', error)
      toast.error('Failed to delete payment')
    }
  }

  const filtered = payments.filter(p => {
    const tenantName = p.lease?.tenant?.full_name?.toLowerCase() || ''
    const unitNumber = p.lease?.unit?.unit_number?.toLowerCase() || ''
    const propertyName = p.lease?.unit?.property?.name?.toLowerCase() || ''
    const reference = p.reference_number?.toLowerCase() || ''
    
    const matchesSearch = !search || 
      tenantName.includes(search.toLowerCase()) ||
      unitNumber.includes(search.toLowerCase()) ||
      propertyName.includes(search.toLowerCase()) ||
      reference.includes(search.toLowerCase())
    
    const matchesStatus = !statusFilter || p.status === statusFilter
    const matchesMethod = !methodFilter || p.payment_method === methodFilter
    
    return matchesSearch && matchesStatus && matchesMethod
  })

  const columns = [
    {
      header: 'Date',
      cell: (r) => r.payment_date ? formatDate(r.payment_date) : '—',
    },
        {
      header: 'Period',
      cell: (r) => {
        if (!r.invoice?.period_month) {
          return <span className="text-gray-500 italic">Advance/Credit</span>;
        }
        // Dynamically format 'YYYY-MM' (e.g., '2026-12') to 'Dec 2026'
        const [year, month] = r.invoice.period_month.split('-');
        const date = new Date(parseInt(year), parseInt(month) - 1, 1);
        return (
          <span className="font-medium text-gray-900">
            {date.toLocaleString('default', { month: 'short', year: 'numeric' })}
          </span>
        );
      },
    },
    {
      header: 'Tenant',
      cell: (r) => r.lease?.tenant?.full_name || '—',
    },
    {
      header: 'Property',
      cell: (r) => r.lease?.unit?.property?.name || '—',
    },
    {
      header: 'Unit',
      cell: (r) => r.lease?.unit?.unit_number || '—',
    },
    {
      header: 'Amount',
      cell: (r) => <span className="font-semibold">{formatCurrency(r.amount)}</span>,
    },
    {
      header: 'Method',
      cell: (r) => formatPaymentMethod(r.payment_method),
    },
    {
      header: 'Status',
      cell: (r) => (
        <Badge variant={STATUS_COLORS[r.status] || 'default'}>
          {(r.status || 'pending').replace('_', ' ')}
        </Badge>
      ),
    },
        {
      header: 'Actions',
      cell: (r) => (
        <div className="flex space-x-2">
          {/* View is okay for everyone */}
          <button onClick={() => navigate(`/payments/${r.id}`)} className="text-gray-400 hover:text-primary-500" title="View">
            <Eye className="h-4 w-4" />
          </button>
          
          {/* ✅ Only Admin/Manager can Edit or Delete */}
          {!isTenant && (
            <>
              <button onClick={() => navigate(`/payments/${r.id}/edit`)} className="text-gray-400 hover:text-warning-600" title="Edit">
                <Edit className="h-4 w-4" />
              </button>
              <button onClick={() => handleDelete(r)} className="text-gray-400 hover:text-error-500" title="Delete">
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          )}

          {/* Download/Email are okay for everyone */}
          <button onClick={() => handleDownload(r)} className="text-gray-400 hover:text-primary-500" title="Download">
            <Download className="h-4 w-4" />
          </button>
          <button onClick={() => handleEmail(r)} className="text-gray-400 hover:text-primary-500" title="Email">
            <Mail className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Payments</h1>
          <p className="text-gray-600 mt-1">
            {isTenant ? 'View your payment history' : 'Track and manage rent payments'}
          </p>
        </div>
        {!isTenant && (
          <Button onClick={() => navigate('/payments/record')}>
            <Plus className="h-5 w-5 mr-2" />
            Record Payment
          </Button>
        )}
      </div>

      <Card>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search payments..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            {PAYMENT_STATUSES.map(s => (
              <option key={s} value={s}>{s.replace('_', ' ')}</option>
            ))}
          </Select>
          <Select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)}>
            <option value="">All Methods</option>
            {PAYMENT_METHODS.map(m => (
              <option key={m} value={m}>{m.replace('_', ' ')}</option>
            ))}
          </Select>
        </div>
      </Card>

      <Card>
        <Table
          columns={columns}
          data={filtered}
          emptyMessage={isTenant ? 'No payments yet' : 'No payments have been recorded yet'}
        />
      </Card>
    </div>
  )
}

export default PaymentList