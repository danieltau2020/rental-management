import { supabase } from './supabase'

// Outstanding balance + overdue months for a tenant (uses the live view)
export async function fetchOutstandingForTenant(tenantId) {
  const { data, error } = await supabase
    .from('invoice_view')
    .select('id, lease_id, period_month, period_start, period_end, amount_due, due_date, paid_amount, computed_status, computed_late_fee')
    .eq('tenant_id', tenantId)
    .in('computed_status', ['unpaid', 'partial', 'overdue'])
    .order('due_date', { ascending: true })
  if (error) throw error
  const rows = data || []
  const balance = rows.reduce((s, r) => s + (parseFloat(r.amount_due) - parseFloat(r.paid_amount)) + parseFloat(r.computed_late_fee || 0), 0)
  const overdueCount = rows.filter(r => r.computed_status === 'overdue').length
  return { rows, balance, overdueCount }
}

// Open invoices for a lease (for the Record Payment picker)
export async function fetchOpenInvoicesForLease(leaseId) {
  const { data, error } = await supabase
    .from('invoice_view')
    .select('id, period_month, period_start, period_end, amount_due, paid_amount, computed_status, computed_late_fee')
    .eq('lease_id', leaseId)
    .in('computed_status', ['unpaid', 'partial', 'overdue'])
    .order('due_date', { ascending: true })
  if (error) throw error
  return data || []
}

// Force (re)generate invoices for a lease — useful if you edit lease dates
export async function generateInvoices(leaseId) {
  const { error } = await supabase.rpc('generate_lease_invoices', { p_lease_id: leaseId })
  if (error) throw error
}

// Generate next reference number for a given payment date
// Format: RCPT-YYYY-MM-NNN (e.g., RCPT-2026-12-001)
export async function generateNextReferenceNumber(paymentDate) {
  if (!paymentDate) return null
  
  const date = new Date(paymentDate)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const prefix = `RCPT-${year}-${month}-`
  
  // Count existing payments in the same month
  const { data: existingPayments, error } = await supabase
    .from('payments')
    .select('reference_number')
    .ilike('reference_number', `${prefix}%`)
  
  if (error) {
    console.error('Failed to generate reference number:', error)
    return null
  }
  
  const count = existingPayments?.length || 0
  const nextNumber = String(count + 1).padStart(3, '0')
  
  return `${prefix}${nextNumber}`
}