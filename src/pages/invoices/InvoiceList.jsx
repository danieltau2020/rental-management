import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { Card, Button, Select, Spinner, Badge, Table } from '../../components/ui'
import { formatCurrency, formatDate } from '../../lib/format'
import { CreditCard, Search, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'

const STATUS_COLORS = {
  unpaid: 'error',
  partial: 'warning',
  overdue: 'error',
  paid: 'success',
}

const InvoiceList = () => {
  const [loading, setLoading] = useState(true)
  const [invoices, setInvoices] = useState([])
  const [statusFilter, setStatusFilter] = useState('unpaid,partial,overdue') // Default to open invoices
  const { profile } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    fetchInvoices()
  }, [statusFilter])

  const fetchInvoices = async () => {
    try {
      setLoading(true)
      const statuses = statusFilter ? statusFilter.split(',') : ['unpaid', 'partial', 'overdue', 'paid']
      
      const { data, error } = await supabase
        .from('invoice_view')
        .select(`
          *,
          lease:leases(
            id,
            unit:units(unit_number, property:properties(name)),
            tenant:profiles!tenant_id(full_name)
          )
        `)
        .in('computed_status', statuses)
        .order('due_date', { ascending: true })

      if (error) throw error
      setInvoices(data || [])
    } catch (error) {
      console.error('fetchInvoices', error)
      toast.error('Failed to load invoices')
    } finally {
      setLoading(false)
    }
  }

  const columns = [
    {
      header: 'Tenant',
      cell: (r) => r.lease?.tenant?.full_name || '—',
    },
    {
      header: 'Property / Unit',
      cell: (r) => (
        <div>
          <div className="font-medium">{r.lease?.unit?.property?.name || '—'}</div>
          <div className="text-xs text-gray-500">Unit {r.lease?.unit?.unit_number}</div>
        </div>
      ),
    },
    {
      header: 'Period',
      cell: (r) => r.period_month,
    },
    {
      header: 'Due Date',
      cell: (r) => (
        <span className={r.computed_status === 'overdue' ? 'text-error-600 font-medium' : ''}>
          {formatDate(r.due_date)}
        </span>
      ),
    },
    {
      header: 'Amount Due',
      cell: (r) => formatCurrency(r.amount_due),
    },
    {
      header: 'Paid',
      cell: (r) => formatCurrency(r.paid_amount),
    },
    {
      header: 'Balance',
      cell: (r) => {
        const balance = parseFloat(r.amount_due) - parseFloat(r.paid_amount) + parseFloat(r.computed_late_fee || 0)
        return <span className="font-semibold">{formatCurrency(balance)}</span>
      },
    },
    {
      header: 'Status',
      cell: (r) => (
        <Badge variant={STATUS_COLORS[r.computed_status] || 'default'}>
          {r.computed_status}
        </Badge>
      ),
    },
    {
      header: 'Action',
      cell: (r) => {
        // Hide button if already paid
        if (r.computed_status === 'paid') {
          return <span className="text-sm text-gray-400">—</span>
        }
        return (
          <Button 
            size="sm" 
            variant="outline"
            onClick={() => navigate(`/payments/record?invoice_id=${r.id}&lease_id=${r.lease_id}`)}
          >
            <CreditCard className="h-4 w-4 mr-1" /> Pay
          </Button>
        )
      },
    },
  ]

  if (loading) return <div className="flex items-center justify-center h-96"><Spinner size="lg" /></div>

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Invoices</h1>
          <p className="text-gray-600 mt-1">Track outstanding rent across all properties</p>
        </div>
      </div>

      <Card>
        <div className="flex items-center space-x-4 mb-4">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="unpaid,partial,overdue">Open Invoices (Unpaid/Overdue)</option>
            <option value="unpaid">Unpaid Only</option>
            <option value="overdue">Overdue Only</option>
            <option value="partial">Partial Payments</option>
            <option value="paid">Paid Invoices</option>
            <option value="unpaid,partial,overdue,paid">All Invoices</option>
          </Select>
          <div className="text-sm text-gray-500">
            Showing {invoices.length} invoice(s)
          </div>
        </div>

        <Table columns={columns} data={invoices} emptyMessage="No invoices found matching filters" />
      </Card>
    </div>
  )
}

export default InvoiceList