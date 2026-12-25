import { supabase } from './supabase'

export const sendReceiptEmail = async (paymentId) => {
  const { data, error } = await supabase.functions.invoke('send-email', {
    body: {
      type: 'receipt',
      data: { paymentId }
    }
  })

  if (error) throw error

  return data
}

export const sendRentReminder = async () => {
  const { data, error } = await supabase.functions.invoke('send-rent-reminder', {
    body: {}
  })

  if (error) throw error

  return data
}