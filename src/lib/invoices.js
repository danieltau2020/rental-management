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