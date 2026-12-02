import { useEffect, useMemo, useState } from 'react'
import './App.css'
import { isSupabaseConfigured, supabase } from './lib/supabase'

const DISCLAIMER =
  'Unofficial public opinion & campaign publicity platform for entertainment and engagement only.'
const AVATAR_COLORS = ['green', 'red', 'blue', 'orange', 'purple', 'yellow']

function formatScore(score) {
  return new Intl.NumberFormat('en').format(score)
}

function App() {
  const [user, setUser] = useState(null)
  const [isAuthLoading, setIsAuthLoading] = useState(isSupabaseConfigured)
  const [isDataLoading, setIsDataLoading] = useState(isSupabaseConfigured)
  const [authMode, setAuthMode] = useState('signIn')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [dataError, setDataError] = useState('')
  const [candidates, setCandidates] = useState([])
  const [shoutouts, setShoutouts] = useState([])
  const [approvedShoutoutCount, setApprovedShoutoutCount] = useState(0)
  const [votedCandidateIds, setVotedCandidateIds] = useState(new Set())
  const [pendingCandidates, setPendingCandidates] = useState([])
  const [pendingShoutouts, setPendingShoutouts] = useState([])
  const [refreshKey, setRefreshKey] = useState(0)
  const [filter, setFilter] = useState('All')
  const [activeShoutout, setActiveShoutout] = useState(null)
  const [shoutoutText, setShoutoutText] = useState('')
  const [notice, setNotice] = useState('')
  const [isAddCandidateOpen, setIsAddCandidateOpen] = useState(false)
  const [candidateName, setCandidateName] = useState('')
  const [candidateParty, setCandidateParty] = useState('')
  const [candidateRegion, setCandidateRegion] = useState('Nigeria')
  const [candidateError, setCandidateError] = useState('')

  useEffect(() => {
    if (!supabase) return undefined

    let active = true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      setAuthError('')
    })

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) setAuthError(error.message)
      setUser(data.session?.user ?? null)
      setIsAuthLoading(false)
    }).catch((error) => {
      if (!active) return
      setAuthError(error.message)
      setIsAuthLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const isAdmin = user?.app_metadata?.poll_admin === true

  useEffect(() => {
    if (!supabase) return undefined

    let active = true

    async function loadPollData() {
      const emptyResult = { data: [], error: null }
      const [leaderboardResult, shoutoutsResult, votesResult, candidatesResult, pendingShoutoutsResult] =
        await Promise.all([
          supabase.from('candidate_leaderboard').select('*').order('hype', { ascending: false }),
          supabase.from('shoutouts').select('id, candidate_id, text, created_at', { count: 'exact' })
            .eq('status', 'approved').order('created_at', { ascending: false }).limit(100),
          user
            ? supabase.from('votes').select('candidate_id').eq('user_id', user.id)
            : Promise.resolve(emptyResult),
          isAdmin
            ? supabase.from('candidates').select('id, name, party, country, created_at')
              .eq('status', 'pending').order('created_at')
            : Promise.resolve(emptyResult),
          isAdmin
            ? supabase.from('shoutouts').select('id, candidate_id, text, created_at')
              .eq('status', 'pending').order('created_at')
            : Promise.resolve(emptyResult),
        ])

      if (!active) return
      const failedResult = [
        leaderboardResult,
        shoutoutsResult,
        votesResult,
        candidatesResult,
        pendingShoutoutsResult,
      ].find((result) => result.error)

      if (failedResult) {
        setDataError(failedResult.error.message)
        setIsDataLoading(false)
        return
      }

      setCandidates(leaderboardResult.data)
      setShoutouts(shoutoutsResult.data)
      setApprovedShoutoutCount(shoutoutsResult.count ?? shoutoutsResult.data.length)
      setVotedCandidateIds(new Set(votesResult.data.map((vote) => vote.candidate_id)))
      setPendingCandidates(candidatesResult.data)
      setPendingShoutouts(pendingShoutoutsResult.data)
      setDataError('')
      setIsDataLoading(false)
    }

    loadPollData().catch((error) => {
      if (!active) return
      setDataError(error.message)
      setIsDataLoading(false)
    })

    return () => {
      active = false
    }
  }, [user, isAdmin, refreshKey])

  useEffect(() => {
    if (!isAddCandidateOpen) return undefined

    function closeOnEscape(event) {
      if (event.key === 'Escape') setIsAddCandidateOpen(false)
    }

    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [isAddCandidateOpen])

  const rankedCandidates = useMemo(() => {
    return candidates.filter((candidate) => {
      if (filter === 'All') return true
      if (filter === 'Nigeria') return candidate.country === 'Nigeria'
      return candidate.country !== 'Nigeria'
    })
  }, [candidates, filter])

  const totalHype = candidates.reduce((total, candidate) => total + candidate.hype, 0)

  function showNotice(message) {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 3200)
  }

  function requireAccount() {
    if (user) return true
    setAuthMode('signIn')
    showNotice('Sign in or create an account to take part.')
    document.getElementById('account')?.scrollIntoView({ behavior: 'smooth' })
    return false
  }

  async function submitAuthentication(event) {
    event.preventDefault()
    if (!supabase) return

    setAuthError('')
    try {
      const result = authMode === 'signUp'
        ? await supabase.auth.signUp({
          email: authEmail.trim(),
          password: authPassword,
          options: { emailRedirectTo: window.location.origin },
        })
        : await supabase.auth.signInWithPassword({
          email: authEmail.trim(),
          password: authPassword,
        })

      if (result.error) {
        setAuthError(result.error.message)
        return
      }
      if (authMode === 'signUp' && !result.data.session) {
        showNotice('Account created. Check your email to confirm before signing in.')
      }
      setAuthPassword('')
    } catch (error) {
      setAuthError(error.message)
    }
  }

  async function signOut() {
    if (!supabase) return
    try {
      const { error } = await supabase.auth.signOut()
      if (error) setAuthError(error.message)
    } catch (error) {
      setAuthError(error.message)
    }
  }

  async function voteForCandidate(candidateId) {
    if (!requireAccount() || !supabase) return

    try {
      const { error } = await supabase.from('votes').insert({
        candidate_id: candidateId,
      })
      if (error) {
        showNotice(error.code === '23505'
          ? 'You have already voted for this candidate.'
          : error.message)
        return
      }
      setVotedCandidateIds((current) => new Set([...current, candidateId]))
      setRefreshKey((current) => current + 1)
      showNotice('Your vote is included in the shared leaderboard.')
    } catch (error) {
      showNotice(error.message)
    }
  }

  function shareUrl(candidate, rank) {
    const message = `I'm backing ${candidate.name} on LetMeCampaign! Currently #${rank} with ${formatScore(candidate.hype)} Hype. Add your voice: ${window.location.origin}`
    return `https://wa.me/?text=${encodeURIComponent(message)}`
  }

  async function postShoutout(event, candidateId) {
    event.preventDefault()
    if (!requireAccount() || !supabase) return

    const text = shoutoutText.trim()
    if (!text) return

    try {
      const { error } = await supabase.from('shoutouts').insert({
        candidate_id: candidateId,
        text,
      })
      if (error) {
        showNotice(error.message)
        return
      }
    } catch (error) {
      showNotice(error.message)
      return
    }
    setShoutoutText('')
    setActiveShoutout(null)
    setRefreshKey((current) => current + 1)
    showNotice('Your shoutout was sent for review.')
  }

  async function addCandidate(event) {
    event.preventDefault()
    if (!requireAccount() || !supabase) return

    const name = candidateName.trim()
    const party = candidateParty.trim()
    if (!name || !party) {
      setCandidateError('Enter a candidate name and political party or role.')
      return
    }

    const initials = name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('')
    try {
      const { error } = await supabase.from('candidates').insert({
        id: `community-${crypto.randomUUID()}`,
        name,
        party,
        country: candidateRegion,
        initials,
        color: AVATAR_COLORS[candidates.length % AVATAR_COLORS.length],
      })
      if (error) {
        setCandidateError(error.message)
        return
      }
    } catch (error) {
      setCandidateError(error.message)
      return
    }
    setCandidateName('')
    setCandidateParty('')
    setCandidateRegion('Nigeria')
    setCandidateError('')
    setIsAddCandidateOpen(false)
    setRefreshKey((current) => current + 1)
    showNotice('Candidate submitted for review.')
  }

  async function reviewSubmission(table, id, status) {
    if (!supabase || !isAdmin) return
    try {
      const { error } = await supabase.from(table).update({ status }).eq('id', id)
      if (error) {
        showNotice(error.message)
        return
      }
    } catch (error) {
      showNotice(error.message)
      return
    }
    setRefreshKey((current) => current + 1)
    showNotice(`Submission ${status}.`)
  }

  const sponsorUrl = 'https://wa.me'

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="wordmark" href="#top" aria-label="LetMeCampaign home">
          <span className="wordmark-icon" aria-hidden="true">
            L
          </span>
          <span>LetMeCampaign</span>
          <span className="wordmark-region">NG + WORLD</span>
        </a>
        <div className="header-right">
          <span className="live-label">
            <span className="live-dot" />
            {dataError
              ? 'POLL CONNECTION ISSUE'
              : isDataLoading
                ? 'CONNECTING TO POLL'
                : isSupabaseConfigured
                  ? 'LIVE GLOBAL POLL'
                  : 'SETUP REQUIRED'}
          </span>
          <a className="header-boost-link" href="#leaderboard">
            Explore leaderboard <span aria-hidden="true">↘</span>
          </a>
        </div>
      </header>

      <main id="top">
        <section className="hero-section">
          <div className="hero-copy">
            <div className="eyebrow"><span /> THE PEOPLE'S HYPE METER</div>
            <h1>
              Your voice.
              <br />
              <span>One more hype.</span>
            </h1>
            <p className="hero-description">
              A crowd-powered snapshot of the names making the most noise.
              Sign in to cast a vote and join the conversation.
            </p>
            <p className="platform-neutrality">
              <strong>Independent by design.</strong> We don&apos;t support any particular party
              or candidate. LetMeCampaign is a platform where everyone around the world can campaign.
            </p>
            <div className="hero-actions">
              <a className="button button-dark" href="#leaderboard">
                See the rankings <span aria-hidden="true">↓</span>
              </a>
              <span className="no-login-note">
                <span aria-hidden="true">✓</span> One vote per candidate
              </span>
            </div>
            <p className="header-disclaimer">{DISCLAIMER}</p>
          </div>

          <div className="hero-scoreboard" aria-label="LetMeCampaign summary">
            <div className="scoreboard-topline">
              <span>HYPE INDEX</span>
              <span className="scoreboard-date">ALL LEADERS</span>
            </div>
            <div className="scoreboard-total">{formatScore(totalHype)}</div>
            <div className="scoreboard-caption">community hype points</div>
            <div className="scoreboard-rule" />
            <div className="scoreboard-bottom">
              <div>
                <span className="scoreboard-stat">{candidates.length}</span>
                <span className="scoreboard-stat-label">leaders</span>
              </div>
              <div>
                <span className="scoreboard-stat">{formatScore(approvedShoutoutCount)}</span>
                <span className="scoreboard-stat-label">shoutouts</span>
              </div>
              <span className="scoreboard-arrow" aria-hidden="true">↗</span>
            </div>
          </div>
          <div className="hero-decoration" aria-hidden="true">HYPE<br />IS A<br />VERB.</div>
        </section>

        <section className="account-panel" id="account">
          <div className="account-copy">
            <div className="eyebrow"><span /> PARTICIPATE</div>
            <h2>{user ? 'You’re part of the poll.' : 'Join the conversation.'}</h2>
            <p>
              {user
                ? `Signed in as ${user.email}. Votes are limited to one per candidate.`
                : 'Create an account or sign in to vote, submit a candidate, or send a shoutout.'}
            </p>
          </div>
          {!isSupabaseConfigured ? (
            <p className="account-message" role="alert">
              Shared poll setup is incomplete. Add the Supabase URL and publishable key to the site environment.
            </p>
          ) : isAuthLoading ? (
            <p className="account-message" role="status">Connecting to your account…</p>
          ) : user ? (
            <button className="account-submit" type="button" onClick={signOut}>Sign out</button>
          ) : (
            <form className="account-form" onSubmit={submitAuthentication}>
              <label htmlFor="account-email">Email</label>
              <input
                id="account-email"
                type="email"
                autoComplete="email"
                required
                value={authEmail}
                onChange={(event) => setAuthEmail(event.target.value)}
              />
              <label htmlFor="account-password">Password</label>
              <input
                id="account-password"
                type="password"
                autoComplete={authMode === 'signUp' ? 'new-password' : 'current-password'}
                minLength={8}
                required
                value={authPassword}
                onChange={(event) => setAuthPassword(event.target.value)}
              />
              {authError && <p className="account-error" role="alert">{authError}</p>}
              <div className="account-actions">
                <button className="account-submit" type="submit">
                  {authMode === 'signUp' ? 'Create account' : 'Sign in'}
                </button>
                <button
                  className="account-switch"
                  type="button"
                  onClick={() => {
                    setAuthMode(authMode === 'signUp' ? 'signIn' : 'signUp')
                    setAuthError('')
                  }}
                >
                  {authMode === 'signUp' ? 'Already registered? Sign in' : 'New here? Create an account'}
                </button>
              </div>
              <p className="account-note">Confirm your email before your first sign-in.</p>
            </form>
          )}
        </section>

        <a className="sponsor-banner sponsor-banner-top" href={sponsorUrl} target="_blank" rel="noreferrer">
          <span className="sponsor-spark" aria-hidden="true">✳</span>
          <span className="sponsor-copy">
            <strong>Sponsor / Pin Your Candidate</strong>
            <small>Get noticed. Make your support impossible to miss.</small>
          </span>
          <span className="sponsor-cta">LET&apos;S TALK ON WHATSAPP <span aria-hidden="true">↗</span></span>
        </a>

        <div className="ad-slot ad-slot-top" role="complementary" aria-label="Advertising placement">
          <span className="ad-slot-marker" />
          <span>ADSTERRA / MONETAG BANNER SLOT</span>
          <span className="ad-slot-marker" />
        </div>

        <section className="leaderboard-section" id="leaderboard">
          <div className="section-heading">
            <div>
              <div className="eyebrow"><span /> COMMUNITY RANKINGS</div>
              <h2>LetMeCampaign<span className="heading-period">.</span></h2>
              <p>Every tap counts. Who&apos;s got the crowd behind them?</p>
            </div>
            <button
              className="add-candidate-button"
              type="button"
              onClick={() => {
                if (!requireAccount()) return
                setCandidateError('')
                setIsAddCandidateOpen(true)
              }}
            >
              <span aria-hidden="true">+</span> Add Your Candidate
            </button>
          </div>

          <div className="leaderboard-toolbar">
            <div className="filter-tabs" role="tablist" aria-label="Filter leaders">
              {['All', 'Nigeria', 'Global'].map((option) => (
                <button
                  className={`filter-tab${filter === option ? ' is-active' : ''}`}
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={filter === option}
                  onClick={() => setFilter(option)}
                >
                  {option === 'All' ? 'All leaders' : option}
                </button>
              ))}
            </div>
            <span className="results-count">{rankedCandidates.length} LEADERS <span>·</span> RANKED BY HYPE</span>
          </div>

          {dataError && <p className="data-error" role="alert">Could not load the shared poll: {dataError}</p>}
          {isDataLoading && <p className="data-loading" role="status">Loading the shared leaderboard…</p>}
          <div className="candidate-list">
            {rankedCandidates.map((candidate, index) => {
              const candidateShoutouts = shoutouts.filter(
                (shoutout) => shoutout.candidate_id === candidate.id,
              )
              const isShoutoutOpen = activeShoutout === candidate.id
              const hasVoted = votedCandidateIds.has(candidate.id)

              return (
                <div className="candidate-wrap" key={candidate.id}>
                  <article className={`candidate-card${index === 0 ? ' is-first' : ''}`}>
                    <div className={`rank-number${index < 3 ? ` rank-${index + 1}` : ''}`}>
                      {String(index + 1).padStart(2, '0')}
                    </div>
                    <div className={`candidate-avatar avatar-${candidate.color}`} aria-hidden="true">
                      <span>{candidate.initials}</span>
                      <i />
                    </div>
                    <div className="candidate-info">
                      <div className="candidate-tags">
                        <span className="party-tag">{candidate.party}</span>
                        <span className="country-tag">{candidate.country}</span>
                      </div>
                      <h3>{candidate.name}</h3>
                      <p>{candidate.title}</p>
                      {candidateShoutouts[0] && (
                        <div className="latest-shoutout">
                          <span className="quote-mark" aria-hidden="true">“</span>
                          <span>{candidateShoutouts[0].text}</span>
                          <small>ANONYMOUS SUPPORTER</small>
                        </div>
                      )}
                    </div>
                    <div className="candidate-score">
                      <strong>{formatScore(candidate.hype)}</strong>
                      <span>HYPE POINTS</span>
                    </div>
                    <div className="candidate-actions">
                      <button
                        className="boost-button"
                        type="button"
                        disabled={hasVoted || isDataLoading}
                        onClick={() => voteForCandidate(candidate.id)}
                      >
                        <span aria-hidden="true">{hasVoted ? '✓' : '+'}</span>
                        {hasVoted ? 'Voted' : 'Vote'} <small>{hasVoted ? '(once per leader)' : '(+1 Hype)'}</small>
                      </button>
                      <div className="secondary-actions">
                        <a className="share-button" href={shareUrl(candidate, index + 1)} target="_blank" rel="noreferrer">
                          Share to WhatsApp <span aria-hidden="true">↗</span>
                        </a>
                        <button
                          className="shoutout-toggle"
                          type="button"
                          aria-expanded={isShoutoutOpen}
                          onClick={() => {
                            if (!requireAccount()) return
                            setActiveShoutout(isShoutoutOpen ? null : candidate.id)
                            setShoutoutText('')
                          }}
                        >
                          {isShoutoutOpen ? 'Close' : '＋ Shoutout'}
                        </button>
                      </div>
                    </div>
                    {isShoutoutOpen && (
                      <form className="shoutout-form" onSubmit={(event) => postShoutout(event, candidate.id)}>
                        <label htmlFor={`shoutout-${candidate.id}`}>Drop a short supporter shoutout</label>
                        <div className="shoutout-input-row">
                          <input
                            id={`shoutout-${candidate.id}`}
                            type="text"
                            maxLength={100}
                            placeholder={`Say something for ${candidate.name.split(' ')[0]}…`}
                            value={shoutoutText}
                            onChange={(event) => setShoutoutText(event.target.value)}
                          />
                          <button type="submit" disabled={!shoutoutText.trim()}>Post shoutout</button>
                        </div>
                        <span className="input-hint">Up to 100 characters · reviewed before publication</span>
                      </form>
                    )}
                  </article>
                  {index === 2 && (
                    <div className="ad-slot ad-slot-inline" role="complementary" aria-label="Advertising placement">
                      <span className="ad-slot-marker" />
                      <span>ADSTERRA / MONETAG BANNER SLOT</span>
                      <span className="ad-slot-marker" />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          {isSupabaseConfigured && !isDataLoading && !dataError && rankedCandidates.length === 0 && (
            <p className="data-loading">No approved candidates are available yet.</p>
          )}
          <p className="score-footnote">Starting scores are preset. Each account can vote once for each candidate. New candidates and shoutouts appear after review.</p>
        </section>

        {isAdmin && (
          <section className="moderation-panel">
            <div className="eyebrow"><span /> ADMIN REVIEW</div>
            <h2>Community submissions</h2>
            {pendingCandidates.length === 0 && pendingShoutouts.length === 0 ? (
              <p className="data-loading">There are no submissions awaiting review.</p>
            ) : (
              <div className="moderation-list">
                {pendingCandidates.map((candidate) => (
                  <article className="moderation-item" key={candidate.id}>
                    <div>
                      <strong>{candidate.name}</strong>
                      <span>{candidate.party} · {candidate.country} · Candidate</span>
                    </div>
                    <div className="moderation-actions">
                      <button type="button" onClick={() => reviewSubmission('candidates', candidate.id, 'approved')}>
                        Approve
                      </button>
                      <button type="button" onClick={() => reviewSubmission('candidates', candidate.id, 'rejected')}>
                        Reject
                      </button>
                    </div>
                  </article>
                ))}
                {pendingShoutouts.map((shoutout) => (
                  <article className="moderation-item" key={shoutout.id}>
                    <div>
                      <strong>{shoutout.text}</strong>
                      <span>
                        {candidates.find((candidate) => candidate.id === shoutout.candidate_id)?.name ?? 'Candidate'} · Shoutout
                      </span>
                    </div>
                    <div className="moderation-actions">
                      <button type="button" onClick={() => reviewSubmission('shoutouts', shoutout.id, 'approved')}>
                        Approve
                      </button>
                      <button type="button" onClick={() => reviewSubmission('shoutouts', shoutout.id, 'rejected')}>
                        Reject
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        <section className="bottom-sponsor">
          <div className="bottom-sponsor-icon" aria-hidden="true">✳</div>
          <div>
            <span className="bottom-sponsor-kicker">GOT A CAMPAIGN TO AMPLIFY?</span>
            <h2>Put your candidate<br />in the spotlight.</h2>
            <p>Ask us about sponsorship and pinned placement. No payment gateway, just a conversation.</p>
          </div>
          <a className="button button-lime" href={sponsorUrl} target="_blank" rel="noreferrer">
            Sponsor / Pin Your Candidate <span aria-hidden="true">↗</span>
          </a>
          <span className="bottom-sponsor-stamp" aria-hidden="true">YOUR<br />VOICE<br />MATTERS</span>
        </section>
      </main>

      <footer className="site-footer">
        <a className="wordmark footer-wordmark" href="#top">
          <span className="wordmark-icon" aria-hidden="true">L</span>
          <span>LetMeCampaign</span>
        </a>
        <p>{DISCLAIMER}</p>
        <span className="footer-note">UNOFFICIAL · NO OFFICIAL AFFILIATION</span>
      </footer>
      {isAddCandidateOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsAddCandidateOpen(false)
          }}
        >
          <section
            className="candidate-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="candidate-modal-title"
          >
            <button
              className="modal-close"
              type="button"
              aria-label="Close add candidate form"
              onClick={() => setIsAddCandidateOpen(false)}
            >
              ×
            </button>
            <div className="eyebrow"><span /> HAVE SOMEONE IN MIND?</div>
            <h2 id="candidate-modal-title">Add your candidate.</h2>
            <p className="modal-description">
              Submit a name for review. Approved candidates appear on the shared leaderboard.
            </p>
            <form className="candidate-form" onSubmit={addCandidate}>
              <label htmlFor="candidate-name">Candidate Name</label>
              <input
                id="candidate-name"
                type="text"
                maxLength={60}
                autoComplete="off"
                required
                value={candidateName}
                onChange={(event) => setCandidateName(event.target.value)}
              />
              <label htmlFor="candidate-party">Political Party / Role</label>
              <input
                id="candidate-party"
                type="text"
                maxLength={60}
                autoComplete="off"
                required
                value={candidateParty}
                onChange={(event) => setCandidateParty(event.target.value)}
              />
              <label htmlFor="candidate-region">Country / Region</label>
              <select
                id="candidate-region"
                value={candidateRegion}
                onChange={(event) => setCandidateRegion(event.target.value)}
              >
                <option value="Nigeria">Nigeria</option>
                <option value="Global">Global</option>
              </select>
              {candidateError && <p className="candidate-form-error" role="alert">{candidateError}</p>}
              <button className="candidate-submit" type="submit">
                Send for review <span aria-hidden="true">↗</span>
              </button>
              <span className="candidate-form-note">Approved candidates start with 1 Hype Point.</span>
            </form>
          </section>
        </div>
      )}
      {notice && <div className="toast" role="status">{notice}</div>}
    </div>
  )
}

export default App
