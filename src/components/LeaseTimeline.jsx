import { format, parseISO, isBefore, isAfter } from 'date-fns'
import { Card } from './ui'

const LeaseTimeline = ({ lease }) => {
  const startDate = parseISO(lease.start_date)
  const endDate = parseISO(lease.end_date)
  const today = new Date()
  
  const totalDuration = endDate - startDate
  const elapsed = today - startDate
  const progress = Math.min(Math.max((elapsed / totalDuration) * 100, 0), 100)
  
  const isExpired = isBefore(endDate, today)
  const daysRemaining = Math.ceil((endDate - today) / (1000 * 60 * 60 * 24))

  return (
    <Card>
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Lease Timeline</h3>
      
      <div className="space-y-4">
        <div className="flex justify-between text-sm">
          <div>
            <p className="text-gray-500">Start Date</p>
            <p className="font-medium text-gray-900">{format(startDate, 'MMM d, yyyy')}</p>
          </div>
          <div className="text-right">
            <p className="text-gray-500">End Date</p>
            <p className="font-medium text-gray-900">{format(endDate, 'MMM d, yyyy')}</p>
          </div>
        </div>

        <div>
          <div className="flex justify-between text-sm mb-2">
            <span className="text-gray-500">Progress</span>
            <span className="font-medium text-gray-900">{Math.round(progress)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className={`h-2 rounded-full transition-all ${
                isExpired ? 'bg-error-500' : progress > 80 ? 'bg-warning-500' : 'bg-primary-500'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {!isExpired && (
          <div className="pt-4 border-t">
            <p className="text-sm text-gray-500">Days Remaining</p>
            <p className="text-2xl font-bold text-gray-900">{daysRemaining}</p>
          </div>
        )}

        {isExpired && (
          <div className="pt-4 border-t">
            <p className="text-sm font-medium text-error-600">Lease Expired</p>
          </div>
        )}
      </div>
    </Card>
  )
}

export default LeaseTimeline