import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { Spinner } from '../../components/ui'
import toast from 'react-hot-toast'

const AuthCallback = () => {
  const navigate = useNavigate()

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        const { data, error } = await supabase.auth.getSession()
        if (error) throw error

        if (data.session) {
          const mustChange = data.session.user.user_metadata?.must_change_password
          if (mustChange) {
            navigate('/change-password', { replace: true })
          } else {
            toast.success('Successfully signed in')
            navigate('/dashboard', { replace: true })
          }
        } else {
          throw new Error('No session found')
        }
      } catch (error) {
        console.error(error)
        toast.error('Authentication failed')
        navigate('/signin', { replace: true })
      }
    }
    handleAuthCallback()
  }, [navigate])

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <Spinner size="lg" />
        <p className="mt-4 text-gray-600">Completing sign in...</p>
      </div>
    </div>
  )
}

export default AuthCallback