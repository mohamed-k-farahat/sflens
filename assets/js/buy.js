// The buy page: Paddle's checkout for SF Lens Premium. SF Lens opens it as
// buy.html?plan=monthly|yearly|team&uid=<account id, when signed in>&code=<founders code>; the account id goes to Paddle as
// custom data so the licence server can turn Premium on for that account. Without it, the server
// matches the purchase by the email used at checkout when you sign in.
(function () {
  // Paddle sandbox while testing; for live, the live client-side token and price ids
  // (license-server/scripts/paddle-setup.mjs --live prints them).
  var PADDLE = {
    env: 'sandbox',
    // client-side tokens are public by design (Paddle → Developer tools → Authentication)
    token: 'test_013bbe93a3279360b062a0eed52',
    prices: {
      monthly: 'pri_01m93x886ygp9m7xs5qjkzwt9h',
      yearly: 'pri_01m93x88dgs8q4bz46gqzn95z8',
      team: 'pri_01m93x88k2mjhjp9tt81fxdye8'
    }
  };

  var params = new URLSearchParams(location.search);
  var uid = /^[A-Za-z0-9_-]{16,64}$/.test(params.get('uid') || '') ? params.get('uid') : '';
  // a founders code from SF Lens (beta users: 50% off for life), filled in at checkout
  var code = /^[A-Z0-9]{4,32}$/.test(params.get('code') || '') ? params.get('code') : '';
  if (code) {
    document.getElementById('buyFounder').hidden = false;
    document.getElementById('buyFounderCode').textContent = code;
  }
  var btn = document.getElementById('buyBtn');
  var note = document.getElementById('buyNote');
  var seatsRow = document.querySelector('.buy-seats');
  var seats = document.getElementById('buySeats');
  var radios = document.querySelectorAll('input[name=plan]');

  var start = params.get('plan');
  radios.forEach(function (r) {
    if (r.value === start) r.checked = true;
    r.addEventListener('change', sync);
  });
  function plan() {
    var r = document.querySelector('input[name=plan]:checked');
    return r ? r.value : 'yearly';
  }
  function sync() {
    seatsRow.hidden = plan() !== 'team';
  }
  sync();

  if (!window.Paddle || !PADDLE.token) {
    btn.disabled = true;
    note.textContent = 'Checkout isn’t open yet. Please try again soon.';
    return;
  }
  if (PADDLE.env === 'sandbox') window.Paddle.Environment.set('sandbox');
  window.Paddle.Initialize({
    token: PADDLE.token,
    eventCallback: function (e) {
      if (e && e.name === 'checkout.completed') {
        document.getElementById('buyDone').hidden = false;
        if (uid) document.getElementById('buyDoneText').textContent = 'Go back to SF Lens: Premium turns on by itself in a few seconds. Your receipt is on its way from Paddle.';
        btn.hidden = true;
      }
    }
  });

  btn.addEventListener('click', function () {
    var p = plan();
    var quantity = p === 'team' ? Math.min(500, Math.max(2, parseInt(seats.value, 10) || 2)) : 1;
    var opts = { items: [{ priceId: PADDLE.prices[p], quantity: quantity }], settings: { displayMode: 'overlay', theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light' } };
    if (uid) opts.customData = { uid: uid };
    if (code) opts.discountCode = code;
    window.Paddle.Checkout.open(opts);
  });
})();
