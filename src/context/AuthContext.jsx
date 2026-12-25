import { createContext, useContext, useState, useEffect, useRef } from 'react'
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
  const signingInRef = useRef(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session?.user) {
        // On a hard refresh, we DO want a disabled message here
        fetchProfile(session.user.id, session.user, { toastDisabled: true })
      } else {
        setLoading(false)
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        setUser(session?.user ?? null)
        if (session?.user) {
          // During an explicit sign-in, signIn() owns the messaging → stay silent
          await fetchProfile(session.user.id, session.user, { toastDisabled: false })
        } else {
          setProfile(null)
          setMustChangePassword(false)
          setLoading(false)
        }
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  const fetchProfile = async (userId, currentUser = null, { toastDisabled = false } = {}) => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single()

      if (error && error.code !== 'PGRST116') throw error

      if (data) {
        // --- DISABLED GUARD (runs before anything renders) ---
        if (data.is_active === false) {
          await supabase.auth.signOut()
          setProfile(null)
          setMustChangePassword(false)
          if (toastDisabled) {
            toast.error('Your account has been disabled. Contact your administrator.')
          }
          return
        }
        setProfile(data)
        setMustChangePassword(currentUser?.user_metadata?.must_change_password === true)
      } else {
        // Profile row missing (e.g. trigger didn't fire) → create admin fallback
        const fallbackName =
          currentUser?.user_metadata?.full_name ||
          currentUser?.user_metadata?.name ||
          currentUser?.email?.split('@')[0] ||
          'User'
        const { data: newProfile, error: insertError } = await supabase
          .from('profiles')
          .insert([{ id: userId, role: 'admin', full_name: fallbackName }])
          .select()
          .single()
        if (insertError) throw insertError
        setProfile(newProfile)
        setMustChangePassword(false)
      }
    } catch (error) {
      console.error('Error fetching profile:', error)
      toast.error('Failed to load profile')
    } finally {
      setLoading(false)
    }
  }

  const signIn = async (email, password) => {
    signingInRef.current = true
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error

      // ✅ Validate active status BEFORE showing success / navigating
      const { data: prof, error: profErr } = await supabase
        .from('profiles')
        .select('is_active')
        .eq('id', data.user.id)
        .maybeSingle()
      if (profErr) throw profErr

      if (!prof || prof.is_active === false) {
        await supabase.auth.signOut()
        throw new Error('Your account has been disabled. Contact your administrator.')
      }

      toast.success('Signed in successfully')
      return data
    } catch (error) {
      // Single, accurate message — no "success" toast ever fires for a disabled account
      if (error.message === 'Your account has been disabled. Contact your administrator.') {
        toast.error(error.message)
      } else {
        toast.error(error.message || 'Failed to sign in')
      }
      throw error
    } finally {
      signingInRef.current = false
    }
  }

  const signInWithGoogle = async () => {
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      })
      if (error) throw error
      return data
    } catch (error) {
      toast.error(error.message || 'Failed to sign in with Google')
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
      if (data.session) toast.success('Account created!')
      else toast.success('Account created! Please check your email to verify.')
      return data
    } catch (error) {
      toast.error(error.message || 'Failed to create account')
      throw error
    }
  }

  const verifyEmail = async (email, token) => {
    try {
      const { data, error } = await supabase.auth.verifyOtp({ email, token, type: 'signup' })
      if (error) throw error
      toast.success('Email verified successfully')
      return data
    } catch (error) {
      toast.error(error.message || 'Failed to verify email')
      throw error
    }
  }

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      setUser(null)
      setProfile(null)
      setMustChangePassword(false)
      toast.success('Signed out successfully')
    } catch (error) {
      toast.error(error.message || 'Failed to sign out')
      throw error
    }
  }

  const resetPassword = async (email) => {
    try {
      const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })
      if (error) throw error
      toast.success('Password reset email sent')
      return data
    } catch (error) {
      toast.error(error.message || 'Failed to send reset email')
      throw error
    }
  }

  const updatePasswordAndClearFlag = async (newPassword) => {
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error
      await supabase.auth.updateUser({ data: { must_change_password: false } })
      setMustChangePassword(false)
      await fetchProfile(user.id, user, { toastDisabled: false })
      toast.success('Password updated successfully')
    } catch (error) {
      toast.error(error.message || 'Failed to update password')
      throw error
    }
  }

  const updateProfile = async (updates) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', user.id)
        .select()
        .single()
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
    user,
    profile,
    loading,
    mustChangePassword,
    signIn,
    signInWithGoogle,
    signUp,
    verifyEmail,
    signOut,
    resetPassword,
    updatePasswordAndClearFlag,
    updateProfile,
    refreshProfile: () => fetchProfile(user?.id, user, { toastDisabled: false }),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}