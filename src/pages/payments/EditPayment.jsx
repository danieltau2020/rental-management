import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { supabase } from '../../lib/supabase'
import { Card, Button, Input, Select, Textarea, Spinner } from '../../components/ui'
import { ArrowLeft } from 'lucide-react'
import toast from 'react-hot-toast'

const PAYMENT_METHODS = ['bank_transfer', 'online_payment', 'cash', 'check', 'other']
const PAYMENT_STATUSES = ['pending', 'completed', 'failed', 'refunded']

const EditPayment = () => {
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const { id } = useParams()
  const navigate = useNavigate()

  const { register, handleSubmit, reset, formState: { errors } } = useForm()

  useEffect(() => { fetchPayment() }, [id])

  const fetchPayment = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('payments')
        .select('*')
        .eq('id', id)
        .single()
      if (error) throw error
      reset({
        amount: data.amount,
        payment_date: data.payment_date,
        payment_method: data.payment_method,
        status: data.status,
        reference_number: data.reference_number || '',
        notes: data.notes || '',
      })
    } catch (error) {
      console.error('fetchPayment', error)
      toast.error('Failed to load payment')
      navigate('/payments')
    } finally {
      setLoading(false)
    }
  }

  const onSubmit = async (data) => {
    setSubmitting(true)
    try {
      const { error } = await supabase
        .from('payments')
        .update({
          amount: parseFloat(data.amount),
          payment_date: data.payment_date,
          payment_method: data.payment_method,
          status: data.status,
          reference_number: data.reference_number,
          notes: data.notes,
        })
        .eq('id', id)
      if (error) throw error
      toast.success('Payment updated')
      navigate(`/payments/${id}`)
    } catch (error) {
      console.error('updatePayment', error)
      toast.error('Failed to update payment')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="flex items-center justify-center h-96"><Spinner size="lg" /></div>

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-4">
        <button onClick={() => navigate(`/payments/${id}`)} className="text-gray-500 hover:text-gray-700">
          <ArrowLeft className="h-6 w-6" />
        </button>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Edit Payment</h1>
          <p className="text-gray-600 mt-1">Update payment details</p>
        </div>
      </div>

      <Card>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
            <Select
              label="Status"
              error={errors.status?.message}
              {...register('status', { required: 'Status is required' })}
            >
              <option value="">Select status</option>
              {PAYMENT_STATUSES.map(s => (
                <option key={s} value={s}>{s.replace('_', ' ')}</option>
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
            rows={4}
            placeholder="Additional notes..."
            {...register('notes')}
          />

          <div className="flex justify-end space-x-3 pt-4 border-t">
            <Button type="button" variant="secondary" onClick={() => navigate(`/payments/${id}`)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Update Payment
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}

export default EditPayment