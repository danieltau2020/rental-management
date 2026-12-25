import { createContext, useContext, useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'

const AuthContext = createContext({})

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [mustChangePassword, setMustChangePassword] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session?.user) {
        checkPasswordChange(session.user)
      } else {
        setLoading(false)
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        setUser(session?.user ?? null)
        if (session?.user) {
          checkPasswordChange(session.user)
        } else {
          setProfile(null)
          setMustChangePassword(false)
          setLoading(false)
        }
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  const checkPasswordChange = async (currentUser) => {
    const mustChange = currentUser.user_metadata?.must_change_password === true
    setMustChangePassword(mustChange)

    if (!mustChange) {
      await fetchProfile(currentUser.id, currentUser)
    } else {
      setLoading(false)
    }
  }

  const fetchProfile = async (userId, currentUser = null) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single()

      if (error && error.code !== 'PGRST116') throw error

      if (data) {
        if (!data.is_active) {
          await supabase.auth.signOut()
          toast.error('Your account has been disabled. Contact your administrator.')
          setProfile(null)
          setUser(null)
          return
        }
        setProfile(data)
      } else {
        const fallbackName = currentUser?.user_metadata?.full_name || currentUser?.email?.split('@')[0] || 'User'
        const { data: newProfile, error: insertError } = await supabase
          .from('profiles')
          .insert([{ id: userId, role: 'admin', full_name: fallbackName }])
          .select().single()
        if (insertError) throw insertError
        setProfile(newProfile)
      }
    } catch (error) {
      console.error('Error fetching profile:', error)
      toast.error('Failed to load profile')
    } finally {
      setLoading(false)
    }
  }

  const updatePasswordAndClearFlag = async (newPassword) => {
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error

      // Clear the must_change_password flag
      const { error: metaError } = await supabase.auth.updateUser({
        data: { must_change_password: false }
      })
      if (metaError) console.warn('Could not clear metadata flag:', metaError)

      setMustChangePassword(false)
      await fetchProfile(user.id, user)
      toast.success('Password updated successfully')
    } catch (error) {
      toast.error(error.message || 'Failed to update password')
      throw error
    }
  }

  const signIn = async (email, password) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      toast.success('Signed in successfully')
      return data
    } catch (error) {
      toast.error(error.message || 'Failed to sign in')
      throw error
    }
  }

  const signUp = async (email, password, fullName, phone) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName, phone },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      })
      if (error) throw error

      if (data.session) {
        // Email confirmation is OFF -> user is already signed in
        toast.success('Account created!')
      } else {
        // Email confirmation is ON -> they must verify
        toast.success('Account created! Please check your email to verify.')
      }
      return data
    } catch (error) {
      toast.error(error.message || 'Failed to create account')
      throw error
    }
  }

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      setUser(null); setProfile(null); setMustChangePassword(false)
      toast.success('Signed out successfully')
    } catch (error) {
      toast.error(error.message || 'Failed to sign out')
      throw error
    }
  }

  const resetPassword = async (email) => {
    try {
      const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`
      })
      if (error) throw error
      toast.success('Password reset email sent')
      return data
    } catch (error) {
      toast.error(error.message || 'Failed to send reset email')
      throw error
    }
  }

  const updateProfile = async (updates) => {
    try {
      const { data, error } = await supabase.from('profiles').update(updates).eq('id', user.id).select().single()
      if (error) throw error
      setProfile(data)
      toast.success('Profile updated successfully')
      return data
    } catch (error) {
      toast.error(error.message || 'Failed to update profile')
      throw error
    }
  }

  const value = {
    user, profile, loading, mustChangePassword,
    signIn, signUp, signOut, resetPassword, updateProfile, updatePasswordAndClearFlag,
    refreshProfile: () => fetchProfile(user?.id, user),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}