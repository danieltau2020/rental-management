import { Link } from 'react-router-dom'
import { Building2, Mail } from 'lucide-react'

const ForgotPassword = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="flex justify-center">
            <div className="h-16 w-16 rounded-full bg-primary-100 flex items-center justify-center">
              <Mail className="h-8 w-8 text-primary-600" />
            </div>
          </div>
          <h2 className="mt-6 text-3xl font-bold text-gray-900">Forgot your password?</h2>
          <p className="mt-4 text-sm text-gray-600">
            For security reasons, password resets are managed by your administrator.
          </p>
          <p className="mt-2 text-sm text-gray-600">
            Please contact your system administrator to request a password reset. They will provide you with a temporary password to sign in with.
          </p>
        </div>

        <div className="bg-primary-50 border border-primary-200 rounded-lg p-6">
          <h3 className="text-lg font-medium text-primary-900 mb-2">What happens next?</h3>
          <ol className="text-sm text-primary-800 space-y-2 list-decimal list-inside">
            <li>Contact your administrator</li>
            <li>They'll reset your password to a temporary one</li>
            <li>Sign in with the temporary password</li>
            <li>You'll be prompted to set your own password</li>
          </ol>
        </div>

        <div className="text-center">
          <Link to="/signin" className="font-medium text-primary-500 hover:text-primary-600">
            ← Back to sign in
          </Link>
        </div>
      </div>
    </div>
  )
}

export default ForgotPassword