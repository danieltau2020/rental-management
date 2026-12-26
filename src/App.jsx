import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from './context/AuthContext'
import { SettingsProvider } from './context/SettingsContext'
import ProtectedRoute from './components/ProtectedRoute'
import Layout from './components/Layout'

// Auth pages
import SignIn from './pages/auth/SignIn'
import SignUp from './pages/auth/SignUp'
import VerifyEmail from './pages/auth/VerifyEmail'
import ForgotPassword from './pages/auth/ForgotPassword'
import ResetPassword from './pages/auth/ResetPassword'
import AuthCallback from './pages/auth/AuthCallback'
import ChangePassword from './pages/auth/ChangePassword'

// Main pages
import Dashboard from './pages/dashboard/Dashboard'
import PropertyList from './pages/properties/PropertyList'
import PropertyDetails from './pages/properties/PropertyDetails'
import TenantList from './pages/tenants/TenantList'
import TenantDetails from './pages/tenants/TenantDetails'
import PaymentList from './pages/payments/PaymentList'
import PaymentDetails from './pages/payments/PaymentDetails'
import EditPayment from './pages/payments/EditPayment'
import RecordPayment from './pages/payments/RecordPayment'
import RequestList from './pages/maintenance/RequestList'
import RequestDetails from './pages/maintenance/RequestDetails'
import Settings from './pages/settings/Settings'
import Users from './pages/settings/Users'
import InvoiceList from './pages/invoices/InvoiceList'

function App() {
  return (
    <AuthProvider>
      <SettingsProvider>
        <Router>
          <Toaster position="top-right" />
          <Routes>
            {/* Public routes */}
            <Route path="/signin" element={<SignIn />} />
            <Route path="/signup" element={<SignUp />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/change-password" element={<ChangePassword />} />
            
            {/* Protected routes - all nested inside Layout */}
            <Route path="/" element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />
              
              {/* Properties */}
              <Route path="properties" element={
                <ProtectedRoute allowedRoles={['admin', 'property_manager', 'staff']}>
                  <PropertyList />
                </ProtectedRoute>
              } />
              <Route path="properties/:id" element={
                <ProtectedRoute allowedRoles={['admin', 'property_manager', 'staff', 'tenant']}>
                  <PropertyDetails />
                </ProtectedRoute>
              } />
              
              {/* Tenants */}
              <Route path="tenants" element={
                <ProtectedRoute allowedRoles={['admin', 'property_manager', 'staff']}>
                  <TenantList />
                </ProtectedRoute>
              } />
              <Route path="tenants/:id" element={
                <ProtectedRoute allowedRoles={['admin', 'property_manager', 'staff', 'tenant']}>
                  <TenantDetails />
                </ProtectedRoute>
              } />
              
              {/* Payments */}
              <Route path="payments" element={
                <ProtectedRoute allowedRoles={['admin', 'property_manager', 'staff', 'tenant']}>
                  <PaymentList />
                </ProtectedRoute>
              } />
              <Route path="payments/record" element={
                <ProtectedRoute allowedRoles={['admin', 'property_manager', 'staff']}>
                  <RecordPayment />
                </ProtectedRoute>
              } />
              <Route path="payments/:id" element={
                <ProtectedRoute allowedRoles={['admin', 'property_manager', 'staff', 'tenant']}>
                  <PaymentDetails />
                </ProtectedRoute>
              } />
              <Route path="payments/:id/edit" element={
                <ProtectedRoute allowedRoles={['admin', 'property_manager', 'staff']}>
                  <EditPayment />
                </ProtectedRoute>
              } />
              
              {/* Maintenance */}
              <Route path="maintenance" element={
                <ProtectedRoute allowedRoles={['admin', 'property_manager', 'staff', 'tenant']}>
                  <RequestList />
                </ProtectedRoute>
              } />
              <Route path="maintenance/:id" element={
                <ProtectedRoute allowedRoles={['admin', 'property_manager', 'staff', 'tenant']}>
                  <RequestDetails />
                </ProtectedRoute>
              } />

              {/* Invoices */}
              <Route path="invoices" element={
                <ProtectedRoute allowedRoles={['admin', 'property_manager']}>
                  <InvoiceList />
                </ProtectedRoute>
              } />
              
              {/* Settings */}
              <Route path="settings" element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <Settings />
                </ProtectedRoute>
              } />
              <Route path="settings/users" element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <Users />
                </ProtectedRoute>
              } />
            </Route>
            
            {/* Catch all */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Router>
      </SettingsProvider>
    </AuthProvider>
  )
}

export default App