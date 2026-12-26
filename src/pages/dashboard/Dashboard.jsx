import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { fetchOutstandingForTenant } from '../../lib/invoices'
import { Card, Badge, Spinner, Button } from '../../components/ui'
import { formatCurrency, formatDate } from '../../lib/format'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts'
import {
  DollarSign,
  Building2,
  Users,
  Wrench,
  TrendingUp,
  AlertCircle,
  Home,
  CreditCard,
  FileText,
  Plus
} from 'lucide-react'
import LeaseTimeline from '../../components/LeaseTimeline'

const Dashboard = () => {
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({
    totalRevenue: 0,
    occupancyRate: 0,
    totalProperties: 0,
    totalTenants: 0,
    pendingMaintenance: 0
  })
  const [revenueData, setRevenueData] = useState([])
  const [occupancyData, setOccupancyData] = useState([])
  const [recentPayments, setRecentPayments] = useState([])
  const [recentMaintenance, setRecentMaintenance] = useState([])
  const [myLease, setMyLease] = useState(null)
  const [myPayments, setMyPayments] = useState([])
  const [myMaintenance, setMyMaintenance] = useState([])
  const [outstanding, setOutstanding] = useState({ rows: [], balance: 0, overdueCount: 0 })
  const { profile } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (profile?.role === 'tenant') {
      fetchTenantDashboard()
    } else {
      fetchAdminDashboard()
    }
  }, [profile])

  const fetchAdminDashboard = async () => {
    try {
      setLoading(true)

      const { data: properties, error: propertiesError } = await supabase
        .from('property_stats')
        .select('*')
      if (propertiesError) throw propertiesError

      const totalProperties = properties?.length || 0
      const totalUnits = properties?.reduce((sum, p) => sum + p.total_units, 0) || 0
      const occupiedUnits = properties?.reduce((sum, p) => sum + p.occupied_units, 0) || 0
      const occupancyRate = totalUnits > 0 ? Math.round((occupiedUnits / totalUnits) * 100) : 0

      const { count: tenantsCount, error: tenantsError } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'tenant')
      if (tenantsError) throw tenantsError

      const { count: pendingMaintenance, error: maintenanceError } = await supabase
        .from('maintenance_requests')
        .select('*', { count: 'exact', head: true })
        .in('status', ['pending', 'in_progress'])
      if (maintenanceError) throw maintenanceError

      const { data: payments, error: paymentsError } = await supabase
        .from('payments')
        .select(`
          *,
          lease:leases(
            tenant:profiles!tenant_id(full_name),
            unit:units(unit_number, property:properties(name))
          )
        `)
        .order('payment_date', { ascending: false })
        .limit(5)
      if (paymentsError) throw paymentsError

      const { data: maintenance, error: recentMaintenanceError } = await supabase
        .from('maintenance_requests')
        .select(`*, unit:units(unit_number, property:properties(name))`)
        .order('created_at', { ascending: false })
        .limit(5)
      if (recentMaintenanceError) throw recentMaintenanceError

      const sixMonthsAgo = new Date()
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6)

      const { data: allPayments, error: allPaymentsError } = await supabase
        .from('payments')
        .select('amount, payment_date')
        .gte('payment_date', sixMonthsAgo.toISOString().split('T')[0])
        .eq('status', 'completed')
      if (allPaymentsError) throw allPaymentsError

      const totalRevenue = allPayments?.reduce((sum, p) => sum + parseFloat(p.amount), 0) || 0

      // ✅ Updated: Group by YYYY-MM and sort chronologically
      const revenueByMonth = {}
      allPayments?.forEach(payment => {
        const d = new Date(payment.payment_date)
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
        revenueByMonth[key] = (revenueByMonth[key] || 0) + parseFloat(payment.amount)
      })

      const revenueChartData = Object.entries(revenueByMonth)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, amount]) => {
          const [y, m] = key.split('-')
          const label = new Date(parseInt(y), parseInt(m) - 1, 1)
            .toLocaleString('default', { month: 'short' }) + " '" + y.slice(2)
          return { month: label, revenue: amount }
        })

      const occupancyChartData = properties?.map(p => ({
        name: p.name,
        occupied: p.occupied_units,
        available: p.total_units - p.occupied_units
      })) || []

      setStats({ totalRevenue, occupancyRate, totalProperties, totalTenants: tenantsCount || 0, pendingMaintenance: pendingMaintenance || 0 })
      setRevenueData(revenueChartData)
      setOccupancyData(occupancyChartData)
      setRecentPayments(payments || [])
      setRecentMaintenance(maintenance || [])
    } catch (error) {
      console.error('Error fetching dashboard data:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchTenantDashboard = async () => {
    try {
      setLoading(true)

      const { data: leases, error: leasesError } = await supabase
        .from('leases')
        .select(`
          *,
          unit:units(
            *,
            property:properties(name, address, city, state)
          )
        `)
        .eq('tenant_id', profile.id)
        .eq('status', 'active')
        .maybeSingle()
      if (leasesError && leasesError.code !== 'PGRST116') throw leasesError
      setMyLease(leases || null)

      if (leases) {
        const { data: payments, error: paymentsError } = await supabase
          .from('payments')
          .select('*')
          .eq('lease_id', leases.id)
          .order('payment_date', { ascending: false })
          .limit(5)
        if (paymentsError) throw paymentsError
        setMyPayments(payments || [])
      }

      const { data: maintenance, error: maintenanceError } = await supabase
        .from('maintenance_requests')
        .select(`*, unit:units(unit_number, property:properties(name))`)
        .eq('tenant_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(5)
      if (maintenanceError) throw maintenanceError
      setMyMaintenance(maintenance || [])

      const { rows, balance, overdueCount } = await fetchOutstandingForTenant(profile.id)
      setOutstanding({ rows, balance, overdueCount })
    } catch (error) {
      console.error('Error fetching tenant dashboard:', error)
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

  // ==================== TENANT DASHBOARD ====================
  if (profile?.role === 'tenant') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-1">Welcome back, {profile?.full_name}</p>
        </div>

        {/* Outstanding Balance — always visible */}
        <Card className={outstanding.balance > 0 ? 'border-l-4 border-error-500' : 'border-l-4 border-success-500'}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Outstanding Balance</p>
              {outstanding.balance > 0 ? (
                <>
                  <p className="text-2xl font-bold text-error-600">{formatCurrency(outstanding.balance)}</p>
                  {outstanding.overdueCount > 0 && (
                    <p className="text-xs text-error-600 mt-1 flex items-center">
                      <AlertCircle className="h-3 w-3 mr-1" />
                      {outstanding.overdueCount} overdue month(s)
                    </p>
                  )}
                </>
              ) : (
                <p className="text-2xl font-bold text-success-600">All Paid Up ✓</p>
              )}
            </div>
          </div>
          {outstanding.rows.length > 0 ? (
            <div className="mt-3 pt-3 border-t space-y-1">
              {outstanding.rows.map(r => (
                <div key={r.id} className="flex justify-between text-sm">
                  <span className="text-gray-600">{r.period_month}</span>
                  <span className={r.computed_status === 'overdue' ? 'text-error-600 font-medium' : 'text-gray-900'}>
                    {formatCurrency(parseFloat(r.amount_due) - parseFloat(r.paid_amount) + parseFloat(r.computed_late_fee || 0))}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 pt-3 border-t text-sm text-success-600 text-center">No outstanding invoices</p>
          )}
        </Card>

        {/* My Lease */}
        {myLease ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <Home className="h-5 w-5 mr-2 text-primary-500" />
                My Current Lease
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-500">Property</span>
                  <span className="font-medium">{myLease.unit?.property?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Unit</span>
                  <span className="font-medium">{myLease.unit?.unit_number}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Monthly Rent</span>
                  <span className="font-semibold text-gray-900">{formatCurrency(myLease.monthly_rent)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Lease Period</span>
                  <span className="font-medium">
                    {formatDate(myLease.start_date)} - {formatDate(myLease.end_date)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Status</span>
                  <Badge variant="success">{myLease.status}</Badge>
                </div>
              </div>
            </Card>

            <LeaseTimeline lease={myLease} />
          </div>
        ) : (
          <Card>
            <div className="text-center py-8">
              <Home className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Active Lease</h3>
              <p className="text-gray-500">You don't have an active lease. Contact your property manager.</p>
            </div>
          </Card>
        )}

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/payments')}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2 flex items-center">
                  <CreditCard className="h-5 w-5 mr-2 text-success-500" />
                  My Payments
                </h3>
                <p className="text-sm text-gray-500">View your payment history</p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-success-100 flex items-center justify-center">
                <CreditCard className="h-6 w-6 text-success-600" />
              </div>
            </div>
            <div className="mt-4 pt-4 border-t">
              {myPayments.length > 0 ? (
                <div className="space-y-2">
                  {myPayments.slice(0, 3).map((payment) => (
                    <div key={payment.id} className="flex justify-between text-sm">
                      <span className="text-gray-500">{formatDate(payment.payment_date)}</span>
                      <span className="font-medium">{formatCurrency(payment.amount)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500 text-center">No payments yet</p>
              )}
            </div>
          </Card>

          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/maintenance')}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2 flex items-center">
                  <Wrench className="h-5 w-5 mr-2 text-warning-500" />
                  My Maintenance Requests
                </h3>
                <p className="text-sm text-gray-500">View and submit maintenance requests</p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-warning-100 flex items-center justify-center">
                <Wrench className="h-6 w-6 text-warning-600" />
              </div>
            </div>
            <div className="mt-4 pt-4 border-t">
              {myMaintenance.length > 0 ? (
                <div className="space-y-2">
                  {myMaintenance.slice(0, 3).map((request) => (
                    <div key={request.id} className="flex justify-between items-center text-sm">
                      <span className="text-gray-500 truncate">{request.title}</span>
                      <Badge variant={
                        request.status === 'pending' ? 'warning' :
                        request.status === 'in_progress' ? 'info' : 'success'
                      }>
                        {request.status.replace('_', ' ')}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500 text-center">No requests yet</p>
              )}
            </div>
          </Card>
        </div>

        <div className="flex justify-center">
          <Button onClick={() => navigate('/maintenance')} className="px-8">
            <Plus className="h-5 w-5 mr-2" />
            Submit Maintenance Request
          </Button>
        </div>
      </div>
    )
  }

  // ==================== ADMIN / MANAGER / STAFF DASHBOARD ====================
  const COLORS = ['#1d55f5', '#22c55e', '#f59e0b', '#ef4444']

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-1">Welcome back, {profile?.full_name}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/payments')}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Revenue</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {formatCurrency(stats.totalRevenue)}
              </p>
              <p className="text-xs text-success-600 mt-2 flex items-center">
                <TrendingUp className="h-3 w-3 mr-1" />
                Last 6 months
              </p>
            </div>
            <div className="h-12 w-12 rounded-lg bg-success-100 flex items-center justify-center">
              <DollarSign className="h-6 w-6 text-success-600" />
            </div>
          </div>
        </Card>

        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/properties')}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Occupancy Rate</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{stats.occupancyRate}%</p>
              <p className="text-xs text-gray-500 mt-2">
                {stats.totalProperties} {stats.totalProperties === 1 ? 'property' : 'properties'}
              </p>
            </div>
            <div className="h-12 w-12 rounded-lg bg-primary-100 flex items-center justify-center">
              <Building2 className="h-6 w-6 text-primary-600" />
            </div>
          </div>
        </Card>

        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/tenants')}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Tenants</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{stats.totalTenants}</p>
              <p className="text-xs text-gray-500 mt-2">Active leases</p>
            </div>
            <div className="h-12 w-12 rounded-lg bg-blue-100 flex items-center justify-center">
              <Users className="h-6 w-6 text-blue-600" />
            </div>
          </div>
        </Card>

        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/maintenance')}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Pending Maintenance</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{stats.pendingMaintenance}</p>
              <p className="text-xs text-warning-600 mt-2 flex items-center">
                <AlertCircle className="h-3 w-3 mr-1" />
                Requires attention
              </p>
            </div>
            <div className="h-12 w-12 rounded-lg bg-warning-100 flex items-center justify-center">
              <Wrench className="h-6 w-6 text-warning-600" />
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Revenue Overview</h3>
          {revenueData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={revenueData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip formatter={(value) => formatCurrency(value)} />
                <Bar dataKey="revenue" fill="#1d55f5" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[300px] flex items-center justify-center text-gray-500">
              No revenue data available
            </div>
          )}
        </Card>

        <Card>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Property Occupancy</h3>
          {occupancyData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={occupancyData}
                  cx="50%"
                  cy="50%"
                  labelLine={true}
                  label={({ name, percent }) => `${(percent * 100).toFixed(0)}%`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="occupied"
                >
                  {occupancyData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[300px] flex items-center justify-center text-gray-500">
              No occupancy data available
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Recent Payments</h3>
            <button
              onClick={() => navigate('/payments')}
              className="text-sm text-primary-500 hover:text-primary-600"
            >
              View all
            </button>
          </div>
          <div className="space-y-3">
            {recentPayments.length > 0 ? (
              recentPayments.map((payment) => (
                <div key={payment.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900">{payment.lease?.tenant?.full_name}</p>
                    <p className="text-sm text-gray-500">
                      {payment.lease?.unit?.property?.name} - Unit {payment.lease?.unit?.unit_number}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-900">{formatCurrency(payment.amount)}</p>
                    <p className="text-xs text-gray-500">{formatDate(payment.payment_date)}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-center text-gray-500 py-8">No recent payments</p>
            )}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Recent Maintenance</h3>
            <button
              onClick={() => navigate('/maintenance')}
              className="text-sm text-primary-500 hover:text-primary-600"
            >
              View all
            </button>
          </div>
          <div className="space-y-3">
            {recentMaintenance.length > 0 ? (
              recentMaintenance.map((request) => (
                <div key={request.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{request.title}</p>
                    <p className="text-sm text-gray-500">
                      {request.unit?.property?.name} - Unit {request.unit?.unit_number}
                    </p>
                  </div>
                  <Badge
                    variant={
                      request.status === 'pending' ? 'warning' :
                      request.status === 'in_progress' ? 'info' :
                      'success'
                    }
                  >
                    {request.status.replace('_', ' ')}
                  </Badge>
                </div>
              ))
            ) : (
              <p className="text-center text-gray-500 py-8">No maintenance requests</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}

export default Dashboard