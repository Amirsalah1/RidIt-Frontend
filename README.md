# BidIt Frontend

BidIt is a simple online auction website. Sellers put items up for auction, bidders place bids, and the highest bidder wins when the time ends. Admins can manage users.

This is the frontend. It talks to the BidIt backend (Node.js, Express and MySQL) using `fetch()`, and all data is sent as JSON. Login is kept in a secure cookie set by the backend.

## Pages

- **Login / Sign up**: create an account as a bidder or a seller
- **Auctions**: see live and ended auctions, search and sort them
- **Item**: see an item, its bids, and place a bid
- **My bids**: see which auctions you are winning or lost (bidders)
- **Sell**: start a new auction or edit one (sellers)
- **Account**: change your username or password
- **Admin**: deactivate or restore users and see all bids (admins)

## Third-party plugins

- Bootstrap 5: page design and layout
- Bootstrap Icons: icons
- React 18: the auctions and item pages
- Babel Standalone: lets the browser read React code

All are loaded from a CDN, so nothing needs to be installed.

## How to run

1. Start MySQL.
2. Start the backend: open the backend folder and run `node server.js`.
3. Open this folder in VS Code.
4. Right-click `login.html` and choose **Open with Live Server**.
5. Use the site at `http://localhost:5500`.

The backend address is in `js/config.js`.