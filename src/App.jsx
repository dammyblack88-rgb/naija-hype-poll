import { useEffect, useMemo, useState } from 'react'
import './App.css'

const DISCLAIMER =
  'Unofficial public opinion & campaign publicity platform for entertainment and engagement only.'
const AVATAR_COLORS = ['green', 'red', 'blue', 'orange', 'purple', 'yellow']
const STORAGE_KEY = 'letmecampaign-poll-v1'
const INITIAL_CANDIDATES = [
  { id: 'bola-tinubu', name: 'Bola Ahmed Tinubu', title: 'President of Nigeria', party: 'APC', country: 'Nigeria', initials: 'BT', color: 'green', hype: 24860 },
  { id: 'peter-obi', name: 'Peter Obi', title: 'Former Governor', party: 'Labour Party', country: 'Nigeria', initials: 'PO', color: 'red', hype: 22140 },
  { id: 'donald-trump', name: 'Donald Trump', title: 'President of the United States', party: 'Republican', country: 'United States', initials: 'DT', color: 'blue', hype: 19420 },
  { id: 'atiku-abubakar', name: 'Atiku Abubakar', title: 'Former Vice President', party: 'PDP', country: 'Nigeria', initials: 'AA', color: 'blue', hype: 16890 },
  { id: 'narendra-modi', name: 'Narendra Modi', title: 'Prime Minister of India', party: 'BJP', country: 'India', initials: 'NM', color: 'orange', hype: 15330 },
  { id: 'kamala-harris', name: 'Kamala Harris', title: 'Former Vice President', party: 'Democratic', country: 'United States', initials: 'KH', color: 'purple', hype: 14280 },
  { id: 'kwankwaso', name: 'Rabiu Kwankwaso', title: 'Former Governor', party: 'NNPP', country: 'Nigeria', initials: 'RK', color: 'red', hype: 12650 },
  { id: 'cyril-ramaphosa', name: 'Cyril Ramaphosa', title: 'President of South Africa', party: 'ANC', country: 'South Africa', initials: 'CR', color: 'yellow', hype: 10840 },
]

function loadStoredPoll() {
  try {
    const savedPoll = window.localStorage.getItem(STORAGE_KEY)
    if (!savedPoll) {
      return {
        candidates: INITIAL_CANDIDATES,
        shoutouts: [],
        votedCandidateIds: [],
        error: '',
      }
    }

    const parsedPoll = JSON.parse(savedPoll)
    if (
      !Array.isArray(parsedPoll.candidates)
      || !Array.isArray(parsedPoll.shoutouts)
      || !Array.isArray(parsedPoll.votedCandidateIds)
    ) {
      throw new Error('Saved poll data has an invalid format.')
    }

    return {
      candidates: parsedPoll.candidates,
      shoutouts: parsedPoll.shoutouts,
      votedCandidateIds: parsedPoll.votedCandidateIds,
      error: '',
    }
  } catch (error) {
    return {
      candidates: INITIAL_CANDIDATES,
      shoutouts: [],
      votedCandidateIds: [],
      error: `Could not read saved poll data: ${error.message}`,
    }
  }
}

function savePoll(candidates, shoutouts, votedCandidateIds) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
      candidates,
      shoutouts,
      votedCandidateIds: [...votedCandidateIds],
    }))
    return ''
  } catch (error) {
    return `Could not save poll data in this browser: ${error.message}`
  }
}

function formatScore(score) {
  return new Intl.NumberFormat('en').format(score)
}

