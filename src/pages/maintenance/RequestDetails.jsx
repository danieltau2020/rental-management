import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { Card, Badge, Spinner, Button, Textarea, Select } from '../../components/ui'
import { ArrowLeft, Calendar, User, MapPin, AlertCircle } from 'lucide-react'
import { formatDate } from '../../lib/format'
import { MAINTENANCE_STATUS_LABELS, PRIORITY_LABELS } from '../../lib/constants'
import toast from 'react-hot-toast'

const RequestDetails = () => {
  const [loading, setLoading] = useState(true)
  const [request, setRequest] = useState(null)
  const [updating, setUpdating] = useState(false)
  const { id } = useParams()
  const navigate = useNavigate()
  const { profile } = useAuth()

  const { register, handleSubmit, reset } = useForm()

  useEffect(() => {
    fetchRequestDetails()
  }, [id])

  const fetchRequestDetails = async () => {
    try {
      setLoading(true)

      const { data, error } = await supabase
        .from('maintenance_requests')
        .select(`
          *,
          unit:units(
            *,
            property:properties(name)
          ),
          tenant:profiles!tenant_id(full_name, email, phone)
        `)
        .eq('id', id)
        .single()

      if (error) throw error

      setRequest(data)
      reset({
        status: data.status,
        resolution_notes: data.resolution_notes || ''
      })
    } catch (error) {
      console.error('Error fetching request details:', error)
      toast.error('Failed to load request details')
      navigate('/maintenance')
    } finally {
      setLoading(false)
    }
  }

  const onSubmit = async (data) => {
    setUpdating(true)
    try {
      const updates = {
        status: data.status,
        resolution_notes: data.resolution_notes,
        resolved_at: data.status === 'resolved' ? new Date().toISOString() : null
      }

      const { error } = await supabase
        .from('maintenance_requests')
        .update(updates)
        .eq('id', id)

      if (error) throw error

      toast.success('Request updated successfully')
      fetchRequestDetails()
    } catch (error) {
      console.error('Error updating request:', error)
      toast.error('Failed to update request')
    } finally {
      setUpdating(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Spinner size="lg" />
      </div>
    )
  }

  if (!request) {
    return null
  }

  const canEdit = profile?.role !== 'tenant'

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-4">
        <button
          onClick={() => navigate('/maintenance')}
          className="text-gray-500 hover:text-gray-700"
        >
          <ArrowLeft className="h-6 w-6" />
        </button>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{request.title}</h1>
          <p className="text-gray-600 mt-1">Maintenance Request Details</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Details */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Request Information</h3>
            <div className="space-y-4">
              <div>
                <p className="text-sm text-gray-500">Description</p>
                <p className="text-gray-900 mt-1">{request.description}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500">Category</p>
                  <p className="font-medium text-gray-900 capitalize">{request.category.replace('_', ' ')}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Priority</p>
                  <Badge variant={
                    request.priority === 'urgent' ? 'error' :
                    request.priority === 'high' ? 'warning' :
                    request.priority === 'medium' ? 'info' : 'default'
                  }>
                    {request.priority}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Status</p>
                  <Badge variant={
                    request.status === 'pending' ? 'warning' :
                    request.status === 'in_progress' ? 'info' :
                    request.status === 'resolved' ? 'success' : 'default'
                  }>
                    {MAINTENANCE_STATUS_LABELS[request.status]}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Created</p>
                  <p className="font-medium text-gray-900">{formatDate(request.created_at)}</p>
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Location</h3>
            <div className="flex items-start space-x-3">
              <MapPin className="h-5 w-5 text-gray-400 mt-1" />
              <div>
                <p className="font-medium text-gray-900">{request.unit?.property?.name}</p>
                <p className="text-gray-600">Unit {request.unit?.unit_number}</p>
                {request.unit?.property?.address && (
                  <p className="text-sm text-gray-500 mt-1">
                    {request.unit.property.address}, {request.unit.property.city}, {request.unit.property.state} {request.unit.property.zip_code}
                  </p>
                )}
              </div>
            </div>
          </Card>

          {request.resolution_notes && (
            <Card>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Resolution Notes</h3>
              <p className="text-gray-900">{request.resolution_notes}</p>
              {request.resolved_at && (
                <p className="text-sm text-gray-500 mt-2">
                  Resolved on {formatDate(request.resolved_at)}
                </p>
              )}
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <Card>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Tenant Information</h3>
            <div className="space-y-3">
              <div className="flex items-center space-x-3">
                <User className="h-5 w-5 text-gray-400" />
                <div>
                  <p className="text-sm text-gray-500">Name</p>
                  <p className="font-medium text-gray-900">{request.tenant?.full_name}</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                <div>
                  <p className="text-sm text-gray-500">Email</p>
                  <p className="font-medium text-gray-900">{request.tenant?.email}</p>
                </div>
              </div>
              {request.tenant?.phone && (
                <div className="flex items-center space-x-3">
                  <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                  <div>
                    <p className="text-sm text-gray-500">Phone</p>
                    <p className="font-medium text-gray-900">{request.tenant.phone}</p>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {canEdit && (
            <Card>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Update Status</h3>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <Select
                  label="Status"
                  {...register('status')}
                >
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="cancelled">Cancelled</option>
                </Select>

                <Textarea
                  label="Resolution Notes"
                  placeholder="Add notes about the resolution..."
                  rows={4}
                  {...register('resolution_notes')}
                />

                <Button type="submit" loading={updating} className="w-full">
                  Update Request
                </Button>
              </form>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

export default RequestDetails