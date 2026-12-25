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

  // Track which user's profile we've already loaded → dedupe + avoid re-spinner
  const loadedUserIdRef = useRef(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser(session.user)
        if (loadedUserIdRef.current !== session.user.id) {
          fetchProfile(session.user.id, session.user, { silent: false })
        } else {
          setLoading(false)
        }
      } else {
        setLoading(false)
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        // ---- Backgrounded-tab / token-refresh events ----
        if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
          setUser(session?.user ?? null)
          if (session?.user && loadedUserIdRef.current === session.user.id) {
            // Silent re-validation: catches a mid-session disable without a spinner
            fetchProfile(session.user.id, session.user, { silent: true })
          }
          return
        }

        // ---- Real sign-in / initial session ----
        if (session?.user) {
          setUser(session.user)
          if (loadedUserIdRef.current !== session.user.id) {
            fetchProfile(session.user.id, session.user, { silent: false })
          } else {
            setLoading(false)
          }
        } else {
          // Signed out
          setUser(null)
          setProfile(null)
          setMustChangePassword(false)
          loadedUserIdRef.current = null
          setLoading(false)
        }
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  const fetchProfile = async (userId, currentUser = null, { silent = false } = {}) => {
    if (!silent) setLoading(true)
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()

      if (error && error.code !== 'PGRST116') throw error

      if (data) {
        if (data.is_active === false) {
          await supabase.auth.signOut()
          setProfile(null)
          setMustChangePassword(false)
          loadedUserIdRef.current = null
          if (!silent) {
            toast.error('Your account has been disabled. Contact your administrator.')
          } else {
            toast.error('Your session was ended: account disabled.')
          }
          return
        }
        setProfile(data)
        setMustChangePassword(currentUser?.user_metadata?.must_change_password === true)
        loadedUserIdRef.current = userId
      } else {
        // Missing profile row → create admin fallback (first user / trigger miss)
        const fallbackName =
          currentUser?.user_metadata?.full_name ||
          currentUser?.user_metadata?.name ||
          currentUser?.email?.split('@')[0] ||
          'User'
        
        const { data: newProfile, error: insertError } = await supabase
          .from('profiles')
          .insert([{ 
            id: userId, 
            role: 'admin', 
            full_name: fallbackName,
            email: currentUser?.email, // ✅ Added: ensures email is populated in fallback
            is_active: true,
          }])
          .select()
          .single()
          
        if (insertError) throw insertError
        setProfile(newProfile)
        setMustChangePassword(false)
        loadedUserIdRef.current = userId
      }
    } catch (error) {
      console.error('Error fetching profile:', error)
      if (!silent) toast.error('Failed to load profile')
    } finally {
      if (!silent) setLoading(false)
    }
  }

  const signIn = async (email, password) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error

      // Validate active BEFORE success toast / navigation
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
      if (error.message === 'Your account has been disabled. Contact your administrator.') {
        toast.error(error.message)
      } else {
        toast.error(error.message || 'Failed to sign in')
      }
      throw error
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
      loadedUserIdRef.current = null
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
      await fetchProfile(user.id, user, { silent: false })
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
    refreshProfile: () => fetchProfile(user?.id, user, { silent: false }),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}