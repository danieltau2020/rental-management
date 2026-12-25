import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { Button, Input, Select, Textarea, Card, Modal, Spinner, EmptyState, Badge, Table } from '../../components/ui'
import { Search, Wrench, Plus, AlertCircle } from 'lucide-react'
import { formatDate } from '../../lib/format'
import { MAINTENANCE_CATEGORIES, PRIORITY_LEVELS } from '../../lib/constants'
import toast from 'react-hot-toast'

const RequestList = () => {
  const [loading, setLoading] = useState(true)
  const [requests, setRequests] = useState([])
  const [units, setUnits] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterPriority, setFilterPriority] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()
  const { profile } = useAuth()

  const { register, handleSubmit, reset, formState: { errors } } = useForm()

  useEffect(() => {
    fetchRequests()
    if (profile?.role === 'tenant') {
      fetchTenantUnits()
    }
  }, [])

  const fetchRequests = async () => {
    try {
      setLoading(true)

      let query = supabase
        .from('maintenance_requests')
        .select(`
          *,
          unit:units(
            unit_number,
            property:properties(name)
          ),
          tenant:profiles!tenant_id(full_name)
        `)
        .order('created_at', { ascending: false })

      // If user is a tenant, only show their requests
      if (profile?.role === 'tenant') {
        query = query.eq('tenant_id', profile.id)
      }

      const { data, error } = await query

      if (error) throw error

      setRequests(data || [])
    } catch (error) {
      console.error('Error fetching requests:', error)
      toast.error('Failed to load maintenance requests')
    } finally {
      setLoading(false)
    }
  }

  const fetchTenantUnits = async () => {
    try {
      const { data: leases } = await supabase
        .from('leases')
        .select(`
          unit:units(
            *,
            property:properties(name)
          )
        `)
        .eq('tenant_id', profile.id)
        .eq('status', 'active')

      setUnits(leases?.map(l => l.unit) || [])
    } catch (error) {
      console.error('Error fetching units:', error)
    }
  }

  const handleCreate = () => {
    reset()
    setIsModalOpen(true)
  }

  const onSubmit = async (data) => {
    setSubmitting(true)
    try {
      const { error } = await supabase
        .from('maintenance_requests')
        .insert([{
          unit_id: data.unit_id,
          tenant_id: profile.id,
          title: data.title,
          description: data.description,
          category: data.category,
          priority: data.priority,
          status: 'pending'
        }])

      if (error) throw error

      toast.success('Maintenance request submitted successfully')
      setIsModalOpen(false)
      reset()
      fetchRequests()
    } catch (error) {
      console.error('Error creating request:', error)
      toast.error('Failed to submit request')
    } finally {
      setSubmitting(false)
    }
  }

  const filteredRequests = requests.filter(request => {
    const matchesSearch = 
      request.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.unit?.property?.name?.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesStatus = !filterStatus || request.status === filterStatus
    const matchesPriority = !filterPriority || request.priority === filterPriority

    return matchesSearch && matchesStatus && matchesPriority
  })

  const columns = [
    {
      header: 'Date',
      accessor: 'created_at',
      cell: (row) => formatDate(row.created_at)
    },
    {
      header: 'Title',
      accessor: 'title',
      cell: (row) => (
        <div>
          <div className="font-medium">{row.title}</div>
          <div className="text-sm text-gray-500">{row.category}</div>
        </div>
      )
    },
    {
      header: 'Location',
      cell: (row) => (
        <div>
          <div className="font-medium">{row.unit?.property?.name}</div>
          <div className="text-sm text-gray-500">Unit {row.unit?.unit_number}</div>
        </div>
      )
    },
    ...(profile?.role !== 'tenant' ? [{
      header: 'Tenant',
      accessor: 'tenant',
      cell: (row) => row.tenant?.full_name || '-'
    }] : []),
    {
      header: 'Priority',
      accessor: 'priority',
      cell: (row) => (
        <Badge variant={
          row.priority === 'urgent' ? 'error' :
          row.priority === 'high' ? 'warning' :
          row.priority === 'medium' ? 'info' : 'default'
        }>
          {row.priority}
        </Badge>
      )
    },
    {
      header: 'Status',
      accessor: 'status',
      cell: (row) => (
        <Badge variant={
          row.status === 'pending' ? 'warning' :
          row.status === 'in_progress' ? 'info' :
          row.status === 'resolved' ? 'success' : 'default'
        }>
          {row.status.replace('_', ' ')}
        </Badge>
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
          <h1 className="text-3xl font-bold text-gray-900">Maintenance Requests</h1>
          <p className="text-gray-600 mt-1">Track and manage maintenance issues</p>
        </div>
        <Button onClick={handleCreate}>
          <Plus className="h-5 w-5 mr-2" />
          New Request
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search requests..."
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
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="cancelled">Cancelled</option>
          </Select>
          <Select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
          >
            <option value="">All Priorities</option>
            {PRIORITY_LEVELS.map(level => (
              <option key={level} value={level}>{level}</option>
            ))}
          </Select>
        </div>
      </Card>

      {/* Requests Table */}
      <Card>
        {filteredRequests.length > 0 ? (
          <Table
            columns={columns}
            data={filteredRequests}
            onRowClick={(request) => navigate(`/maintenance/${request.id}`)}
          />
        ) : (
          <EmptyState
            icon={Wrench}
            title="No maintenance requests found"
            description={searchTerm || filterStatus || filterPriority ? "Try adjusting your filters" : "No maintenance requests have been submitted yet"}
            action={
              <Button onClick={handleCreate}>
                <Plus className="h-5 w-5 mr-2" />
                Submit Request
              </Button>
            }
          />
        )}
      </Card>

      {/* Create Request Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Submit Maintenance Request"
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {profile?.role === 'tenant' ? (
            <Select
              label="Select Unit"
              error={errors.unit_id?.message}
              {...register('unit_id', { required: 'Please select a unit' })}
            >
              <option value="">Select your unit</option>
              {units.map(unit => (
                <option key={unit.id} value={unit.id}>
                  {unit.property.name} - Unit {unit.unit_number}
                </option>
              ))}
            </Select>
          ) : (
            <Input
              label="Unit ID"
              placeholder="Enter unit ID"
              error={errors.unit_id?.message}
              {...register('unit_id', { required: 'Unit ID is required' })}
            />
          )}

          <Input
            label="Title"
            placeholder="Brief description of the issue"
            error={errors.title?.message}
            {...register('title', { required: 'Title is required' })}
          />

          <Textarea
            label="Description"
            placeholder="Provide detailed information about the issue..."
            rows={4}
            error={errors.description?.message}
            {...register('description', { required: 'Description is required' })}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Category"
              error={errors.category?.message}
              {...register('category', { required: 'Category is required' })}
            >
              <option value="">Select category</option>
              {MAINTENANCE_CATEGORIES.map(cat => (
                <option key={cat} value={cat}>{cat.replace('_', ' ')}</option>
              ))}
            </Select>

            <Select
              label="Priority"
              error={errors.priority?.message}
              {...register('priority', { required: 'Priority is required' })}
            >
              {PRIORITY_LEVELS.map(level => (
                <option key={level} value={level}>{level}</option>
              ))}
            </Select>
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default RequestList