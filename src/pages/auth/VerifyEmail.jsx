import { useState } from 'react'
import { useLocation, useNavigate, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { useAuth } from '../../context/AuthContext'
import { Button, Input } from '../../components/ui'
import { Mail } from 'lucide-react'

const VerifyEmail = () => {
  const [loading, setLoading] = useState(false)
  const { verifyEmail } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const email = location.state?.email || ''

  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: { email }
  })

  const onSubmit = async (data) => {
    setLoading(true)
    try {
      await verifyEmail(data.email, data.token)
      navigate('/signin')
    } catch (error) {
      console.error('Verification error:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="flex justify-center">
            <div className="h-16 w-16 rounded-full bg-primary-100 flex items-center justify-center">
              <Mail className="h-8 w-8 text-primary-600" />
            </div>
          </div>
          <h2 className="mt-6 text-3xl font-bold text-gray-900">Verify your email</h2>
          <p className="mt-2 text-sm text-gray-600">
            We've sent a verification code to your email address
          </p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit(onSubmit)}>
          <div className="space-y-4">
            <Input
              label="Email address"
              type="email"
              placeholder="you@example.com"
              error={errors.email?.message}
              {...register('email', {
                required: 'Email is required'
              })}
            />

            <Input
              label="Verification Code"
              type="text"
              placeholder="Enter 6-digit code"
              error={errors.token?.message}
              {...register('token', {
                required: 'Verification code is required',
                minLength: {
                  value: 6,
                  message: 'Code must be 6 digits'
                },
                maxLength: {
                  value: 6,
                  message: 'Code must be 6 digits'
                }
              })}
            />
          </div>

          <div>
            <Button type="submit" loading={loading} className="w-full">
              Verify Email
            </Button>
          </div>

          <div className="text-center text-sm">
            <Link to="/signin" className="font-medium text-primary-500 hover:text-primary-600">
              Back to sign in
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}

export default VerifyEmail