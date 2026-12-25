import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { useSettings } from '../../context/SettingsContext'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import { 
  Card, 
  Button, 
  Input, 
  Spinner,
  Badge
} from '../../components/ui'
import { 
  Building2, 
  Mail, 
  Phone, 
  MapPin, 
  DollarSign, 
  Clock, 
  Upload, 
  Save, 
  Image as ImageIcon,
  AlertCircle,
  CheckCircle2,
  Users as UsersIcon
} from 'lucide-react'
import toast from 'react-hot-toast'

const Settings = () => {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [logoPreview, setLogoPreview] = useState(null)
  const { settings, updateSettings, refreshSettings } = useSettings()
  const { profile } = useAuth()

  const { 
    register, 
    handleSubmit, 
    reset, 
    setValue,
    formState: { errors, isDirty } 
  } = useForm()

  useEffect(() => {
    if (settings) {
      reset({
        company_name: settings.company_name || '',
        company_email: settings.company_email || '',
        company_phone: settings.company_phone || '',
        company_address: settings.company_address || '',
        company_logo_url: settings.company_logo_url || '',
        tax_rate: settings.tax_rate || 0,
        late_fee_percentage: settings.late_fee_percentage || 5,
        grace_period_days: settings.grace_period_days || 5,
        allow_public_signup: settings.allow_public_signup ?? true,
      })
      setLogoPreview(settings.company_logo_url)
      setLoading(false)
    }
  }, [settings, reset])

  const handleLogoUpload = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be less than 5MB')
      return
    }

    if (!file.type.startsWith('image/')) {
      toast.error('File must be an image')
      return
    }

    setUploading(true)
    try {
      const reader = new FileReader()
      reader.onloadend = () => setLogoPreview(reader.result)
      reader.readAsDataURL(file)

      const fileExt = file.name.split('.').pop()
      const fileName = `logo-${Date.now()}.${fileExt}`
      const filePath = `company-logos/${fileName}`

      const { error: uploadError } = await supabase.storage
        .from('company-logos')
        .upload(filePath, file, { upsert: true })

      if (uploadError) throw uploadError

      const { data: { publicUrl } } = supabase.storage
        .from('company-logos')
        .getPublicUrl(filePath)

      setValue('company_logo_url', publicUrl, { shouldDirty: true })
      toast.success('Logo uploaded successfully')
    } catch (error) {
      console.error('Error uploading logo:', error)
      toast.error('Failed to upload logo')
      setLogoPreview(settings?.company_logo_url || null)
    } finally {
      setUploading(false)
    }
  }

  const removeLogo = () => {
    setValue('company_logo_url', '', { shouldDirty: true })
    setLogoPreview(null)
  }

  const onSubmit = async (data) => {
    setSaving(true)
    try {
      await updateSettings({
        company_name: data.company_name,
        company_email: data.company_email,
        company_phone: data.company_phone,
        company_address: data.company_address,
        company_logo_url: data.company_logo_url,
        tax_rate: parseFloat(data.tax_rate) || 0,
        late_fee_percentage: parseFloat(data.late_fee_percentage) || 0,
        grace_period_days: parseInt(data.grace_period_days) || 0,
        allow_public_signup: data.allow_public_signup ?? true,
      })
      
      await refreshSettings()
      toast.success('Settings saved successfully')
    } catch (error) {
      console.error('Error saving settings:', error)
      toast.error('Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Spinner size="lg" />
      </div>
    )
  }

  if (profile?.role !== 'admin') {
    return (
      <div className="flex items-center justify-center h-96">
        <Card className="max-w-md text-center">
          <AlertCircle className="h-12 w-12 text-error-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Access Denied</h2>
          <p className="text-gray-600">You don't have permission to access settings.</p>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-600 mt-1">
          Manage your company information and application configuration
        </p>
      </div>

      <div className="bg-primary-50 border border-primary-200 rounded-lg p-4 flex items-start space-x-3">
        <CheckCircle2 className="h-5 w-5 text-primary-600 mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-sm font-medium text-primary-900">Admin Settings</p>
          <p className="text-sm text-primary-700 mt-1">
            These settings affect the entire application and will be visible to all users. 
            Changes to financial settings will impact future calculations.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Company Information */}
        <Card>
          <div className="flex items-center space-x-3 mb-6">
            <div className="h-10 w-10 rounded-lg bg-primary-100 flex items-center justify-center">
              <Building2 className="h-5 w-5 text-primary-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Company Information</h2>
              <p className="text-sm text-gray-500">Basic details about your company</p>
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Company Logo
              </label>
              <div className="flex items-start space-x-6">
                <div className="flex-shrink-0">
                  {logoPreview ? (
                    <div className="relative">
                      <img 
                        src={logoPreview} 
                        alt="Company Logo" 
                        className="h-24 w-24 object-contain rounded-lg border-2 border-gray-200 bg-white p-2"
                      />
                      <button
                        type="button"
                        onClick={removeLogo}
                        className="absolute -top-2 -right-2 h-6 w-6 bg-error-500 text-white rounded-full flex items-center justify-center hover:bg-error-600"
                        title="Remove logo"
                      >
                        ×
                      </button>
                    </div>
                  ) : (
                    <div className="h-24 w-24 rounded-lg border-2 border-dashed border-gray-300 flex items-center justify-center bg-gray-50">
                      <ImageIcon className="h-8 w-8 text-gray-400" />
                    </div>
                  )}
                </div>
                <div className="flex-1">
                  <label className="inline-flex items-center px-4 py-2 bg-white border border-gray-300 rounded-lg shadow-sm text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer transition-colors">
                    <Upload className="h-4 w-4 mr-2" />
                    {uploading ? 'Uploading...' : 'Upload Logo'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      disabled={uploading}
                      className="sr-only"
                    />
                  </label>
                  <p className="text-xs text-gray-500 mt-2">
                    PNG, JPG, or SVG. Max 5MB. Recommended size: 200x200px
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Company Name"
                placeholder="Your Company Name"
                error={errors.company_name?.message}
                {...register('company_name', { 
                  required: 'Company name is required',
                  minLength: { value: 2, message: 'Name must be at least 2 characters' }
                })}
              />

              <Input
                label="Company Email"
                type="email"
                placeholder="contact@yourcompany.com"
                error={errors.company_email?.message}
                {...register('company_email', {
                  required: 'Email is required',
                  pattern: {
                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                    message: 'Invalid email address'
                  }
                })}
              />

              <Input
                label="Company Phone"
                type="tel"
                placeholder="(555) 123-4567"
                error={errors.company_phone?.message}
                {...register('company_phone')}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <div className="flex items-center">
                  <MapPin className="h-4 w-4 mr-1 text-gray-400" />
                  Company Address
                </div>
              </label>
              <textarea
                rows={2}
                placeholder="123 Business St, City, State 12345"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all resize-none"
                {...register('company_address')}
              />
            </div>
          </div>
        </Card>

        {/* Financial Settings */}
        <Card>
          <div className="flex items-center space-x-3 mb-6">
            <div className="h-10 w-10 rounded-lg bg-success-100 flex items-center justify-center">
              <DollarSign className="h-5 w-5 text-success-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Financial Settings</h2>
              <p className="text-sm text-gray-500">Configure payment and fee calculations</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tax Rate (%)
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  placeholder="0.00"
                  className="w-full px-4 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all"
                  {...register('tax_rate', {
                    min: { value: 0, message: 'Must be 0 or greater' },
                    max: { value: 100, message: 'Cannot exceed 100%' }
                  })}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">%</span>
              </div>
              {errors.tax_rate && (
                <p className="mt-1 text-sm text-error-500">{errors.tax_rate.message}</p>
              )}
              <p className="text-xs text-gray-500 mt-1">
                Applied to rent calculations
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Late Fee Percentage (%)
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  placeholder="5.00"
                  className="w-full px-4 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all"
                  {...register('late_fee_percentage', {
                    min: { value: 0, message: 'Must be 0 or greater' },
                    max: { value: 100, message: 'Cannot exceed 100%' }
                  })}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">%</span>
              </div>
              {errors.late_fee_percentage && (
                <p className="mt-1 text-sm text-error-500">{errors.late_fee_percentage.message}</p>
              )}
              <p className="text-xs text-gray-500 mt-1">
                Charged on overdue rent
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Grace Period (Days)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  max="30"
                  placeholder="5"
                  className="w-full px-4 py-2 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all"
                  {...register('grace_period_days', {
                    min: { value: 0, message: 'Must be 0 or greater' },
                    max: { value: 30, message: 'Cannot exceed 30 days' }
                  })}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">days</span>
              </div>
              {errors.grace_period_days && (
                <p className="mt-1 text-sm text-error-500">{errors.grace_period_days.message}</p>
              )}
              <p className="text-xs text-gray-500 mt-1">
                Days before late fees apply
              </p>
            </div>
          </div>

          <div className="mt-6 bg-gray-50 rounded-lg p-4 border border-gray-200">
            <h4 className="text-sm font-medium text-gray-900 mb-2">Example Calculation</h4>
            <p className="text-sm text-gray-600">
              For a $1,000 monthly rent with current settings:
            </p>
            <ul className="mt-2 space-y-1 text-sm text-gray-600">
              <li className="flex items-center">
                <Clock className="h-3 w-3 mr-2 text-gray-400" />
                Tenant has <strong className="mx-1">{settings?.grace_period_days || 5} days</strong> after due date to pay without penalty
              </li>
              <li className="flex items-center">
                <DollarSign className="h-3 w-3 mr-2 text-gray-400" />
                After grace period, late fee of <strong className="mx-1">${((1000 * (settings?.late_fee_percentage || 5)) / 100).toFixed(2)}</strong> is applied
              </li>
              <li className="flex items-center">
                <DollarSign className="h-3 w-3 mr-2 text-gray-400" />
                Tax of <strong className="mx-1">${((1000 * (settings?.tax_rate || 0)) / 100).toFixed(2)}</strong> is added to invoices
              </li>
            </ul>
          </div>
        </Card>

        {/* Email Notification Settings Info */}
        <Card>
          <div className="flex items-center space-x-3 mb-4">
            <div className="h-10 w-10 rounded-lg bg-blue-100 flex items-center justify-center">
              <Mail className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Email Notifications</h2>
              <p className="text-sm text-gray-500">Automated emails are sent from this address</p>
            </div>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-start space-x-3">
              <AlertCircle className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-blue-900">
                <p className="font-medium mb-1">Email Configuration</p>
                <p className="mb-2">
                  Transactional emails (receipts, reminders, notifications) are sent via Resend Edge Functions.
                </p>
                <ul className="space-y-1 text-blue-800">
                  <li>• <strong>Receipt emails:</strong> Sent automatically when payments are recorded</li>
                  <li>• <strong>Rent reminders:</strong> Sent {settings?.grace_period_days || 5} days before due date</li>
                  <li>• <strong>From address:</strong> noreply@rentalmanagement.com (configured in Edge Functions)</li>
                </ul>
                <p className="mt-2 text-xs text-blue-700">
                  To customize the sender email, update the Edge Function configuration in Supabase.
                </p>
              </div>
            </div>
          </div>
        </Card>

        {/* Access Control - Public Signup Toggle */}
        <Card>
          <div className="flex items-center space-x-3 mb-4">
            <div className="h-10 w-10 rounded-lg bg-purple-100 flex items-center justify-center">
              <UsersIcon className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Access Control</h2>
              <p className="text-sm text-gray-500">Control who can create accounts</p>
            </div>
          </div>

          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
            <div>
              <p className="font-medium text-gray-900">Allow Public Sign Up</p>
              <p className="text-sm text-gray-500 mt-1">
                When disabled, the "Create Account" link is hidden from the sign-in screen. 
                Only admins can create user accounts via User Management.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input 
                type="checkbox" 
                className="sr-only peer"
                {...register('allow_public_signup')} 
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500"></div>
            </label>
          </div>

          <div className="mt-4 bg-purple-50 border border-purple-200 rounded-lg p-4">
            <div className="flex items-start space-x-3">
              <AlertCircle className="h-5 w-5 text-purple-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-purple-900">
                <p className="font-medium mb-1">How it works</p>
                <ul className="space-y-1 text-purple-800">
                  <li>• <strong>Enabled:</strong> Anyone can create an account from the sign-in page (first user becomes admin)</li>
                  <li>• <strong>Disabled:</strong> Only admins can create accounts via the User Management page</li>
                  <li>• Users created by admins receive a temporary password and must change it on first sign-in</li>
                </ul>
              </div>
            </div>
          </div>
        </Card>

        {/* Action Buttons */}
        <div className="flex items-center justify-between pt-4 border-t">
          <div className="text-sm text-gray-500">
            {isDirty ? (
              <span className="flex items-center text-warning-600">
                <AlertCircle className="h-4 w-4 mr-1" />
                You have unsaved changes
              </span>
            ) : (
              <span className="flex items-center text-success-600">
                <CheckCircle2 className="h-4 w-4 mr-1" />
                All changes saved
              </span>
            )}
          </div>
          <div className="flex space-x-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                reset({
                  company_name: settings.company_name || '',
                  company_email: settings.company_email || '',
                  company_phone: settings.company_phone || '',
                  company_address: settings.company_address || '',
                  company_logo_url: settings.company_logo_url || '',
                  tax_rate: settings.tax_rate || 0,
                  late_fee_percentage: settings.late_fee_percentage || 5,
                  grace_period_days: settings.grace_period_days || 5,
                  allow_public_signup: settings.allow_public_signup ?? true,
                })
                setLogoPreview(settings?.company_logo_url || null)
              }}
              disabled={!isDirty}
            >
              Reset
            </Button>
            <Button
              type="submit"
              loading={saving}
              disabled={!isDirty}
            >
              <Save className="h-4 w-4 mr-2" />
              Save Changes
            </Button>
          </div>
        </div>
      </form>
    </div>
  )
}

export default Settings