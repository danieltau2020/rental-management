import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { useAuth } from '../../context/AuthContext'
import { Button, Input } from '../../components/ui'
import { Lock } from 'lucide-react'

const ChangePassword = () => {
  const [loading, setLoading] = useState(false)
  const { user, updatePasswordAndClearFlag } = useAuth()
  const navigate = useNavigate()

  const { register, handleSubmit, watch, formState: { errors } } = useForm()
  const password = watch('newPassword')

  useEffect(() => {
    if (!user) navigate('/signin')
  }, [user, navigate])

  const onSubmit = async (data) => {
    setLoading(true)
    try {
      await updatePasswordAndClearFlag(data.newPassword)
      navigate('/dashboard')
    } catch (error) {
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="flex justify-center">
            <div className="h-16 w-16 rounded-full bg-warning-100 flex items-center justify-center">
              <Lock className="h-8 w-8 text-warning-600" />
            </div>
          </div>
          <h2 className="mt-6 text-3xl font-bold text-gray-900">Change Your Password</h2>
          <p className="mt-2 text-sm text-gray-600">
            You're using a temporary password. Please set a new one to continue.
          </p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit(onSubmit)}>
          <div className="space-y-4">
            <Input
              label="New Password"
              type="password"
              placeholder="Enter new password"
              error={errors.newPassword?.message}
              {...register('newPassword', {
                required: 'Password is required',
                minLength: { value: 6, message: 'At least 6 characters' }
              })}
            />
            <Input
              label="Confirm New Password"
              type="password"
              placeholder="Confirm new password"
              error={errors.confirmPassword?.message}
              {...register('confirmPassword', {
                required: 'Please confirm your password',
                validate: v => v === password || 'Passwords do not match'
              })}
            />
          </div>

          <Button type="submit" loading={loading} className="w-full">
            Update Password
          </Button>
        </form>
      </div>
    </div>
  )
}

export default ChangePassword