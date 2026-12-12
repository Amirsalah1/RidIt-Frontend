// Auctions page, built with React.
// React re-draws the cards whenever the data or the filters change.

const { useState, useEffect } = React;

// ---------- One auction card ----------

function ItemCard({ item, myStatus }) {
  // Pick the badge shown on top of the card
  let badge = null;
  if (myStatus === 'winning') badge = <span className="status-badge status-success"><i className="bi bi-trophy"></i> You're winning</span>;
  else if (myStatus === 'outbid') badge = <span className="status-badge status-warning"><i className="bi bi-arrow-down"></i> Outbid</span>;
  else if (myStatus === 'won') badge = <span className="status-badge status-success"><i className="bi bi-trophy"></i> You won</span>;
  else if (item.ENDED) badge = <span className="status-badge status-muted">Ended</span>;
  else if (endsSoon(item.ENDS_AT)) badge = <span className="status-badge status-danger"><i className="bi bi-lightning-charge"></i> Ending soon</span>;
  else if (item.BID_COUNT === 0) badge = <span className="status-badge status-brand">New</span>;

  const priceLabel = item.BID_COUNT > 0 ? (item.ENDED ? 'Final bid' : 'Current bid') : 'Starting at';
  const bidsText = item.BID_COUNT === 0 ? 'no bids' : item.BID_COUNT === 1 ? '1 bid' : `${item.BID_COUNT} bids`;

  return (
    <article className="col-12 col-md-6 col-lg-4">
      <div className="card item-card h-100">
        {item.IMAGE
          ? <img src={item.IMAGE} alt={item.TITLE} className="item-photo" />
          : <div className={`item-tile ${tileClass(item.ID)}`} aria-hidden="true"><i className="bi bi-image"></i></div>}
        <div className="card-body p-4 d-flex flex-column">
          <div className="mb-2">{badge}</div>
          <h3 className="card-title h5 mb-1">{item.TITLE}</h3>
          <p className="small text-body-secondary mb-3">Sold by <span className="text-brand">{item.SELLER}</span></p>

          <div className="d-flex justify-content-between align-items-end mb-2">
            <div>
              <div className="small text-body-secondary">{priceLabel}</div>
              <div className="h4 mb-0 fw-bold">{money(item.CURRENT_PRICE)}</div>
            </div>
            <span className="small text-body-secondary">{bidsText}</span>
          </div>

          <p className={`small mb-3 ${!item.ENDED && endsSoon(item.ENDS_AT) ? 'text-danger fw-semibold' : 'text-body-secondary'}`}>
            <i className="bi bi-clock"></i>{' '}
            {item.ENDED ? `Ended ${formatDate(item.ENDS_AT)}` : `${timeLeft(item.ENDS_AT)} left · ends ${formatDate(item.ENDS_AT)}`}
          </p>

          <a className="btn btn-brand-outline btn-sm mt-auto" href={`item.html?id=${item.ID}`}>
            {item.ENDED ? 'View result' : 'View and bid'}
          </a>
        </div>
      </div>
    </article>
  );
}

// ---------- Small number box ----------

function StatBox({ icon, color, number, label }) {
  return (
    <div className="stat-box">
      <i className={`bi ${icon}`} style={{ color }} aria-hidden="true"></i>
      <div>
        <div className="stat-number">{number}</div>
        <div className="small text-body-secondary">{label}</div>
      </div>
    </div>
  );
}

// ---------- The whole page ----------

