if (window.location.hostname === '127.0.0.1') {
  window.location.replace(window.location.href.replace('127.0.0.1', 'localhost'));
}

// Every fetch() is built from this address. 
const API = `http://localhost:5000`;
