import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { Button, Input, Select, Card, Spinner, EmptyState, Badge, Table } from '../../components/ui'
import { Search, Users, UserPlus } from 'lucide-react'
import { formatDate } from '../../lib/format'
import toast from 'react-hot-toast'

const TenantList = () => {
  const [loading, setLoading] = useState(true)
  const [tenants, setTenants] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const navigate = useNavigate()
  const { profile } = useAuth()

  useEffect(() => {
    fetchTenants()
  }, [])

  const fetchTenants = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('profiles')
        .select(`
          *,
          leases(
            id,
            status,
            start_date,
            end_date,
            unit:units(
              unit_number,
              property:properties(name)
            )
          )
        `)
        .eq('role', 'tenant')
        .order('created_at', { ascending: false })

      if (error) throw error

      setTenants(data || [])
    } catch (error) {
      console.error('Error fetching tenants:', error)
      toast.error('Failed to load tenants')
    } finally {
      setLoading(false)
    }
  }

  const filteredTenants = tenants.filter(tenant => {
    const matchesSearch = tenant.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (tenant.phone && tenant.phone.includes(searchTerm))
    
    const activeLease = tenant.leases?.find(l => l.status === 'active')
    const matchesStatus = !filterStatus || 
      (filterStatus === 'active' && activeLease) ||
      (filterStatus === 'inactive' && !activeLease)

    return matchesSearch && matchesStatus
  })

  const columns = [
    {
      header: 'Name',
      cell: (row) => (
        <div className="flex items-center space-x-3">
          <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-semibold">
            {row.full_name?.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="font-medium text-gray-900">{row.full_name}</div>
            <div className="text-sm text-gray-500">{row.email}</div>
          </div>
        </div>
      )
    },
    {
      header: 'Phone',
      accessor: 'phone',
      cell: (row) => row.phone || '-'
    },
    {
      header: 'Property',
      cell: (row) => {
        const activeLease = row.leases?.find(l => l.status === 'active')
        return activeLease ? (
          <div>
            <div className="font-medium">{activeLease.unit?.property?.name}</div>
            <div className="text-sm text-gray-500">Unit {activeLease.unit?.unit_number}</div>
          </div>
        ) : '-'
      }
    },
    {
      header: 'Lease Period',
      cell: (row) => {
        const activeLease = row.leases?.find(l => l.status === 'active')
        return activeLease ? (
          <div className="text-sm">
            <div>{formatDate(activeLease.start_date)} - {formatDate(activeLease.end_date)}</div>
          </div>
        ) : '-'
      }
    },
    {
      header: 'Status',
      cell: (row) => {
        const activeLease = row.leases?.find(l => l.status === 'active')
        return activeLease ? (
          <Badge variant="success">Active</Badge>
        ) : (
          <Badge variant="warning">Inactive</Badge>
        )
      }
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
          <h1 className="text-3xl font-bold text-gray-900">Tenants</h1>
          <p className="text-gray-600 mt-1">Manage your tenant records</p>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search tenants..."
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
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </div>
      </Card>

      {/* Tenants Table */}
      <Card>
        {filteredTenants.length > 0 ? (
          <Table
            columns={columns}
            data={filteredTenants}
            onRowClick={(tenant) => navigate(`/tenants/${tenant.id}`)}
          />
        ) : (
          <EmptyState
            icon={Users}
            title="No tenants found"
            description={searchTerm || filterStatus ? "Try adjusting your filters" : "No tenants have been added yet"}
          />
        )}
      </Card>
    </div>
  )
}

export default TenantList