function App() {
  const [initialPoll] = useState(loadStoredPoll)
  const [dataError, setDataError] = useState(initialPoll.error)
  const [candidates, setCandidates] = useState(initialPoll.candidates)
  const [shoutouts, setShoutouts] = useState(initialPoll.shoutouts)
  const [votedCandidateIds, setVotedCandidateIds] = useState(
    () => new Set(initialPoll.votedCandidateIds),
  )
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
    }).sort((left, right) => right.hype - left.hype)
  }, [candidates, filter])

  const totalHype = candidates.reduce((total, candidate) => total + candidate.hype, 0)
  const approvedShoutoutCount = shoutouts.length

  function showNotice(message) {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 3200)
  }

  function voteForCandidate(candidateId) {
    if (votedCandidateIds.has(candidateId)) {
      showNotice('You have already voted for this leader in this browser.')
      return
    }

    const updatedCandidates = candidates.map((candidate) => (
      candidate.id === candidateId
        ? { ...candidate, hype: candidate.hype + 1 }
        : candidate
    ))
    const updatedVotes = new Set([...votedCandidateIds, candidateId])
    setCandidates(updatedCandidates)
    setVotedCandidateIds(updatedVotes)
    setDataError(savePoll(updatedCandidates, shoutouts, updatedVotes))
    showNotice('Your vote is saved in this browser only.')
  }

  function shareUrl(candidate, rank) {
    const message = `I'm backing ${candidate.name} on LetMeCampaign! Currently #${rank} with ${formatScore(candidate.hype)} Hype. Add your voice: ${window.location.origin}`
    return `https://wa.me/?text=${encodeURIComponent(message)}`
  }

  function postShoutout(event, candidateId) {
    event.preventDefault()

    const text = shoutoutText.trim()
    if (!text) return

    const id = globalThis.crypto?.randomUUID?.()
      ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
    const updatedShoutouts = [{
      id,
      candidate_id: candidateId,
      text,
      created_at: new Date().toISOString(),
    }, ...shoutouts]
    setShoutouts(updatedShoutouts)
    setDataError(savePoll(candidates, updatedShoutouts, votedCandidateIds))
    setShoutoutText('')
    setActiveShoutout(null)
    showNotice('Shoutout saved in this browser only.')
  }

  function addCandidate(event) {
    event.preventDefault()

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
    const id = globalThis.crypto?.randomUUID?.()
      ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
    const updatedCandidates = [...candidates, {
      id: `community-${id}`,
      name,
      title: 'Community submission',
      party,
      country: candidateRegion,
      initials,
      color: AVATAR_COLORS[candidates.length % AVATAR_COLORS.length],
      hype: 1,
    }]
    setCandidates(updatedCandidates)
    setDataError(savePoll(updatedCandidates, shoutouts, votedCandidateIds))
    setCandidateName('')
    setCandidateParty('')
    setCandidateRegion('Nigeria')
    setCandidateError('')
    setIsAddCandidateOpen(false)
    showNotice('Candidate added to this browser’s leaderboard.')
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
            BROWSER-ONLY BETA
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
              Vote, add a candidate, and share your pick without signing up.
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
                <span aria-hidden="true">✓</span> No signup needed
              </span>
            </div>
            <p className="header-disclaimer">{DISCLAIMER}</p>
          </div>

          <div className="hero-scoreboard" aria-label="LetMeCampaign summary">
            <div className="scoreboard-topline">
              <span>HYPE INDEX</span>
              <span className="scoreboard-date">LOCAL BETA</span>
            </div>
            <div className="scoreboard-total">{formatScore(totalHype)}</div>
            <div className="scoreboard-caption">local beta hype points</div>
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

        <section className="participation-note" aria-label="How this beta poll works">
          <strong>No account, no hassle.</strong>
          <span>
            This beta saves votes, candidates, and shoutouts only in this browser. Other visitors
            won&apos;t see your changes, and clearing browser data resets them.
          </span>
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

          {dataError && <p className="data-error" role="alert">{dataError}</p>}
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
                        disabled={hasVoted}
                        onClick={() => voteForCandidate(candidate.id)}
                      >
                        <span aria-hidden="true">{hasVoted ? '✓' : '+'}</span>
                        {hasVoted ? 'Voted' : 'Vote'} <small>{hasVoted ? '(in this browser)' : '(+1 Hype)'}</small>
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
                        <span className="input-hint">Up to 100 characters · saved in this browser only</span>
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
          {rankedCandidates.length === 0 && (
            <p className="data-loading">No candidates are available in this browser yet.</p>
          )}
          <p className="score-footnote">
            Starting scores are demo values. Votes and additions are saved in this browser only; this beta
            is not a shared or verified worldwide poll.
          </p>
        </section>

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
              Add a name to the leaderboard saved in this browser.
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
                Add candidate <span aria-hidden="true">↗</span>
              </button>
              <span className="candidate-form-note">New candidates start with 1 Hype Point.</span>
            </form>
          </section>
        </div>
      )}
      {notice && <div className="toast" role="status">{notice}</div>}
    </div>
  )
}

export default App
