import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { Button, Input, Select, Card, Modal, Spinner, EmptyState, Badge, Table } from '../../components/ui'
import { Users as UsersIcon, Plus, Shield, ShieldOff, Trash2, Key, UserPlus, Edit } from 'lucide-react'
import { ROLE_LABELS } from '../../lib/constants'
import { formatDate } from '../../lib/format'
import toast from 'react-hot-toast'

const Users = () => {
  const [loading, setLoading] = useState(true)
  const [users, setUsers] = useState([])
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [resetModalOpen, setResetModalOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const { profile } = useAuth()

  const { register: registerCreate, handleSubmit: handleSubmitCreate, reset: resetCreate, formState: { errors: createErrors } } = useForm()
  const { register: registerEdit, handleSubmit: handleSubmitEdit, reset: resetEdit, formState: { errors: editErrors } } = useForm()
  const { register: registerReset, handleSubmit: handleSubmitReset, reset: resetReset, formState: { errors: resetErrors } } = useForm()

  useEffect(() => { fetchUsers() }, [])

  const fetchUsers = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('profiles')
        .select('id, role, full_name, phone, is_active, created_at, updated_at')
        .order('created_at', { ascending: false })

      if (error) throw error
      setUsers(data || [])
    } catch (error) {
      console.error(error)
      toast.error('Failed to load users')
    } finally {
      setLoading(false)
    }
  }

  const openCreate = () => { resetCreate(); setCreateModalOpen(true) }

  const onCreateSubmit = async (data) => {
    setSubmitting(true)
    try {
      const { data: result, error } = await supabase.functions.invoke('create-user', {
        body: { type: 'create', data }
      })
      if (error) throw new Error(error.message)
      if (result.error) throw new Error(result.error)

      toast.success(`User created. Temp password: ${data.password}`)
      setCreateModalOpen(false)
      resetCreate()
      fetchUsers()
    } catch (error) {
      console.error(error)
      toast.error(error.message || 'Failed to create user')
    } finally {
      setSubmitting(false)
    }
  }

  const openEdit = (user) => {
    setSelectedUser(user)
    resetEdit({
      full_name: user.full_name,
      phone: user.phone || '',
      role: user.role,
    })
    setEditModalOpen(true)
  }

  const onEditSubmit = async (data) => {
    setSubmitting(true)
    try {
      const { data: result, error } = await supabase.functions.invoke('create-user', {
        body: { type: 'update', data: { user_id: selectedUser.id, ...data } }
      })
      if (error) throw new Error(error.message)
      if (result.error) throw new Error(result.error)

      toast.success('User updated')
      setEditModalOpen(false)
      resetEdit()
      fetchUsers()
    } catch (error) {
      console.error(error)
      toast.error(error.message || 'Failed to update user')
    } finally {
      setSubmitting(false)
    }
  }

  const openReset = (user) => {
    setSelectedUser(user)
    resetReset()
    setResetModalOpen(true)
  }

  const onResetSubmit = async (data) => {
    setSubmitting(true)
    try {
      const { data: result, error } = await supabase.functions.invoke('create-user', {
        body: { type: 'reset_password', data: { user_id: selectedUser.id, new_password: data.new_password } }
      })
      if (error) throw new Error(error.message)
      if (result.error) throw new Error(result.error)

      toast.success(`Password reset. New temp password: ${data.new_password}`)
      setResetModalOpen(false)
      resetReset()
    } catch (error) {
      console.error(error)
      toast.error(error.message || 'Failed to reset password')
    } finally {
      setSubmitting(false)
    }
  }

  const toggleActive = async (user) => {
    const action = user.is_active ? 'disable' : 'enable'
    if (!window.confirm(`Are you sure you want to ${action} ${user.full_name}?`)) return

    try {
      const { data: result, error } = await supabase.functions.invoke('create-user', {
        body: { type: 'toggle_active', data: { user_id: user.id, is_active: !user.is_active } }
      })
      if (error) throw new Error(error.message)
      if (result.error) throw new Error(result.error)

      toast.success(`User ${action}d`)
      fetchUsers()
    } catch (error) {
      console.error(error)
      toast.error(error.message || `Failed to ${action} user`)
    }
  }

  const deleteUser = async (user) => {
    if (!window.confirm(`Permanently delete ${user.full_name}? This cannot be undone.`)) return
    try {
      const { data: result, error } = await supabase.functions.invoke('create-user', {
        body: { type: 'delete', data: { user_id: user.id } }
      })
      if (error) throw new Error(error.message)
      if (result.error) throw new Error(result.error)

      toast.success('User deleted')
      fetchUsers()
    } catch (error) {
      console.error(error)
      toast.error(error.message || 'Failed to delete user')
    }
  }

  const columns = [
    {
      header: 'Name',
      cell: (row) => (
        <div className="flex items-center space-x-3">
          <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-semibold">
            {row.full_name?.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="font-medium text-gray-900">{row.full_name}</div>
            <div className="text-sm text-gray-500">{row.id.slice(0, 8)}...</div>
          </div>
        </div>
      )
    },
    {
      header: 'Role',
      cell: (row) => <Badge variant={row.role === 'admin' ? 'info' : 'default'}>{ROLE_LABELS[row.role]}</Badge>
    },
    {
      header: 'Phone',
      cell: (row) => row.phone || '-'
    },
    {
      header: 'Status',
      cell: (row) => row.is_active ? <Badge variant="success">Active</Badge> : <Badge variant="error">Disabled</Badge>
    },
    {
      header: 'Created',
      cell: (row) => formatDate(row.created_at)
    },
    {
      header: 'Actions',
      cell: (row) => (
        <div className="flex space-x-2">
          {row.id !== profile?.id && (
            <>
              <button onClick={() => openEdit(row)} className="text-gray-400 hover:text-primary-500" title="Edit">
                <Edit className="h-4 w-4" />
              </button>
              <button onClick={() => toggleActive(row)} className="text-gray-400 hover:text-primary-500" title={row.is_active ? 'Disable' : 'Enable'}>
                {row.is_active ? <ShieldOff className="h-4 w-4" /> : <Shield className="h-4 w-4" />}
              </button>
              <button onClick={() => openReset(row)} className="text-gray-400 hover:text-warning-600" title="Reset password">
                <Key className="h-4 w-4" />
              </button>
              <button onClick={() => deleteUser(row)} className="text-gray-400 hover:text-error-500" title="Delete">
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      )
    }
  ]

  if (loading) return <div className="flex items-center justify-center h-96"><Spinner size="lg" /></div>

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">User Management</h1>
          <p className="text-gray-600 mt-1">Create and manage user accounts</p>
        </div>
        <Button onClick={openCreate}>
          <UserPlus className="h-5 w-5 mr-2" /> Create User
        </Button>
      </div>

      <Card>
        <Table columns={columns} data={users} emptyMessage="No users found" />
      </Card>

      {/* Create User Modal */}
      <Modal isOpen={createModalOpen} onClose={() => setCreateModalOpen(false)} title="Create New User" size="md">
        <form onSubmit={handleSubmitCreate(onCreateSubmit)} className="space-y-4">
          <Input label="Full Name" placeholder="John Doe" error={createErrors.full_name?.message}
            {...registerCreate('full_name', { required: 'Required' })} />
          <Input label="Email" type="email" placeholder="john@example.com" error={createErrors.email?.message}
            {...registerCreate('email', { required: 'Required', pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Invalid email' } })} />
          <Input label="Phone" placeholder="(555) 123-4567" {...registerCreate('phone')} />
          <Select label="Role" error={createErrors.role?.message}
            {...registerCreate('role', { required: 'Required' })}>
            <option value="">Select role</option>
            <option value="admin">Administrator</option>
            <option value="property_manager">Property Manager</option>
            <option value="staff">Staff</option>
            <option value="tenant">Tenant</option>
          </Select>
          <Input label="Temporary Password" type="text" placeholder="Give them a temp password" error={createErrors.password?.message}
            {...registerCreate('password', { required: 'Required', minLength: { value: 6, message: 'At least 6 characters' } })} />
          <div className="bg-warning-50 border border-warning-200 rounded-lg p-3 text-sm text-warning-800">
            The user will be forced to change this password on their first sign-in.
          </div>
          <div className="flex justify-end space-x-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setCreateModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Create User</Button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal isOpen={editModalOpen} onClose={() => setEditModalOpen(false)} title={`Edit User: ${selectedUser?.full_name}`} size="md">
        <form onSubmit={handleSubmitEdit(onEditSubmit)} className="space-y-4">
          <Input label="Full Name" placeholder="John Doe" error={editErrors.full_name?.message}
            {...registerEdit('full_name', { required: 'Required' })} />
          <Input label="Phone" placeholder="(555) 123-4567" {...registerEdit('phone')} />
          <Select label="Role" error={editErrors.role?.message}
            {...registerEdit('role', { required: 'Required' })}>
            <option value="">Select role</option>
            <option value="admin">Administrator</option>
            <option value="property_manager">Property Manager</option>
            <option value="staff">Staff</option>
            <option value="tenant">Tenant</option>
          </Select>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
            Email cannot be changed after creation.
          </div>
          <div className="flex justify-end space-x-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setEditModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Update User</Button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal isOpen={resetModalOpen} onClose={() => setResetModalOpen(false)} title={`Reset Password: ${selectedUser?.full_name}`} size="sm">
        <form onSubmit={handleSubmitReset(onResetSubmit)} className="space-y-4">
          <Input label="New Temporary Password" type="text" placeholder="Enter new temp password" error={resetErrors.new_password?.message}
            {...registerReset('new_password', { required: 'Required', minLength: { value: 6, message: 'At least 6 characters' } })} />
          <div className="bg-warning-50 border border-warning-200 rounded-lg p-3 text-sm text-warning-800">
            User will be forced to change this on next sign-in.
          </div>
          <div className="flex justify-end space-x-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setResetModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Reset Password</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default Users