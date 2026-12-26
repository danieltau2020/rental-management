import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useSettings } from '../../context/SettingsContext'
import { generateReceiptPDF, downloadPDF } from '../../lib/pdf'
import { formatCurrency, formatDate, formatPaymentMethod, formatPeriod } from '../../lib/format'
import { Card, Badge, Spinner, Button } from '../../components/ui'
import { ArrowLeft, Download, Mail, User, Building2, CreditCard } from 'lucide-react'
import toast from 'react-hot-toast'

const STATUS_COLORS = {
  pending: 'warning', completed: 'success', failed: 'error', refunded: 'default',
}

const PaymentDetails = () => {
  const [loading, setLoading] = useState(true)
  const [payment, setPayment] = useState(null)
  const { id } = useParams()
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { settings } = useSettings()

  useEffect(() => { fetchPayment() }, [id])

  const fetchPayment = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('payments')
        .select(`
          *,
          invoice:invoice_view(id, period_month, amount_due, computed_late_fee),
          lease:leases(
            id, monthly_rent, start_date, end_date,
            tenant:profiles!tenant_id(id, full_name, email, phone),
            unit:units(id, unit_number, property:properties(id, name, address, city, state))
          )
        `)
        .eq('id', id)
        .maybeSingle()
      if (error) throw error
      if (!data) { toast.error('Payment not found'); navigate('/payments'); return }
      setPayment(data)
    } catch (error) {
      console.error('fetchPayment', error)
      toast.error('Failed to load payment details')
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = () => {
    try {
      const receiptData = {
        id: payment.id,
        referenceNumber: payment.reference_number || payment.id,
        payment_date: payment.payment_date,
        tenantName: payment.lease?.tenant?.full_name || 'Unknown',
        propertyName: payment.lease?.unit?.property?.name || 'Unknown',
        unitNumber: payment.lease?.unit?.unit_number || 'Unknown',
        amount: parseFloat(payment.amount) || 0,
        monthlyRent: parseFloat(payment.invoice?.amount_due ?? payment.lease?.monthly_rent) || 0,
        lateFees: parseFloat(payment.invoice?.computed_late_fee) || 0,
        paymentMethod: formatPaymentMethod(payment.payment_method),
        periodMonth: formatPeriod(payment.invoice?.period_month), // ✅ Added
      }

      const doc = generateReceiptPDF(receiptData, settings || {})
      if (doc && typeof downloadPDF === 'function') {
        downloadPDF(doc, `receipt-${payment.id}.pdf`)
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

  if (loading) return <div className="flex items-center justify-center h-96"><Spinner size="lg" /></div>
  if (!payment) return null

  const canManage = ['admin', 'property_manager', 'staff'].includes(profile?.role)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button onClick={() => navigate('/payments')} className="text-gray-500 hover:text-gray-700">
            <ArrowLeft className="h-6 w-6" />
          </button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Payment Details</h1>
            <div className="flex items-center space-x-3 mt-1">
              <Badge variant={STATUS_COLORS[payment.status] || 'default'}>
                {(payment.status || 'pending').replace('_', ' ')}
              </Badge>
              <span className="text-sm text-gray-500">{payment.reference_number || 'No reference'}</span>
            </div>
          </div>
        </div>
        {canManage && (
          <div className="flex space-x-3">
            <Button variant="outline" onClick={handleDownload}>
              <Download className="h-4 w-4 mr-2" /> Download Receipt
            </Button>
            <Button variant="outline" onClick={handleEmail}>
              <Mail className="h-4 w-4 mr-2" /> Email Receipt
            </Button>
            <Button onClick={() => navigate(`/payments/${id}/edit`)}>
              Edit Payment
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
            <CreditCard className="h-5 w-5 mr-2 text-primary-500" /> Payment Information
          </h3>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-500">Amount</p>
                <p className="text-2xl font-bold text-gray-900">{formatCurrency(payment.amount)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Payment Date</p>
                <p className="font-medium text-gray-900">{payment.payment_date ? formatDate(payment.payment_date) : '—'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Payment Method</p>
                <p className="font-medium text-gray-900">{formatPaymentMethod(payment.payment_method)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Reference Number</p>
                <p className="font-medium text-gray-900">{payment.reference_number || '—'}</p>
              </div>
              {/* ✅ NEW: Period Row */}
              <div>
                <p className="text-sm text-gray-500">Period</p>
                <p className="font-medium text-gray-900">{formatPeriod(payment.invoice?.period_month)}</p>
              </div>
            </div>
            {payment.notes && (
              <div className="pt-4 border-t">
                <p className="text-sm text-gray-500">Notes</p>
                <p className="text-gray-900 whitespace-pre-wrap">{payment.notes}</p>
              </div>
            )}
          </div>
        </Card>

        <div className="space-y-6">
          <Card>
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
              <User className="h-5 w-5 mr-2 text-primary-500" /> Tenant
            </h3>
            <div className="space-y-2 text-sm">
              <p className="font-medium text-gray-900">{payment.lease?.tenant?.full_name || '—'}</p>
              <p className="text-gray-600">{payment.lease?.tenant?.email || '—'}</p>
              <p className="text-gray-600">{payment.lease?.tenant?.phone || '—'}</p>
            </div>
          </Card>

          <Card>
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
              <Building2 className="h-5 w-5 mr-2 text-primary-500" /> Property & Unit
            </h3>
            <div className="space-y-2 text-sm text-gray-600">
              <p className="font-medium text-gray-900">{payment.lease?.unit?.property?.name || '—'}</p>
              <p>Unit {payment.lease?.unit?.unit_number || '—'}</p>
              {payment.lease?.unit?.property?.address && (
                <p>{payment.lease.unit.property.address}, {payment.lease.unit.property.city}, {payment.lease.unit.property.state}</p>
              )}
            </div>
          </Card>

          <Card>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Lease Details</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Monthly Rent</span>
                <span className="font-medium">{formatCurrency(payment.lease?.monthly_rent)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Lease Period</span>
                <span className="font-medium text-xs">
                  {payment.lease?.start_date ? formatDate(payment.lease.start_date) : '—'} to{' '}
                  {payment.lease?.end_date ? formatDate(payment.lease.end_date) : '—'}
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default PaymentDetails