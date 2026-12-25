import { Building2, MapPin, Users } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Card, Badge } from './ui'
import { formatCurrency } from '../lib/format'

const PropertyCard = ({ property }) => {
  const navigate = useNavigate()
  
  const occupancyRate = property.total_units > 0 
    ? Math.round((property.occupied_units / property.total_units) * 100)
    : 0

  return (
    <Card 
      className="cursor-pointer hover:shadow-md transition-shadow"
      onClick={() => navigate(`/properties/${property.id}`)}
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center space-x-3">
          <div className="h-12 w-12 rounded-lg bg-primary-100 flex items-center justify-center">
            <Building2 className="h-6 w-6 text-primary-600" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">{property.name}</h3>
            <div className="flex items-center text-sm text-gray-500">
              <MapPin className="h-4 w-4 mr-1" />
              {property.city}, {property.state}
            </div>
          </div>
        </div>
        <Badge variant={occupancyRate >= 80 ? 'success' : occupancyRate >= 50 ? 'warning' : 'error'}>
          {occupancyRate}% Occupied
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-4 pt-4 border-t">
        <div>
          <p className="text-sm text-gray-500">Total Units</p>
          <p className="text-lg font-semibold text-gray-900">{property.total_units}</p>
        </div>
        <div>
          <p className="text-sm text-gray-500">Monthly Revenue</p>
          <p className="text-lg font-semibold text-gray-900">
            {formatCurrency(property.monthly_revenue || 0)}
          </p>
        </div>
      </div>
    </Card>
  )
}

export default PropertyCard