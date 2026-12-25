const fetchProfile = async (userId) => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()

    if (error && error.code !== 'PGRST116') throw error // PGRST116 = no rows found

    if (data) {
      setProfile(data)
    } else {
      // Profile doesn't exist, create a default one
      const { data: newProfile, error: insertError } = await supabase
        .from('profiles')
        .insert([{ 
          id: userId, 
          role: 'admin', // First user fallback
          full_name: user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User'
        }])
        .select()
        .single()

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