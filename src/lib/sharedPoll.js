import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const sharedPollConfigurationError = Boolean(supabaseUrl) !== Boolean(supabaseAnonKey)
  ? 'Set both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable the shared poll.'
  : ''
export const isSharedPollConfigured = Boolean(supabaseUrl && supabaseAnonKey)
export const supabase = isSharedPollConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null

function throwOnError(error) {
  if (error) throw new Error(error.message)
}

export async function connectAnonymousVisitor() {
  if (!supabase) throw new Error('Shared poll is not configured.')

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
  throwOnError(sessionError)
  if (sessionData.session) return

  const { error: signInError } = await supabase.auth.signInAnonymously()
  throwOnError(signInError)
}

export async function fetchSharedPoll() {
  if (!supabase) throw new Error('Shared poll is not configured.')

  const [candidateResult, shoutoutResult, voteResult] = await Promise.all([
    supabase
      .from('candidates')
      .select('id,name,title,party,country,initials,color,hype')
      .eq('is_approved', true)
      .order('hype', { ascending: false }),
    supabase
      .from('shoutouts')
      .select('id,candidate_id,text,created_at')
      .eq('is_approved', true)
      .order('created_at', { ascending: false }),
    supabase.rpc('my_vote_ids'),
  ])
  throwOnError(candidateResult.error)
  throwOnError(shoutoutResult.error)
  throwOnError(voteResult.error)

  return {
    candidates: candidateResult.data,
    shoutouts: shoutoutResult.data,
    votedCandidateIds: voteResult.data ?? [],
  }
}

export async function castSharedVote(candidateId) {
  const { data, error } = await supabase.rpc('cast_vote', {
    p_candidate_id: candidateId,
  })
  throwOnError(error)
  return data
}

export async function submitSharedCandidate({ name, party, country }) {
  const { data, error } = await supabase.rpc('submit_candidate', {
    p_name: name,
    p_party: party,
    p_country: country,
  })
  throwOnError(error)
  return data
}

export async function submitSharedShoutout({ candidateId, text }) {
  const { data, error } = await supabase.rpc('submit_shoutout', {
    p_candidate_id: candidateId,
    p_text: text,
  })
  throwOnError(error)
  return data
}
