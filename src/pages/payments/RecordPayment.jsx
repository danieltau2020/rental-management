import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useSettings } from '../../context/SettingsContext'
import { Card, Button, Input, Select, Textarea, Spinner } from '../../components/ui'
import { ArrowLeft } from 'lucide-react'
import { generateReceiptPDF, downloadPDF } from '../../lib/pdf'
import { formatPaymentMethod } from '../../lib/format'
import { fetchOpenInvoicesForLease } from '../../lib/invoices'
import toast from 'react-hot-toast'

const PAYMENT_METHODS = ['bank_transfer', 'online_payment', 'cash', 'check', 'other']

const RecordPayment = () => {
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [leases, setLeases] = useState([])
  const [invoices, setInvoices] = useState([])
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { settings } = useSettings()

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm()
  const selectedLeaseId = watch('lease_id')

  useEffect(() => {
    fetchLeases()
  }, [])

  useEffect(() => {
    if (selectedLeaseId) {
      fetchOpenInvoicesForLease(selectedLeaseId).then(setInvoices).catch(() => setInvoices([]))
    } else {
      setInvoices([])
    }
  }, [selectedLeaseId])

  const fetchLeases = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('leases')
        .select(`
          id, monthly_rent, start_date, end_date,
          tenant:profiles!tenant_id(full_name),
          unit:units(unit_number, property:properties(name))
        `)
        .eq('status', 'active')
        .order('start_date', { ascending: false })
      if (error) throw error
      setLeases(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error('fetchLeases', error)
      toast.error('Failed to load leases')
    } finally {
      setLoading(false)
    }
  }

  const onSubmit = async (data) => {
    setSubmitting(true)
    try {
      const { data: payment, error } = await supabase
        .from('payments')
        .insert([{
          lease_id: data.lease_id,
          invoice_id: data.invoice_id || null,
          amount: parseFloat(data.amount),
          payment_date: data.payment_date,
          payment_method: data.payment_method,
          reference_number: data.reference_number,
          notes: data.notes,
          recorded_by: profile.id,
          status: 'completed',
        }])
        .select()
        .single()

      if (error) throw error

      toast.success('Payment recorded successfully')

      // Build receipt data from the selected invoice (no invented late fees)
      const lease = leases.find(l => l.id === data.lease_id)
      const inv = invoices.find(i => i.id === data.invoice_id)

      const receiptData = {
        id: payment.id,
        referenceNumber: payment.reference_number || payment.id,
        payment_date: payment.payment_date,
        tenantName: lease?.tenant?.full_name || 'Unknown',
        propertyName: lease?.unit?.property?.name || 'Unknown',
        unitNumber: lease?.unit?.unit_number || 'Unknown',
        amount: parseFloat(payment.amount),
        monthlyRent: parseFloat(inv?.amount_due ?? lease?.monthly_rent) || 0,
        lateFees: parseFloat(inv?.computed_late_fee ?? 0) || 0,
        paymentMethod: formatPaymentMethod(data.payment_method), 
      }

      const doc = generateReceiptPDF(receiptData, settings || {})
      downloadPDF(doc, `receipt-${payment.id}.pdf`)

      navigate('/payments')
    } catch (error) {
      console.error('RecordPayment error:', error)
      toast.error(error.message || 'Failed to record payment')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="flex items-center justify-center h-96"><Spinner size="lg" /></div>

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-4">
        <button onClick={() => navigate('/payments')} className="text-gray-500 hover:text-gray-700">
          <ArrowLeft className="h-6 w-6" />
        </button>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Record Payment</h1>
          <p className="text-gray-600 mt-1">Record a rent payment for an active lease</p>
        </div>
      </div>

      <Card>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <Select
                label="Lease"
                error={errors.lease_id?.message}
                {...register('lease_id', { required: 'Select a lease' })}
              >
                <option value="">Select lease</option>
                {leases.map(l => (
                  <option key={l.id} value={l.id}>
                    {l.tenant?.full_name} — {l.unit?.property?.name} Unit {l.unit?.unit_number}
                  </option>
                ))}
              </Select>
            </div>

            <Select
              label="Apply To (Invoice)"
              error={errors.invoice_id?.message}
              {...register('invoice_id', { required: 'Select an invoice' })}
            >
              <option value="">Select invoice</option>
              {invoices.length === 0 && <option value="" disabled>No open invoices</option>}
              {invoices.map(inv => (
                <option key={inv.id} value={inv.id}>
                  {inv.period_month} — ${inv.amount_due}
                  {inv.computed_late_fee > 0 ? ` (+$${inv.computed_late_fee} late)` : ''}
                </option>
              ))}
            </Select>

            <Input
              label="Amount ($)"
              type="number"
              step="0.01"
              min="0"
              error={errors.amount?.message}
              {...register('amount', { required: 'Amount is required', valueAsNumber: true })}
            />

            <Input
              label="Payment Date"
              type="date"
              error={errors.payment_date?.message}
              {...register('payment_date', { required: 'Payment date is required' })}
            />

            <Select
              label="Payment Method"
              error={errors.payment_method?.message}
              {...register('payment_method', { required: 'Payment method is required' })}
            >
              <option value="">Select method</option>
              {PAYMENT_METHODS.map(m => (
                <option key={m} value={m}>{m.replace('_', ' ')}</option>
              ))}
            </Select>

            <Input
              label="Reference Number"
              placeholder="CHK-001"
              {...register('reference_number')}
            />
          </div>

          <Textarea
            label="Notes"
            rows={3}
            placeholder="Additional notes..."
            {...register('notes')}
          />

          <div className="flex justify-end space-x-3 pt-4 border-t">
            <Button type="button" variant="secondary" onClick={() => navigate('/payments')}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Record Payment
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}

export default RecordPayment