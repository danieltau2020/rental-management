import { supabase } from './supabase'

export const fetchWithPagination = async (table, { page = 1, limit = 10, filters = {}, orderBy = 'created_at', ascending = false } = {}) => {
  const from = (page - 1) * limit
  const to = from + limit - 1

  let query = supabase
    .from(table)
    .select('*', { count: 'exact' })
    .range(from, to)
    .order(orderBy, { ascending })

  // Apply filters
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      if (typeof value === 'string' && value.includes(',')) {
        query = query.in(key, value.split(','))
      } else {
        query = query.eq(key, value)
      }
    }
  })

  const { data, error, count } = await query

  if (error) throw error

  return {
    data,
    total: count,
    page,
    totalPages: Math.ceil(count / limit)
  }
}

export const fetchWithRelations = async (table, relations, { filters = {}, orderBy = 'created_at', ascending = false } = {}) => {
  let query = supabase
    .from(table)
    .select(relations)
    .order(orderBy, { ascending })

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      query = query.eq(key, value)
    }
  })

  const { data, error } = await query

  if (error) throw error

  return data
}

export const insertRecord = async (table, data) => {
  const { data: record, error } = await supabase
    .from(table)
    .insert([data])
    .select()
    .single()

  if (error) throw error

  return record
}

export const updateRecord = async (table, id, data) => {
  const { data: record, error } = await supabase
    .from(table)
    .update(data)
    .eq('id', id)
    .select()
    .single()

  if (error) throw error

  return record
}

export const deleteRecord = async (table, id) => {
  const { error } = await supabase
    .from(table)
    .delete()
    .eq('id', id)

  if (error) throw error

  return true
}