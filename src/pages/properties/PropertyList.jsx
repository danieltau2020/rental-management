import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { Button, Input, Select, Textarea, Card, Modal, Spinner, EmptyState, Badge } from '../../components/ui'
import { Plus, Search, Building2, Edit, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { PROPERTY_TYPES } from '../../lib/constants'

const PropertyList = () => {
  const [loading, setLoading] = useState(true)
  const [properties, setProperties] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [filterType, setFilterType] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingProperty, setEditingProperty] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const { profile } = useAuth()
  const navigate = useNavigate()

  const { register, handleSubmit, reset, formState: { errors } } = useForm()

  useEffect(() => {
    fetchProperties()
  }, [])

  const fetchProperties = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('property_stats')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error

      setProperties(data || [])
    } catch (error) {
      console.error('Error fetching properties:', error)
      toast.error('Failed to load properties')
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = () => {
    setEditingProperty(null)
    reset({
      name: '',
      address: '',
      city: '',
      state: '',
      zip_code: '',
      property_type: '',
      total_units: 1,
      description: '',
    })
    setIsModalOpen(true)
  }

  const handleEdit = (property) => {
    setEditingProperty(property)
    reset({
      name: property.name,
      address: property.address,
      city: property.city,
      state: property.state,
      zip_code: property.zip_code,
      property_type: property.property_type,
      total_units: property.total_units,
      description: property.description,
    })
    setIsModalOpen(true)
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this property? This action cannot be undone.')) {
      return
    }

    try {
      const { error } = await supabase
        .from('properties')
        .delete()
        .eq('id', id)

      if (error) throw error

      toast.success('Property deleted successfully')
      fetchProperties()
    } catch (error) {
      console.error('Error deleting property:', error)
      toast.error('Failed to delete property')
    }
  }

  const onSubmit = async (data) => {
    setSubmitting(true)
    try {
      if (editingProperty) {
        const { error } = await supabase
          .from('properties')
          .update(data)
          .eq('id', editingProperty.id)

        if (error) throw error

        toast.success('Property updated successfully')
      } else {
        const { error } = await supabase
          .from('properties')
          .insert([data])

        if (error) throw error

        toast.success('Property created successfully')
      }

      setIsModalOpen(false)
      reset()
      fetchProperties()
    } catch (error) {
      console.error('Error saving property:', error)
      toast.error(error.message || 'Failed to save property')
    } finally {
      setSubmitting(false)
    }
  }

  const filteredProperties = properties.filter(property => {
    const matchesSearch = property.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         property.city.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         property.state.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesType = !filterType || property.property_type === filterType
    return matchesSearch && matchesType
  })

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
          <h1 className="text-3xl font-bold text-gray-900">Properties</h1>
          <p className="text-gray-600 mt-1">Manage your rental properties</p>
        </div>
        {(profile?.role === 'admin' || profile?.role === 'property_manager') && (
          <Button onClick={handleCreate}>
            <Plus className="h-5 w-5 mr-2" />
            Add Property
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search properties..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none"
            />
          </div>
          <Select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
          >
            <option value="">All Property Types</option>
            {PROPERTY_TYPES.map(type => (
              <option key={type} value={type}>{type}</option>
            ))}
          </Select>
        </div>
      </Card>

      {/* Properties Grid */}
      {filteredProperties.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProperties.map(property => (
            <Card key={property.id} className="hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="h-12 w-12 rounded-lg bg-primary-100 flex items-center justify-center">
                    <Building2 className="h-6 w-6 text-primary-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{property.name}</h3>
                    <p className="text-sm text-gray-500">{property.city}, {property.state}</p>
                  </div>
                </div>
                {(profile?.role === 'admin' || profile?.role === 'property_manager') && (
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleEdit(property)}
                      className="text-gray-400 hover:text-primary-500 transition-colors"
                    >
                      <Edit className="h-5 w-5" />
                    </button>
                    {profile?.role === 'admin' && (
                      <button
                        onClick={() => handleDelete(property.id)}
                        className="text-gray-400 hover:text-error-500 transition-colors"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2 mb-4">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Type:</span>
                  <Badge variant="info">{property.property_type}</Badge>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Total Units:</span>
                  <span className="font-medium">{property.total_units}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Occupancy:</span>
                  <span className="font-medium">{property.occupancy_rate || 0}%</span>
                </div>
              </div>

              <Button
                variant="outline"
                className="w-full"
                onClick={() => navigate(`/properties/${property.id}`)}
              >
                View Details
              </Button>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Building2}
          title="No properties found"
          description={searchTerm || filterType ? "Try adjusting your filters" : "Get started by adding your first property"}
          action={
            (profile?.role === 'admin' || profile?.role === 'property_manager') && (
              <Button onClick={handleCreate}>
                <Plus className="h-5 w-5 mr-2" />
                Add Property
              </Button>
            )
          }
        />
      )}

      {/* Create/Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingProperty ? 'Edit Property' : 'Add New Property'}
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Property Name"
              placeholder="Sunset Apartments"
              error={errors.name?.message}
              {...register('name', { required: 'Property name is required' })}
            />

            <Select
              label="Property Type"
              error={errors.property_type?.message}
              {...register('property_type', { required: 'Property type is required' })}
            >
              <option value="">Select type</option>
              {PROPERTY_TYPES.map(type => (
                <option key={type} value={type}>{type}</option>
              ))}
            </Select>

            <Input
              label="Address"
              placeholder="123 Main St"
              error={errors.address?.message}
              {...register('address', { required: 'Address is required' })}
            />

            <Input
              label="City"
              placeholder="Los Angeles"
              error={errors.city?.message}
              {...register('city', { required: 'City is required' })}
            />

            <Input
              label="State"
              placeholder="CA"
              error={errors.state?.message}
              {...register('state', { required: 'State is required' })}
            />

            <Input
              label="ZIP Code"
              placeholder="90001"
              error={errors.zip_code?.message}
              {...register('zip_code', { required: 'ZIP code is required' })}
            />

            <Input
              label="Total Units"
              type="number"
              placeholder="10"
              error={errors.total_units?.message}
              {...register('total_units', {
                required: 'Total units is required',
                min: { value: 1, message: 'Must have at least 1 unit' }
              })}
            />
          </div>

          <Textarea
            label="Description"
            placeholder="Property description..."
            rows={4}
            {...register('description')}
          />

          <div className="flex justify-end space-x-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {editingProperty ? 'Update' : 'Create'} Property
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default PropertyList