function AuctionsApp({ user }) {
  const startSearch = new URLSearchParams(window.location.search).get('q') || '';

  const [show, setShow] = useState('current');   // 'current' or 'old'
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState(startSearch);
  const [seller, setSeller] = useState('all');
  const [sort, setSort] = useState('ending');
  const [myStatus, setMyStatus] = useState({});  // itemId -> 'winning' | 'outbid' | 'won' | 'lost'
  const [lastViewed, setLastViewed] = useState(null);
  const [liveCount, setLiveCount] = useState(0);

  // Load the items whenever "Live / Ended" changes
  useEffect(() => {
    async function loadItems() {
      setLoading(true);
      setError('');
      const result = await api(show === 'current' ? '/items/current' : '/items/old');
      if (result.ok) {
        setItems(result.data.data);
        if (show === 'current') setLiveCount(result.data.data.length);
      } else {
        setError(result.data.message || 'Could not load auctions.');
      }
      setLoading(false);
    }
    loadItems();
  }, [show]);

  // Load the extra info once: last viewed item, and my bids (bidders only)
  useEffect(() => {
    api('/items/last-viewed').then(result => {
      if (result.ok && result.data.data) setLastViewed(result.data.data);
    });

    if (user.ROLE === 'bidder') {
      api('/bids/mine').then(result => {
        if (!result.ok) return;
        // A bidder can bid many times on one item: keep their highest bid per item
        const best = {};
        for (const bid of result.data.data) {
          if (!best[bid.ITEM_ID] || Number(bid.AMOUNT) > Number(best[bid.ITEM_ID].AMOUNT)) {
            best[bid.ITEM_ID] = bid;
          }
        }
        const statuses = {};
        for (const id in best) {
          const bid = best[id];
          if (bid.ENDED) statuses[id] = bid.WINNING ? 'won' : 'lost';
          else statuses[id] = bid.WINNING ? 'winning' : 'outbid';
        }
        setMyStatus(statuses);
      });
    }
  }, []);

  // ----- Filtering and sorting happen in the browser -----
  const sellers = [...new Set(items.map(item => item.SELLER))].sort();

  let shown = items.filter(item => {
    const text = (item.TITLE + ' ' + (item.DESCRIPTION || '') + ' ' + item.SELLER).toLowerCase();
    const matchesSearch = text.includes(search.trim().toLowerCase());
    const matchesSeller = seller === 'all' || item.SELLER === seller;
    return matchesSearch && matchesSeller;
  });

  shown = [...shown].sort((a, b) => {
    if (sort === 'price-high') return b.CURRENT_PRICE - a.CURRENT_PRICE;
    if (sort === 'price-low') return a.CURRENT_PRICE - b.CURRENT_PRICE;
    if (sort === 'bids') return b.BID_COUNT - a.BID_COUNT;
    if (sort === 'newest') return b.ID - a.ID;
    // 'ending': live auctions ending first, ended ones most recent first
    return show === 'current' ? toDate(a.ENDS_AT) - toDate(b.ENDS_AT) : toDate(b.ENDS_AT) - toDate(a.ENDS_AT);
  });

  const statuses = Object.values(myStatus);
  const endingToday = items.filter(item => !item.ENDED && endsSoon(item.ENDS_AT)).length;

  return (
    <>
      {/* Welcome strip */}
      <div className="card p-3 mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <h1 id="auctionsTitle" className="h4 mb-1">Welcome back, {user.USERNAME}</h1>
            <p className="text-body-secondary mb-0 small">
              Logged in as {roleLabel(user.ROLE)} · {liveCount} {liveCount === 1 ? 'auction is' : 'auctions are'} live right now.
            </p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            {user.ROLE === 'bidder' && <StatBox icon="bi-trophy" color="#4ade80" number={statuses.filter(s => s === 'winning').length} label="Winning" />}
            {user.ROLE === 'bidder' && <StatBox icon="bi-arrow-down-circle" color="#fb923c" number={statuses.filter(s => s === 'outbid').length} label="Outbid" />}
            {show === 'current' && <StatBox icon="bi-hourglass-split" color="#f87171" number={endingToday} label="Ending in 24h" />}
          </div>
        </div>
      </div>

      {lastViewed && (
        <p className="small text-body-secondary">
          <i className="bi bi-clock-history"></i> Last viewed: <a href={`item.html?id=${lastViewed.ID}`}>{lastViewed.TITLE}</a>
        </p>
      )}

      <h2 className="section-title h3 mb-3">{show === 'current' ? 'Live auctions' : 'Ended auctions'}</h2>

      {/* Filters */}
      <form className="row g-3 mb-4" aria-label="Filter auctions" onSubmit={e => e.preventDefault()}>
        <div className="col-12 col-md-3">
          <label htmlFor="f-show" className="form-label">Show</label>
          <select id="f-show" className="form-select" value={show} onChange={e => setShow(e.target.value)}>
            <option value="current">Live auctions</option>
            <option value="old">Ended auctions</option>
          </select>
        </div>
        <div className="col-12 col-md-3">
          <label htmlFor="f-seller" className="form-label">Seller</label>
          <select id="f-seller" className="form-select" value={seller} onChange={e => setSeller(e.target.value)}>
            <option value="all">All sellers</option>
            {sellers.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
        </div>
        <div className="col-12 col-md-3">
          <label htmlFor="f-sort" className="form-label">Sort by</label>
          <select id="f-sort" className="form-select" value={sort} onChange={e => setSort(e.target.value)}>
            <option value="ending">{show === 'current' ? 'Ending soon' : 'Recently ended'}</option>
            <option value="price-high">Highest price</option>
            <option value="price-low">Lowest price</option>
            <option value="bids">Most bids</option>
            <option value="newest">Newest</option>
          </select>
        </div>
        <div className="col-12 col-md-3">
          <label htmlFor="f-search" className="form-label">Search</label>
          <input id="f-search" type="search" className="form-control" placeholder="Search items"
                 value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </form>

      {/* Results */}
      {loading && <p className="text-body-secondary">Loading auctions…</p>}
      {error && <div className="alert alert-danger">{error}</div>}

      {!loading && !error && (
        <>
          <p className="small text-body-secondary">{shown.length} {shown.length === 1 ? 'item' : 'items'}</p>
          {shown.length === 0 ? (
            <div className="card p-5 text-center">
              <i className="bi bi-search fs-1 text-body-secondary" aria-hidden="true"></i>
              <p className="mt-2 mb-0">No auctions match your filters.</p>
              {user.ROLE === 'user' && <p className="mt-2 mb-0"><a href="sell.html">Start an auction</a></p>}
            </div>
          ) : (
            <div className="row g-4">
              {shown.map(item => <ItemCard key={item.ID} item={item} myStatus={myStatus[item.ID]} />)}
            </div>
          )}
        </>
      )}
    </>
  );
}

// ---------- Start ----------

requireLogin().then(user => {
  if (!user) return;
  const root = ReactDOM.createRoot(document.getElementById('auctions-root'));
  root.render(<AuctionsApp user={user} />);
});
