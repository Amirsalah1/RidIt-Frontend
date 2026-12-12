// My bids page (plain DOM manipulation). Bidders only.

const STATUS = {
  winning: { text: 'Winning', css: 'status-success', icon: 'bi-trophy' },
  outbid:  { text: 'Outbid',  css: 'status-warning', icon: 'bi-arrow-down' },
  won:     { text: 'Won',     css: 'status-success', icon: 'bi-bag-check' },
  lost:    { text: 'Lost',    css: 'status-muted',   icon: 'bi-x' }
};

// Create an element with a class and text in one line
function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

async function loadMyBids() {
  const result = await api('/bids/mine');
  const body = document.getElementById('bidsBody');

  if (!result.ok) {
    body.innerHTML = '';
    showMessage(document.getElementById('pageMessage'), 'danger', result.data.message || 'Could not load your bids.');
    return;
  }

  // The backend sends one row per bid. Group them so each item shows once,
  // using my highest bid on that item.
  const byItem = {};
  for (const bid of result.data.data) {
    const group = byItem[bid.ITEM_ID];
    if (!group) {
      byItem[bid.ITEM_ID] = { best: bid, count: 1 };
    } else {
      group.count++;
      if (Number(bid.AMOUNT) > Number(group.best.AMOUNT)) group.best = bid;
    }
  }

  const groups = Object.values(byItem);
  const counts = { winning: 0, outbid: 0, won: 0, lost: 0 };
  body.innerHTML = '';

  if (groups.length === 0) {
    const row = makeElement('tr');
    const cell = makeElement('td', 'text-center p-5 text-body-secondary');
    cell.colSpan = 6;
    cell.innerHTML = 'You have not placed any bids yet. <a href="index.html">Browse auctions</a>';
    row.appendChild(cell);
    body.appendChild(row);
    return;
  }

  // Open auctions first, then ended ones
  groups.sort((a, b) => Number(a.best.ENDED) - Number(b.best.ENDED) || toDate(a.best.ENDS_AT) - toDate(b.best.ENDS_AT));

  for (const { best, count } of groups) {
    let status;
    if (best.ENDED) status = best.WINNING ? 'won' : 'lost';
    else status = best.WINNING ? 'winning' : 'outbid';
    counts[status]++;

    const row = makeElement('tr');
    if (best.ENDED) row.classList.add('text-body-secondary');

    // Item name with its coloured letter
    const itemCell = makeElement('td');
    const avatar = makeElement('span', `avatar me-2 ${tileClass(best.ITEM_ID)}`, firstLetter(best.TITLE));
    const link = makeElement('a', 'fw-semibold', best.TITLE);
    link.href = `item.html?id=${best.ITEM_ID}`;
    itemCell.append(avatar, link);

    const amountCell = makeElement('td', 'fw-semibold', money(best.AMOUNT));
    const countCell = makeElement('td', '', String(count));

    const statusCell = makeElement('td');
    const info = STATUS[status];
    const badge = makeElement('span', `status-badge ${info.css}`);
    badge.innerHTML = `<i class="bi ${info.icon}" aria-hidden="true"></i> ${info.text}`;
    statusCell.appendChild(badge);

    const auctionCell = makeElement('td', 'small', best.ENDED ? 'Ended' : `${timeLeft(best.ENDS_AT)} left`);

    // Outbid on an open auction? Offer a quick way back to bid again.
    const actionCell = makeElement('td', 'text-end');
    const action = makeElement('a',
      status === 'outbid' ? 'btn btn-brand btn-sm' : 'btn btn-brand-outline btn-sm',
      status === 'outbid' ? 'Bid again' : 'View');
    action.href = `item.html?id=${best.ITEM_ID}`;
    actionCell.appendChild(action);

    row.append(itemCell, amountCell, countCell, statusCell, auctionCell, actionCell);
    body.appendChild(row);
  }

  document.getElementById('countWinning').textContent = counts.winning;
  document.getElementById('countOutbid').textContent = counts.outbid;
  document.getElementById('countWon').textContent = counts.won;
  document.getElementById('countLost').textContent = counts.lost;
}

requireLogin(['bidder']).then(user => {
  if (user) loadMyBids();
});
