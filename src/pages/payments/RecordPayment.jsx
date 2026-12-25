import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useSettings } from '../../context/SettingsContext'
import { Button, Input, Select, Card, Spinner } from '../../components/ui'
import { ArrowLeft } from 'lucide-react'
import { formatCurrency, formatDate, formatPaymentMethod } from '../../lib/format'
import { generateReceiptPDF, downloadPDF } from '../../lib/pdf'
import { sendReceiptEmail } from '../../lib/email'
import { PAYMENT_METHODS } from '../../lib/constants'
import toast from 'react-hot-toast'

const RecordPayment = () => {
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [leases, setLeases] = useState([])
  const [selectedLease, setSelectedLease] = useState(null)
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { settings } = useSettings()

  const { register, handleSubmit, watch, formState: { errors } } = useForm({
    defaultValues: {
      payment_date: new Date().toISOString().split('T')[0],
      payment_method: 'bank_transfer'
    }
  })

  const selectedLeaseId = watch('lease_id')

  useEffect(() => {
    fetchActiveLeases()
  }, [])

  useEffect(() => {
    if (selectedLeaseId) {
      const lease = leases.find(l => l.id === selectedLeaseId)
      setSelectedLease(lease)
    } else {
      setSelectedLease(null)
    }
  }, [selectedLeaseId, leases])

  const fetchActiveLeases = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('leases')
        .select(`
          *,
          tenant:profiles!tenant_id(full_name),
          unit:units(
            *,
            property:properties(name)
          )
        `)
        .eq('status', 'active')
        .order('start_date', { ascending: false })

      if (error) throw error

      setLeases(data || [])
    } catch (error) {
      console.error('Error fetching leases:', error)
      toast.error('Failed to load leases')
    } finally {
      setLoading(false)
    }
  }

  const onSubmit = async (data) => {
    setSubmitting(true)
    try {
      // Calculate late fees if applicable
      const lease = leases.find(l => l.id === data.lease_id)
      const paymentDate = new Date(data.payment_date)
      const dueDate = new Date(paymentDate.getFullYear(), paymentDate.getMonth(), 1)
      const gracePeriod = settings?.grace_period_days || 5
      
      let lateFees = 0
      const daysLate = Math.floor((paymentDate - dueDate) / (1000 * 60 * 60 * 24)) - gracePeriod
      
      if (daysLate > 0) {
        const lateFeePercentage = settings?.late_fee_percentage || 5
        lateFees = (parseFloat(lease.monthly_rent) * lateFeePercentage) / 100
      }

      const totalAmount = parseFloat(data.amount) + lateFees

      // Insert payment
      const { data: payment, error } = await supabase
        .from('payments')
        .insert([{
          lease_id: data.lease_id,
          amount: totalAmount,
          payment_date: data.payment_date,
          payment_method: data.payment_method,
          reference_number: data.reference_number,
          notes: data.notes,
          recorded_by: profile.id,
          status: 'completed'
        }])
        .select()
        .single()

      if (error) throw error

      toast.success('Payment recorded successfully')

      // Generate and download receipt
      const receiptData = {
        id: payment.id,
        referenceNumber: payment.reference_number || payment.id,
        payment_date: payment.payment_date,
        tenantName: lease.tenant.full_name,
        propertyName: lease.unit.property.name,
        unitNumber: lease.unit.unit_number,
        amount: totalAmount,
        monthlyRent: data.amount,
        lateFees: lateFees,
        paymentMethod: formatPaymentMethod(data.payment_method),
      }

      const doc = generateReceiptPDF(receiptData, settings)
      downloadPDF(doc, `receipt-${payment.id}.pdf`)

      // Send email receipt
      try {
        await sendReceiptEmail(payment.id)
        toast.success('Receipt emailed to tenant')
      } catch (emailError) {
        console.error('Failed to send email:', emailError)
        toast('Receipt saved but email failed to send', { icon: '⚠️' })
      }

      navigate('/payments')
    } catch (error) {
      console.error('Error recording payment:', error)
      toast.error(error.message || 'Failed to record payment')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-4">
        <button
          onClick={() => navigate('/payments')}
          className="text-gray-500 hover:text-gray-700"
        >
          <ArrowLeft className="h-6 w-6" />
        </button>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Record Payment</h1>
          <p className="text-gray-600 mt-1">Record a new rent payment</p>
        </div>
      </div>

      <Card>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Select
              label="Select Lease"
              error={errors.lease_id?.message}
              {...register('lease_id', { required: 'Please select a lease' })}
            >
              <option value="">Select a lease</option>
              {leases.map(lease => (
                <option key={lease.id} value={lease.id}>
                  {lease.tenant.full_name} - {lease.unit.property.name} (Unit {lease.unit.unit_number})
                </option>
              ))}
            </Select>

            <Input
              label="Payment Date"
              type="date"
              error={errors.payment_date?.message}
              {...register('payment_date', { required: 'Payment date is required' })}
            />

            <Input
              label="Amount ($)"
              type="number"
              step="0.01"
              placeholder={selectedLease ? selectedLease.monthly_rent : '0.00'}
              error={errors.amount?.message}
              {...register('amount', {
                required: 'Amount is required',
                min: { value: 0.01, message: 'Amount must be greater than 0' }
              })}
            />

            <Select
              label="Payment Method"
              error={errors.payment_method?.message}
              {...register('payment_method', { required: 'Payment method is required' })}
            >
              {PAYMENT_METHODS.map(method => (
                <option key={method} value={method}>
                  {method.replace('_', ' ')}
                </option>
              ))}
            </Select>

            <Input
              label="Reference Number"
              placeholder="Check #, Transaction ID, etc."
              {...register('reference_number')}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Notes (Optional)
            </label>
            <textarea
              rows={3}
              placeholder="Add any notes about this payment..."
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none resize-none"
              {...register('notes')}
            />
          </div>

          {selectedLease && (
            <div className="bg-gray-50 rounded-lg p-4">
              <h4 className="font-medium text-gray-900 mb-2">Lease Details</h4>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-500">Tenant:</span>
                  <span className="ml-2 font-medium">{selectedLease.tenant.full_name}</span>
                </div>
                <div>
                  <span className="text-gray-500">Property:</span>
                  <span className="ml-2 font-medium">{selectedLease.unit.property.name}</span>
                </div>
                <div>
                  <span className="text-gray-500">Unit:</span>
                  <span className="ml-2 font-medium">{selectedLease.unit.unit_number}</span>
                </div>
                <div>
                  <span className="text-gray-500">Monthly Rent:</span>
                  <span className="ml-2 font-medium">{formatCurrency(selectedLease.monthly_rent)}</span>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end space-x-3 pt-4">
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