import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { Button, Input, Select, Card, Spinner, EmptyState, Badge, Table } from '../../components/ui'
import { Search, CreditCard, Plus, Download, Mail } from 'lucide-react'
import { formatCurrency, formatDate } from '../../lib/format'
import { generateReceiptPDF, downloadPDF } from '../../lib/pdf'
import { sendReceiptEmail } from '../../lib/email'
import { useSettings } from '../../context/SettingsContext'
import toast from 'react-hot-toast'
import { PAYMENT_METHODS } from '../../lib/constants'

const PaymentList = () => {
  const [loading, setLoading] = useState(true)
  const [payments, setPayments] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterMethod, setFilterMethod] = useState('')
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { settings } = useSettings()

  useEffect(() => {
    fetchPayments()
  }, [])

  const fetchPayments = async () => {
    try {
      setLoading(true)

      let query = supabase
        .from('payments')
        .select(`
          *,
          lease:leases(
            *,
            tenant:profiles!tenant_id(full_name, email),
            unit:units(
              unit_number,
              property:properties(name)
            )
          ),
          recorded_by_profile:profiles!recorded_by(full_name)
        `)
        .order('payment_date', { ascending: false })

      // If user is a tenant, only show their payments
      if (profile?.role === 'tenant') {
        const { data: leases } = await supabase
          .from('leases')
          .select('id')
          .eq('tenant_id', profile.id)

        query = query.in('lease_id', leases?.map(l => l.id) || [])
      }

      const { data, error } = await query

      if (error) throw error

      setPayments(data || [])
    } catch (error) {
      console.error('Error fetching payments:', error)
      toast.error('Failed to load payments')
    } finally {
      setLoading(false)
    }
  }

  const handleDownloadReceipt = async (payment) => {
    try {
      const receiptData = {
        id: payment.id,
        referenceNumber: payment.reference_number || payment.id,
        payment_date: payment.payment_date,
        tenantName: payment.lease?.tenant?.full_name,
        propertyName: payment.lease?.unit?.property?.name,
        unitNumber: payment.lease?.unit?.unit_number,
        amount: payment.amount,
        monthlyRent: payment.amount,
        paymentMethod: payment.payment_method,
        lateFees: 0,
        otherCharges: 0
      }

      const doc = generateReceiptPDF(receiptData, settings)
      downloadPDF(doc, `receipt-${payment.id}.pdf`)
      toast.success('Receipt downloaded')
    } catch (error) {
      console.error('Error generating receipt:', error)
      toast.error('Failed to generate receipt')
    }
  }

  const handleEmailReceipt = async (payment) => {
    try {
      await sendReceiptEmail(payment.id)
      toast.success('Receipt emailed successfully')
    } catch (error) {
      console.error('Error emailing receipt:', error)
      toast.error('Failed to email receipt')
    }
  }

  const filteredPayments = payments.filter(payment => {
    const matchesSearch = 
      payment.lease?.tenant?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payment.lease?.unit?.property?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payment.reference_number?.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesStatus = !filterStatus || payment.status === filterStatus
    const matchesMethod = !filterMethod || payment.payment_method === filterMethod

    return matchesSearch && matchesStatus && matchesMethod
  })

  const columns = [
    {
      header: 'Date',
      accessor: 'payment_date',
      cell: (row) => formatDate(row.payment_date)
    },
    {
      header: 'Tenant',
      cell: (row) => row.lease?.tenant?.full_name || '-'
    },
    {
      header: 'Property',
      cell: (row) => (
        <div>
          <div className="font-medium">{row.lease?.unit?.property?.name}</div>
          <div className="text-sm text-gray-500">Unit {row.lease?.unit?.unit_number}</div>
        </div>
      )
    },
    {
      header: 'Amount',
      accessor: 'amount',
      cell: (row) => (
        <span className="font-semibold">{formatCurrency(row.amount)}</span>
      )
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
    },
    {
      header: 'Actions',
      cell: (row) => (
        <div className="flex space-x-2">
          <button
            onClick={(e) => {
              e.stopPropagation()
              handleDownloadReceipt(row)
            }}
            className="text-gray-400 hover:text-primary-500 transition-colors"
            title="Download Receipt"
          >
            <Download className="h-5 w-5" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation()
              handleEmailReceipt(row)
            }}
            className="text-gray-400 hover:text-primary-500 transition-colors"
            title="Email Receipt"
          >
            <Mail className="h-5 w-5" />
          </button>
        </div>
      )
    }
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
          <p className="text-gray-600 mt-1">Track and manage rent payments</p>
        </div>
        {(profile?.role === 'admin' || profile?.role === 'property_manager' || profile?.role === 'staff') && (
          <Button onClick={() => navigate('/payments/record')}>
            <Plus className="h-5 w-5 mr-2" />
            Record Payment
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search payments..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none"
            />
          </div>
          <Select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </Select>
          <Select
            value={filterMethod}
            onChange={(e) => setFilterMethod(e.target.value)}
          >
            <option value="">All Methods</option>
            {PAYMENT_METHODS.map(method => (
              <option key={method} value={method}>{method.replace('_', ' ')}</option>
            ))}
          </Select>
        </div>
      </Card>

      {/* Payments Table */}
      <Card>
        {filteredPayments.length > 0 ? (
          <Table
            columns={columns}
            data={filteredPayments}
          />
        ) : (
          <EmptyState
            icon={CreditCard}
            title="No payments found"
            description={searchTerm || filterStatus || filterMethod ? "Try adjusting your filters" : "No payments have been recorded yet"}
          />
        )}
      </Card>
    </div>
  )
}

export default PaymentList