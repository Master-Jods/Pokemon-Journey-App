import { createClient } from '@supabase/supabase-js'

export function openSupabase(environment = process.env) {
  const url = environment.CROWN_SUPABASE_URL
  const secret = environment.CROWN_SUPABASE_SERVICE_KEY
  if (!url && !secret) return null
  if (!url || !secret) throw new Error('Configure both CROWN_SUPABASE_URL and CROWN_SUPABASE_SERVICE_KEY.')
  const eventId = environment.CROWN_EVENT_ID || 'christmas-crown'
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(eventId)) throw new Error('Invalid CROWN_EVENT_ID.')
  const client = createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}})
  return {
    async load() {
      const {data,error}=await client.from('crown_event_state').select('revision,payload').eq('event_id',eventId).maybeSingle()
      if (error) throw new Error('Could not load Crown event state.', { cause:error })
      return data ?? {revision:0,payload:null}
    },
    async save(revision, snapshot) {
      const {data,error}=await client.rpc('crown_write_event',{p_event_id:eventId,p_expected:revision,p_payload:snapshot})
      if (error) throw new Error('Could not save Crown event state. Retry the action.', { cause:error })
      return data
    },
    watch(onRevision) {
      const channel=client.channel('crown-event:'+eventId).on('postgres_changes',{
        event:'*',schema:'public',table:'crown_event_revision',filter:`event_id=eq.${eventId}`,
      },({new:row})=>{ if(row?.revision) onRevision(row.revision) }).subscribe()
      return ()=>client.removeChannel(channel)
    },
  }
}
