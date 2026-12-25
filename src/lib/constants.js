export const USER_ROLES = {
  ADMIN: 'admin',
  PROPERTY_MANAGER: 'property_manager',
  STAFF: 'staff',
  TENANT: 'tenant'
}

export const ROLE_LABELS = {
  admin: 'Administrator',
  property_manager: 'Property Manager',
  staff: 'Staff',
  tenant: 'Tenant'
}

export const LEASE_STATUS = {
  ACTIVE: 'active',
  EXPIRED: 'expired',
  TERMINATED: 'terminated',
  PENDING: 'pending'
}

export const LEASE_STATUS_LABELS = {
  active: 'Active',
  expired: 'Expired',
  terminated: 'Terminated',
  pending: 'Pending'
}

export const PAYMENT_STATUS = {
  PENDING: 'pending',
  COMPLETED: 'completed',
  FAILED: 'failed',
  REFUNDED: 'refunded'
}

export const PAYMENT_STATUS_LABELS = {
  pending: 'Pending',
  completed: 'Completed',
  failed: 'Failed',
  refunded: 'Refunded'
}

export const MAINTENANCE_STATUS = {
  PENDING: 'pending',
  IN_PROGRESS: 'in_progress',
  RESOLVED: 'resolved',
  CANCELLED: 'cancelled'
}

export const MAINTENANCE_STATUS_LABELS = {
  pending: 'Pending',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  cancelled: 'Cancelled'
}

export const PRIORITY_LEVELS = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  URGENT: 'urgent'
}

export const PRIORITY_LABELS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent'
}

export const PROPERTY_TYPES = [
  'apartment',
  'condo',
  'house',
  'townhouse',
  'commercial',
  'mixed-use'
]

export const PAYMENT_METHODS = [
  'cash',
  'check',
  'bank_transfer',
  'credit_card',
  'debit_card',
  'online_payment'
]

export const MAINTENANCE_CATEGORIES = [
  'plumbing',
  'electrical',
  'hvac',
  'appliance',
  'structural',
  'pest_control',
  'landscaping',
  'other'
]