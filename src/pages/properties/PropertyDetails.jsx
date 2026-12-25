import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { Card, Badge, Spinner, Button, Table, Modal, Input, Select, Textarea } from '../../components/ui'
import { formatCurrency, formatDate } from '../../lib/format'
import { ArrowLeft, Building2, MapPin, Users, DollarSign, Plus, Edit, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'

const PropertyDetails = () => {
  const [loading, setLoading] = useState(true)
  const [property, setProperty] = useState(null)
  const [units, setUnits] = useState([])
  const [tenants, setTenants] = useState([])
  const [unitModalOpen, setUnitModalOpen] = useState(false)
  const [leaseModalOpen, setLeaseModalOpen] = useState(false)
  const [editingUnit, setEditingUnit] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const { id } = useParams()
  const navigate = useNavigate()
  const { profile } = useAuth()

  const { register: registerUnit, handleSubmit: handleSubmitUnit, reset: resetUnit, formState: { errors: unitErrors } } = useForm()
  const { register: registerLease, handleSubmit: handleSubmitLease, reset: resetLease, watch: watchLease, formState: { errors: leaseErrors } } = useForm()

  const selectedUnitForLease = watchLease('unit_id')

  useEffect(() => {
    fetchPropertyDetails()
    fetchTenants()
  }, [id])

  const fetchPropertyDetails = async () => {
    try {
      setLoading(true)
      const { data: propertyData, error: propertyError } = await supabase
        .from('properties')
        .select('*')
        .eq('id', id)
        .single()
      if (propertyError) throw propertyError

      const { data: unitsData, error: unitsError } = await supabase
        .from('units')
        .select(`
          *,
          leases(
            id,
            status,
            tenant:profiles!tenant_id(full_name)
          )
        `)
        .eq('property_id', id)
        .order('unit_number')
      if (unitsError) throw unitsError

      setProperty(propertyData)
      setUnits(unitsData || [])
    } catch (error) {
      console.error('Error fetching property details:', error)
      toast.error('Failed to load property details')
      navigate('/properties')
    } finally {
      setLoading(false)
    }
  }

  const fetchTenants = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name')
      .eq('role', 'tenant')
      .order('full_name')
    setTenants(data || [])
  }

  // ---- UNIT HANDLERS ----
  const openAddUnit = () => {
    setEditingUnit(null)
    resetUnit({ status: 'available' })
    setUnitModalOpen(true)
  }

  const openEditUnit = (unit) => {
    setEditingUnit(unit)
    resetUnit(unit)
    setUnitModalOpen(true)
  }

  const handleDeleteUnit = async (unitId) => {
    if (!window.confirm('Delete this unit? This cannot be undone.')) return
    try {
      const { error } = await supabase.from('units').delete().eq('id', unitId)
      if (error) throw error
      toast.success('Unit deleted')
      fetchPropertyDetails()
    } catch (error) {
      console.error(error)
      toast.error('Failed to delete unit')
    }
  }

  const onSubmitUnit = async (data) => {
    setSubmitting(true)
    try {
      const payload = {
        property_id: id,
        unit_number: data.unit_number,
        bedrooms: parseInt(data.bedrooms),
        bathrooms: parseFloat(data.bathrooms),
        square_feet: data.square_feet ? parseInt(data.square_feet) : null,
        monthly_rent: parseFloat(data.monthly_rent),
        status: data.status || 'available',
        amenities: data.amenities ? data.amenities.split(',').map(a => a.trim()).filter(Boolean) : [],
      }

      if (editingUnit) {
        const { error } = await supabase.from('units').update(payload).eq('id', editingUnit.id)
        if (error) throw error
        toast.success('Unit updated')
      } else {
        const { error } = await supabase.from('units').insert([payload])
        if (error) throw error
        toast.success('Unit added')
      }
      setUnitModalOpen(false)
      resetUnit()
      fetchPropertyDetails()
    } catch (error) {
      console.error(error)
      toast.error(error.message || 'Failed to save unit')
    } finally {
      setSubmitting(false)
    }
  }

  // ---- LEASE HANDLERS ----
  const openCreateLease = (unitId = null) => {
    resetLease({
      unit_id: unitId || '',
      monthly_rent: unitId ? units.find(u => u.id === unitId)?.monthly_rent : '',
      security_deposit: 0,
      start_date: new Date().toISOString().split('T')[0],
    })
    setLeaseModalOpen(true)
  }

  const onSubmitLease = async (data) => {
    setSubmitting(true)
    try {
      const { data: lease, error } = await supabase
        .from('leases')
        .insert([{
          unit_id: data.unit_id,
          tenant_id: data.tenant_id,
          start_date: data.start_date,
          end_date: data.end_date,
          monthly_rent: parseFloat(data.monthly_rent),
          security_deposit: parseFloat(data.security_deposit || 0),
          status: 'active',
          terms: data.terms || null,
        }])
        .select()
        .single()
      if (error) throw error

      // Mark unit as occupied
      await supabase.from('units').update({ status: 'occupied' }).eq('id', data.unit_id)

      toast.success('Lease created successfully')
      setLeaseModalOpen(false)
      resetLease()
      fetchPropertyDetails()
    } catch (error) {
      console.error(error)
      toast.error(error.message || 'Failed to create lease')
    } finally {
      setSubmitting(false)
    }
  }

  const handleEndLease = async (leaseId, unitId) => {
    if (!window.confirm('End this lease? The unit will become available again.')) return
    try {
      const { error } = await supabase.from('leases').update({ status: 'expired' }).eq('id', leaseId)
      if (error) throw error
      await supabase.from('units').update({ status: 'available' }).eq('id', unitId)
      toast.success('Lease ended')
      fetchPropertyDetails()
    } catch (error) {
      console.error(error)
      toast.error('Failed to end lease')
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center h-96"><Spinner size="lg" /></div>
  }

  if (!property) return null

  const occupiedUnits = units.filter(u => u.leases?.some(l => l.status === 'active')).length
  const occupancyRate = units.length > 0 ? Math.round((occupiedUnits / units.length) * 100) : 0

  const unitColumns = [
    {
      header: 'Unit',
      accessor: 'unit_number',
      cell: (row) => <div className="font-medium">{row.unit_number}</div>
    },
    { header: 'Bedrooms', cell: (row) => `${row.bedrooms} BR` },
    { header: 'Bathrooms', cell: (row) => `${row.bathrooms} BA` },
    { header: 'Sq Ft', cell: (row) => row.square_feet || '-' },
    { header: 'Rent', cell: (row) => formatCurrency(row.monthly_rent) },
    {
      header: 'Status',
      cell: (row) => {
        const activeLease = row.leases?.find(l => l.status === 'active')
        return activeLease ? <Badge variant="success">Occupied</Badge> : <Badge variant="warning">Available</Badge>
      }
    },
    {
      header: 'Tenant',
      cell: (row) => {
        const activeLease = row.leases?.find(l => l.status === 'active')
        return activeLease?.tenant?.full_name || '-'
      }
    },
    {
      header: 'Actions',
      cell: (row) => {
        const activeLease = row.leases?.find(l => l.status === 'active')
        return (
          <div className="flex space-x-2">
            {!activeLease && (
              <button
                onClick={(e) => { e.stopPropagation(); openCreateLease(row.id) }}
                className="text-primary-500 hover:text-primary-700 text-sm font-medium"
                title="Create lease for this unit"
              >
                Lease
              </button>
            )}
            {activeLease && (
              <button
                onClick={(e) => { e.stopPropagation(); handleEndLease(activeLease.id, row.id) }}
                className="text-warning-600 hover:text-warning-800 text-sm font-medium"
                title="End this lease"
              >
                End
              </button>
            )}
            <button
              onClick={(e) => { e.stopPropagation(); openEditUnit(row) }}
              className="text-gray-400 hover:text-primary-500"
            >
              <Edit className="h-4 w-4" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); handleDeleteUnit(row.id) }}
              className="text-gray-400 hover:text-error-500"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )
      }
    }
  ]

  const availableUnits = units.filter(u => !u.leases?.some(l => l.status === 'active'))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button onClick={() => navigate('/properties')} className="text-gray-500 hover:text-gray-700">
            <ArrowLeft className="h-6 w-6" />
          </button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{property.name}</h1>
            <div className="flex items-center text-gray-600 mt-1">
              <MapPin className="h-4 w-4 mr-1" />
              {property.address}, {property.city}, {property.state} {property.zip_code}
            </div>
          </div>
        </div>
        <Button onClick={openAddUnit}>
          <Plus className="h-5 w-5 mr-2" /> Add Unit
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Units</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{units.length}</p>
            </div>
            <div className="h-12 w-12 rounded-lg bg-primary-100 flex items-center justify-center">
              <Building2 className="h-6 w-6 text-primary-600" />
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Occupied</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{occupiedUnits}</p>
            </div>
            <div className="h-12 w-12 rounded-lg bg-success-100 flex items-center justify-center">
              <Users className="h-6 w-6 text-success-600" />
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Occupancy Rate</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{occupancyRate}%</p>
            </div>
            <div className="h-12 w-12 rounded-lg bg-blue-100 flex items-center justify-center">
              <DollarSign className="h-6 w-6 text-blue-600" />
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Monthly Revenue</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {formatCurrency(units.reduce((sum, u) => sum + parseFloat(u.monthly_rent), 0))}
              </p>
            </div>
            <div className="h-12 w-12 rounded-lg bg-success-100 flex items-center justify-center">
              <DollarSign className="h-6 w-6 text-success-600" />
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Property Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <p className="text-sm text-gray-500">Property Type</p>
            <p className="font-medium text-gray-900 capitalize">{property.property_type}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Total Units</p>
            <p className="font-medium text-gray-900">{property.total_units}</p>
          </div>
          {property.description && (
            <div className="md:col-span-2">
              <p className="text-sm text-gray-500">Description</p>
              <p className="text-gray-900">{property.description}</p>
            </div>
          )}
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Units</h3>
          {availableUnits.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => openCreateLease()}>
              <Plus className="h-4 w-4 mr-2" /> Create Lease
            </Button>
          )}
        </div>
        <Table
          columns={unitColumns}
          data={units}
          emptyMessage="No units yet. Click 'Add Unit' to create one."
        />
      </Card>

      {/* ---- ADD / EDIT UNIT MODAL ---- */}
      <Modal isOpen={unitModalOpen} onClose={() => setUnitModalOpen(false)} title={editingUnit ? 'Edit Unit' : 'Add Unit'} size="md">
        <form onSubmit={handleSubmitUnit(onSubmitUnit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Unit Number" placeholder="101" error={unitErrors.unit_number?.message}
              {...registerUnit('unit_number', { required: 'Required' })} />
            <Select label="Status" {...registerUnit('status')}>
              <option value="available">Available</option>
              <option value="occupied">Occupied</option>
              <option value="maintenance">Maintenance</option>
            </Select>
            <Input label="Bedrooms" type="number" min="0" placeholder="2" error={unitErrors.bedrooms?.message}
              {...registerUnit('bedrooms', { required: 'Required', valueAsNumber: true })} />
            <Input label="Bathrooms" type="number" step="0.5" min="0" placeholder="1.5" error={unitErrors.bathrooms?.message}
              {...registerUnit('bathrooms', { required: 'Required', valueAsNumber: true })} />
            <Input label="Square Feet" type="number" min="0" placeholder="900"
              {...registerUnit('square_feet', { valueAsNumber: true })} />
            <Input label="Monthly Rent ($)" type="number" step="0.01" min="0" placeholder="1800" error={unitErrors.monthly_rent?.message}
              {...registerUnit('monthly_rent', { required: 'Required', valueAsNumber: true })} />
          </div>
          <Input label="Amenities (comma-separated)" placeholder="balcony, dishwasher, in-unit laundry"
            {...registerUnit('amenities')} />
          <div className="flex justify-end space-x-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setUnitModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting}>{editingUnit ? 'Update' : 'Add'} Unit</Button>
          </div>
        </form>
      </Modal>

      {/* ---- CREATE LEASE MODAL ---- */}
      <Modal isOpen={leaseModalOpen} onClose={() => setLeaseModalOpen(false)} title="Create Lease" size="lg">
        <form onSubmit={handleSubmitLease(onSubmitLease)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Select label="Unit" error={leaseErrors.unit_id?.message}
              {...registerLease('unit_id', { required: 'Select a unit' })}>
              <option value="">Select unit</option>
              {availableUnits.map(u => (
                <option key={u.id} value={u.id}>Unit {u.unit_number} — {formatCurrency(u.monthly_rent)}/mo</option>
              ))}
            </Select>
            <Select label="Tenant" error={leaseErrors.tenant_id?.message}
              {...registerLease('tenant_id', { required: 'Select a tenant' })}>
              <option value="">Select tenant</option>
              {tenants.map(t => (
                <option key={t.id} value={t.id}>{t.full_name}</option>
              ))}
            </Select>
            <Input label="Start Date" type="date" error={leaseErrors.start_date?.message}
              {...registerLease('start_date', { required: 'Required' })} />
            <Input label="End Date" type="date" error={leaseErrors.end_date?.message}
              {...registerLease('end_date', { required: 'Required' })} />
            <Input label="Monthly Rent ($)" type="number" step="0.01" min="0"
              placeholder={selectedUnitForLease ? units.find(u => u.id === selectedUnitForLease)?.monthly_rent : ''}
              error={leaseErrors.monthly_rent?.message}
              {...registerLease('monthly_rent', { required: 'Required', valueAsNumber: true })} />
            <Input label="Security Deposit ($)" type="number" step="0.01" min="0" placeholder="0"
              {...registerLease('security_deposit', { valueAsNumber: true })} />
          </div>
          <Textarea label="Terms / Notes" rows={3} placeholder="Lease terms..." {...registerLease('terms')} />
          <div className="flex justify-end space-x-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setLeaseModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Create Lease</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default PropertyDetails