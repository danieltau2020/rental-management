import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { Card, Badge, Spinner, Button } from '../../components/ui'
import { formatDate } from '../../lib/format'
import { ArrowLeft, User, Mail, Phone, MapPin, Calendar, Wrench, ImageIcon } from 'lucide-react'
import toast from 'react-hot-toast'

const STATUSES = ['pending', 'in_progress', 'resolved', 'cancelled']
const STATUS_COLORS = { pending: 'warning', in_progress: 'info', resolved: 'success', cancelled: 'default' }
const PRIORITY_COLORS = { low: 'default', medium: 'info', high: 'warning', urgent: 'error' }

const RequestDetails = () => {
  const [loading, setLoading] = useState(true)
  const [request, setRequest] = useState(null)
  const [updating, setUpdating] = useState(false)
  const { id } = useParams()
  const navigate = useNavigate()
  const { profile } = useAuth()
  const canManage = ['admin', 'property_manager', 'staff'].includes(profile?.role)

  useEffect(() => { fetchRequest() }, [id])

  const fetchRequest = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('maintenance_requests')
        .select(`
          *,
          unit:units(unit_number, property:properties(name, address, city, state)),
          tenant:profiles!tenant_id(full_name, email, phone)
        `)
        .eq('id', id)
        .maybeSingle()
      if (error) throw error
      if (!data) { toast.error('Request not found'); navigate('/maintenance'); return }
      // Tenant may only view their own request
      if (profile?.role === 'tenant' && data.tenant_id !== profile.id) {
        toast.error('You do not have access to this request')
        navigate('/maintenance')
        return
      }
      setRequest(data)
    } catch (error) {
      console.error('fetchRequest', error)
      toast.error('Failed to load request details')
    } finally {
      setLoading(false)
    }
  }

  const updateStatus = async (status) => {
    setUpdating(true)
    try {
      const { error } = await supabase
        .from('maintenance_requests')
        .update({ status })
        .eq('id', id)
      if (error) throw error
      toast.success('Status updated')
      fetchRequest()
    } catch (error) {
      console.error(error)
      toast.error('Failed to update status')
    } finally {
      setUpdating(false)
    }
  }

  if (loading) return <div className="flex items-center justify-center h-96"><Spinner size="lg" /></div>
  if (!request) return null

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-4">
        <button onClick={() => navigate('/maintenance')} className="text-gray-500 hover:text-gray-700">
          <ArrowLeft className="h-6 w-6" />
        </button>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{request.title || 'Maintenance Request'}</h1>
          <div className="flex items-center space-x-3 mt-1">
            <Badge variant={STATUS_COLORS[request.status] || 'default'}>
              {(request.status || 'pending').replace('_', ' ')}
            </Badge>
            <Badge variant={PRIORITY_COLORS[request.priority] || 'default'}>
              {request.priority || 'medium'} priority
            </Badge>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Request Details</h3>
          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-500">Description</p>
              <p className="text-gray-900 whitespace-pre-wrap">{request.description || 'No description provided.'}</p>
            </div>
            <div className="grid grid-cols-2 gap-4 pt-2 border-t">
              <div>
                <p className="text-sm text-gray-500">Category</p>
                <p className="font-medium text-gray-900 capitalize">{request.category || '—'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Submitted</p>
                <p className="font-medium text-gray-900">{request.created_at ? formatDate(request.created_at) : '—'}</p>
              </div>
              {request.resolved_at && (
                <div>
                  <p className="text-sm text-gray-500">Resolved</p>
                  <p className="font-medium text-gray-900">{formatDate(request.resolved_at)}</p>
                </div>
              )}
            </div>
          </div>

          {request.photo_url && (
            <div className="mt-4">
              <p className="text-sm text-gray-500 mb-2">Photo</p>
              <img src={request.photo_url} alt="Issue" className="max-h-64 rounded-lg border" />
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card>
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
              <User className="h-5 w-5 mr-2 text-primary-500" /> Tenant
            </h3>
            <div className="space-y-2 text-sm">
              <p className="font-medium text-gray-900">{request.tenant?.full_name || '—'}</p>
              <p className="flex items-center text-gray-600"><Mail className="h-4 w-4 mr-2 text-gray-400" />{request.tenant?.email || '—'}</p>
              <p className="flex items-center text-gray-600"><Phone className="h-4 w-4 mr-2 text-gray-400" />{request.tenant?.phone || '—'}</p>
            </div>
          </Card>

          <Card>
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
              <MapPin className="h-5 w-5 mr-2 text-primary-500" /> Unit
            </h3>
            <div className="space-y-2 text-sm text-gray-600">
              <p className="font-medium text-gray-900">{request.unit?.property?.name || '—'}</p>
              <p>Unit {request.unit?.unit_number || '—'}</p>
              {request.unit?.property?.address && (
                <p className="flex items-center"><Calendar className="h-4 w-4 mr-2 text-gray-400" />{request.unit.property.address}, {request.unit.property.city}, {request.unit.property.state}</p>
              )}
            </div>
          </Card>

          {canManage && (
            <Card>
              <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <Wrench className="h-5 w-5 mr-2 text-primary-500" /> Update Status
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {STATUSES.map(s => (
                  <button
                    key={s}
                    disabled={updating || request.status === s}
                    onClick={() => updateStatus(s)}
                    className={`px-3 py-2 rounded-lg text-sm font-medium border transition-colors ${
                      request.status === s
                        ? 'bg-primary-500 text-white border-primary-500'
                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50 disabled:opacity-50'
                    }`}
                  >
                    {s.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

export default RequestDetails