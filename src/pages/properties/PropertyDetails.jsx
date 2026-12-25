import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { Card, Badge, Spinner, Button, Table } from '../../components/ui'
import { formatCurrency, formatDate } from '../../lib/format'
import { ArrowLeft, Building2, MapPin, Users, DollarSign } from 'lucide-react'
import toast from 'react-hot-toast'

const PropertyDetails = () => {
  const [loading, setLoading] = useState(true)
  const [property, setProperty] = useState(null)
  const [units, setUnits] = useState([])
  const { id } = useParams()
  const navigate = useNavigate()
  const { profile } = useAuth()

  useEffect(() => {
    fetchPropertyDetails()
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Spinner size="lg" />
      </div>
    )
  }

  if (!property) {
    return null
  }

  const occupiedUnits = units.filter(u => u.leases?.some(l => l.status === 'active')).length
  const occupancyRate = units.length > 0 ? Math.round((occupiedUnits / units.length) * 100) : 0

  const unitColumns = [
    {
      header: 'Unit',
      accessor: 'unit_number',
      cell: (row) => (
        <div className="font-medium">{row.unit_number}</div>
      )
    },
    {
      header: 'Bedrooms',
      accessor: 'bedrooms',
      cell: (row) => `${row.bedrooms} BR`
    },
    {
      header: 'Bathrooms',
      accessor: 'bathrooms',
      cell: (row) => `${row.bathrooms} BA`
    },
    {
      header: 'Rent',
      accessor: 'monthly_rent',
      cell: (row) => formatCurrency(row.monthly_rent)
    },
    {
      header: 'Status',
      cell: (row) => {
        const activeLease = row.leases?.find(l => l.status === 'active')
        if (activeLease) {
          return <Badge variant="success">Occupied</Badge>
        }
        return <Badge variant="warning">Available</Badge>
      }
    },
    {
      header: 'Tenant',
      cell: (row) => {
        const activeLease = row.leases?.find(l => l.status === 'active')
        return activeLease?.tenant?.full_name || '-'
      }
    }
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-4">
        <button
          onClick={() => navigate('/properties')}
          className="text-gray-500 hover:text-gray-700"
        >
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

      {/* Stats Cards */}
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

      {/* Property Details */}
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
          {property.amenities && property.amenities.length > 0 && (
            <div className="md:col-span-2">
              <p className="text-sm text-gray-500 mb-2">Amenities</p>
              <div className="flex flex-wrap gap-2">
                {property.amenities.map((amenity, index) => (
                  <Badge key={index} variant="info">{amenity}</Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Units Table */}
      <Card>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Units</h3>
        <Table
          columns={unitColumns}
          data={units}
          emptyMessage="No units found for this property"
        />
      </Card>
    </div>
  )
}

export default PropertyDetails