// Item page, built with React.
// Shows one item, its bid history and the bid form.
// The bids refresh every 15 seconds so you can see when someone outbids you.

const { useState, useEffect } = React;

const REFRESH_MS = 15000;

// ---------- Bid history table ----------

function BidHistory({ bids, currentUser }) {
  if (bids.length === 0) {
    return <p className="text-body-secondary small mb-0">No bids yet. Be the first to bid.</p>;
  }

  return (
    <div className="table-responsive">
      <table className="table table-sm align-middle mb-0">
        <thead>
          <tr><th scope="col">Bidder</th><th scope="col">Amount</th><th scope="col">Time</th></tr>
        </thead>
        <tbody>
          {bids.map((bid, index) => (
            <tr key={bid.ID}>
              <td>
                {bid.BIDDER}
                {bid.BIDDER === currentUser.USERNAME && <span className="status-badge status-brand ms-2">You</span>}
                {index === 0 && <span className="status-badge status-success ms-2">Highest</span>}
              </td>
              <td className={index === 0 ? 'fw-bold' : ''}>{money(bid.AMOUNT)}</td>
              <td className="text-body-secondary small">{formatDate(bid.CREATED_AT)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------- Bid form (bidders only, while the auction is open) ----------

function BidForm({ item, onBidPlaced }) {
  const hasBids = item.BID_COUNT > 0;
  const current = Number(item.CURRENT_PRICE);
  const minimum = hasBids ? current + 1 : Number(item.START_PRICE);

  const [amount, setAmount] = useState(String(minimum));
  const [message, setMessage] = useState(null); // { type, text }
  const [sending, setSending] = useState(false);

  // Quick buttons add to the current price
  function quickBid(extra) {
    setAmount(String(current + extra));
    setMessage(null);
  }

  async function placeBid(event) {
    event.preventDefault();
    const value = Number(amount);

    // Check in the browser first (the server checks again)
    if (!amount || !Number.isFinite(value) || value <= 0) {
      setMessage({ type: 'danger', text: 'Enter an amount greater than 0.' });
      return;
    }
    if (!hasBids && value < Number(item.START_PRICE)) {
      setMessage({ type: 'danger', text: `The first bid must be at least ${money(item.START_PRICE)}.` });
      return;
    }
    if (hasBids && value <= current) {
      setMessage({ type: 'danger', text: `Your bid must be higher than ${money(current)}.` });
      return;
    }

    setSending(true);
    const result = await api('/bids', { method: 'POST', body: { itemId: item.ID, amount: value } });
    setSending(false);

    if (result.ok) {
      setMessage({ type: 'success', text: "Bid placed. You're the highest bidder." });
      onBidPlaced();
    } else {
      // e.g. 409 "Your bid must be higher than ..." if someone bid first
      setMessage({ type: 'danger', text: result.data.message || 'Could not place the bid.' });
      onBidPlaced(); // reload so the new highest price shows
    }
  }

  return (
    <form onSubmit={placeBid} noValidate>
      <label htmlFor="bidAmount" className="form-label">Your bid ($)</label>
      <input id="bidAmount" type="number" min="0" step="0.01" className="form-control form-control-lg mb-2"
             value={amount} onChange={e => { setAmount(e.target.value); setMessage(null); }} />

      <div className="d-flex gap-2 mb-3">
        {[5, 10, 25].map(extra => (
          <button key={extra} type="button" className="btn btn-outline-secondary btn-sm flex-fill" onClick={() => quickBid(extra)}>
            +${extra}
          </button>
        ))}
      </div>

      <button type="submit" className="btn btn-brand btn-lg w-100" disabled={sending}>
        <i className="bi bi-hammer" aria-hidden="true"></i> {sending ? 'Placing bid…' : 'Place bid'}
      </button>

      {message && (
        <div className={`alert alert-${message.type} py-2 small mt-3 mb-0`} role="alert">{message.text}</div>
      )}
    </form>
  );
}

// ---------- Right-hand panel ----------

function PricePanel({ item, winner, user, onBidPlaced }) {
  const isOwner = item.SELLER_ID === user.ID;

  let action;
  if (item.ENDED) {
    action = winner ? (
      <div className="alert alert-success mb-0">
        <i className="bi bi-trophy"></i> Won by <strong>{winner.USERNAME}</strong> for {money(winner.AMOUNT)}.
      </div>
    ) : (
      <div className="alert alert-secondary mb-0">This auction ended with no bids.</div>
    );
  } else if (user.ROLE === 'bidder') {
    action = <BidForm item={item} onBidPlaced={onBidPlaced} />;
  } else if (isOwner) {
    action = (
      <div className="alert alert-secondary mb-0 small">
        This is your item.{' '}
        {item.BID_COUNT === 0
          ? <a href={`sell.html?edit=${item.ID}`}>Edit it</a>
          : "It can't be edited because it already has bids."}
      </div>
    );
  } else {
    action = <div className="alert alert-secondary mb-0 small">Only bidder accounts can place bids.</div>;
  }

  return (
    <div className="card p-4">
      <div className="small text-body-secondary">{item.ENDED ? 'Final price' : 'Current price'}</div>
      <div className="price-big mb-1">{money(item.CURRENT_PRICE)}</div>
      <p className="small text-body-secondary mb-4">
        Started at {money(item.START_PRICE)} · {item.BID_COUNT} {item.BID_COUNT === 1 ? 'bid' : 'bids'}
        {!item.ENDED && <> · <span className={endsSoon(item.ENDS_AT) ? 'text-danger fw-semibold' : ''}>{timeLeft(item.ENDS_AT)} left</span></>}
      </p>
      {action}
    </div>
  );
}

// ---------- The whole page ----------

function ItemPage({ user, itemId }) {
  const [item, setItem] = useState(null);
  const [winner, setWinner] = useState(null);
  const [bids, setBids] = useState([]);
  const [error, setError] = useState('');

  async function load() {
    const [itemResult, bidsResult] = await Promise.all([
      api(`/items/${itemId}`),
      api(`/bids/item/${itemId}`)
    ]);

    if (!itemResult.ok) {
      setError(itemResult.data.message || 'Could not load this item.');
      return;
    }

    setItem(itemResult.data.data);
    setWinner(itemResult.data.winner);
    if (bidsResult.ok) setBids(bidsResult.data.data);

    // Plain DOM: update the breadcrumb and the tab title
    document.getElementById('crumbTitle').textContent = itemResult.data.data.TITLE;
    document.title = `${itemResult.data.data.TITLE} | RidIt`;
  }

  // Load once, then refresh every 15 s while the tab is visible
  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  if (error) {
    return (
      <div className="card p-5 text-center">
        <p className="mb-3">{error}</p>
        <a className="btn btn-brand-outline" href="index.html">Back to auctions</a>
      </div>
    );
  }

  if (!item) return <p className="text-body-secondary">Loading item…</p>;

  return (
    <div className="row g-4">
      <div className="col-12 col-lg-7">
        <div className="card">
          {item.IMAGE
            ? <img src={item.IMAGE} alt={item.TITLE} className="item-photo item-photo-lg" />
            : <div className={`item-tile item-tile-lg ${tileClass(item.ID)}`} aria-hidden="true"><i className="bi bi-image"></i></div>}
          <div className="card-body p-4">
            <span className={`status-badge ${item.ENDED ? 'status-muted' : 'status-success'} mb-2`}>
              {item.ENDED ? 'Ended' : 'Live'}
            </span>
            <h1 className="section-title h3 mt-2">{item.TITLE}</h1>
            <p className="small text-body-secondary mt-2">
              Sold by <span className="text-brand">{item.SELLER}</span> · {item.ENDED ? 'ended' : 'ends'} {formatDate(item.ENDS_AT)}
            </p>
            <p>{item.DESCRIPTION || <span className="text-body-secondary">No description.</span>}</p>

            <h2 className="h6 mt-4 mb-2"><i className="bi bi-clock-history" aria-hidden="true"></i> Bid history</h2>
            <BidHistory bids={bids} currentUser={user} />
          </div>
        </div>
      </div>

      <div className="col-12 col-lg-5">
        <PricePanel item={item} winner={winner} user={user} onBidPlaced={load} />
        <p className="small text-body-secondary mt-2">
          <i className="bi bi-arrow-repeat" aria-hidden="true"></i> Bids refresh every 15 seconds.
        </p>
      </div>
    </div>
  );
}

// ---------- Start ----------

requireLogin().then(user => {
  if (!user) return;
  const itemId = new URLSearchParams(window.location.search).get('id');
  const root = ReactDOM.createRoot(document.getElementById('item-root'));

  // The id must be a positive whole number
  if (!/^[1-9]\d*$/.test(itemId || '')) {
    root.render(<div className="alert alert-danger">This item link is not valid. <a href="index.html">Back to auctions</a></div>);
    return;
  }

  root.render(<ItemPage user={user} itemId={itemId} />);
});
