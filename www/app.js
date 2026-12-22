// 문의를 화면 이동 없이 보낸다. 실패하면 쓴 내용이 그대로 남는다.
(function () {
  var form = document.getElementById('form'), say = document.getElementById('say'), done = document.getElementById('done');
  if (!form || !window.fetch || !window.AbortController) return;
  var button = form.querySelector('button'), label = button.textContent, busy = false;

  // 같은 문의를 다시 눌러도 메일이 두 통 가지 않게 하는 표. 내용을 고치면 새로 만든다.
  function newToken() {
    var bytes = crypto.getRandomValues(new Uint8Array(16));
    form.elements.token.value = Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }
  newToken();
  form.addEventListener('input', function () { if (!busy) newToken(); });

  function fail(message) {
    say.textContent = message + ' 쓰신 내용은 그대로 있습니다.';
    say.hidden = false;
    say.scrollIntoView({ block: 'nearest' });
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (busy) return;
    var body = new FormData(form), stop = new AbortController();
    var timer = setTimeout(function () { stop.abort(); }, 80000);
    busy = true; button.disabled = true; button.textContent = '보내는 중입니다'; say.hidden = true;
    form.querySelectorAll('input,textarea,select').forEach(function (el) { el.disabled = true; });
    fetch(form.getAttribute('action'), { method: 'POST', body: body, headers: { Accept: 'application/json' }, signal: stop.signal })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data.ok !== true || !data.number) { fail(data.message || '보내지 못했습니다.'); return; }
        document.getElementById('number').textContent = data.number;
        form.reset(); newToken(); form.hidden = true; done.hidden = false; done.focus();
      })
      .catch(function () { fail('접수됐는지 확인하지 못했습니다. 다시 보내기를 눌러주세요. 이미 접수됐다면 두 번 가지 않습니다.'); })
      .finally(function () {
        clearTimeout(timer); busy = false; button.disabled = false; button.textContent = say.hidden ? label : '다시 보내기';
        form.querySelectorAll('input,textarea,select').forEach(function (el) { el.disabled = false; });
      });
  });
  document.getElementById('again').addEventListener('click', function () { done.hidden = true; form.hidden = false; form.elements.name.focus(); });
})();


// 자리와 안주 고르기, 3D 골목. 글자를 먼저 보여준 뒤에 3D를 불러오고, 문제가 생기면 사진으로 바꾼다.
(function () {
  var SEATS = {
    all: ['골목', '좁은 골목의 2층 나무집입니다. 자리를 고르시면 안으로 들어갑니다.'],
    bar: ['다찌석', '숯불 바로 앞 여덟 자리. 굽는 대로 하나씩 놓아 드립니다.'],
    room: ['다다미방', '2층의 조용한 방. 신발을 벗고 네 분에서 여섯 분까지 앉습니다.'],
    tree: ['평상', '벚나무 아래 두 자리. 밤 10시까지 앉으실 수 있습니다.']
  }, DISH = { 1: 'skewer', 2: 'sashimi', 3: 'oden', 4: 'egg' };
  var root = document.documentElement, $ = function (id) { return document.getElementById(id); }, canvas = $('cv'), form = $('form'), message = form.elements.message, scene = null, seat = 'all', n = 1, filled = '';
  function name(i) { var r = document.querySelector('#lists [data-n="' + i + '"] b'); return r ? r.textContent : ''; }
  function mark(box, key) { $(box).querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.k === String(key))); }); }
  function tell() { $('nm').textContent = seat === 'all' ? '늦은등' : SEATS[seat][0] + (name(n) ? ', ' + name(n) : ''); $('tx').textContent = SEATS[seat][1]; if (message.value && message.value === filled) fill(form.elements.kind.value); }
  function sit(k) { seat = k; mark('ps', k); if (scene) scene.go(k); tell(); }
  // 골목 전체를 보는 중에 안주를 고르면 상이 보이도록 다찌석으로 들어간다.
  function serve(i, stay) { n = i; mark('pd', i); if (scene) scene.dish(DISH[i]); if (!stay && seat === 'all') sit('bar'); else tell(); }
  function slat(box, k, text, run) { var b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.textContent = text; b.addEventListener('click', run); $(box).appendChild(b); }
  Object.keys(SEATS).forEach(function (k) { slat('ps', k, SEATS[k][0], function () { sit(k); }); });
  // 차림표가 바뀐 뒤에 부른다. 사진 번호 1~4가 있는 안주만 나무 패로 나온다.
  window.refreshDishes = function () {
    var first = 0; $('pd').textContent = '';
    for (var i = 1; i <= 4; i++) if (name(i)) (function (i) { first = first || i; slat('pd', i, name(i), function () { serve(i); }); })(i);
    $('pd').hidden = !first; if (first) serve(name(n) ? n : first, true); sit(seat);
  };
  function fill(kind) {
    var one = kind === '자리 예약'; message.value = filled = '날짜와 시간: \n인원: ' + (one ? '\n자리: ' + (seat === 'all' ? '아무 자리나 좋습니다' : SEATS[seat][0]) + (name(n) ? '\n먼저 올릴 안주: ' + name(n) : '') : '\n못 드시는 것: ');
    message.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function check() { message.setCustomValidity(/^날짜와 시간:[ \t]*$/m.test(message.value) ? '날짜와 시간을 적어 주세요.' : /^인원:[ \t]*$/m.test(message.value) ? '인원을 적어 주세요.' : ''); }
  message.addEventListener('input', check); form.addEventListener('reset', function () { setTimeout(function () { filled = ''; check(); }); });
  message.addEventListener('focus', function () { if (!message.value && form.elements.kind.value !== '그 밖의 문의') fill(form.elements.kind.value); });
  form.elements.kind.addEventListener('change', function () { if (!message.value || message.value === filled) { if (this.value === '그 밖의 문의') { message.value = filled = ''; check(); } else fill(this.value); } });
  function ask() { form.elements.kind.value = '자리 예약'; if (!message.value || message.value === filled) fill('자리 예약'); $('ask').scrollIntoView(); }
  $('take').addEventListener('click', ask); document.querySelectorAll('[data-seat]').forEach(function (b) { b.addEventListener('click', function () { sit(b.dataset.seat); ask(); }); });
  window.refreshDishes();
  function flat() { scene = null; root.classList.remove('d3'); }
  if (!root.classList.contains('d3')) return;
  function load() {
    var font = document.fonts ? Promise.race([document.fonts.load('400 40px Dokdo', '늦은등꼬치회어묵달걀말이가지구이주먹밥절임국수').catch(function () {}), new Promise(function (r) { setTimeout(r, 2500); })]) : null;
    Promise.all([import('./scene.js'), font]).then(function (all) { return all[0].start(canvas, { sign: '늦은등', still: matchMedia('(prefers-reduced-motion: reduce)').matches, onLost: flat }); }).then(function (s) { scene = s; scene.dish(DISH[n]); if (seat !== 'all') scene.go(seat); canvas.classList.add('on'); }).catch(flat);
  }
  if (document.readyState === 'complete') load(); else addEventListener('load', load);
})();

// 엑셀 파일이나 구글 시트에 적은 메뉴와 소식을 보여준다. 읽지 못하면 index.html 에 적힌 내용이 그대로 남는다.
(function () {
  if (!window.fetch) return;
  var last = '';
  // 시트에 적힌 글은 태그로 해석하지 않고 글자로만 넣는다.
  function add(parent, tag, text, name) {
    var el = document.createElement(tag);
    if (text) el.textContent = text;
    if (name) el.className = name;
    parent.appendChild(el);
    return el;
  }
  // 분류마다 한 묶음으로 나온다. 사진 번호 1~4가 있으면 첫 화면의 나무 패와 이어진다.
  function drawMenu(items) {
    var box = document.getElementById('lists'), lists = {}; box.textContent = '';
    items.forEach(function (item) {
      var price = item.soldout ? '품절' : /^[\d,]+$/.test(item.price) ? Number(item.price.replace(/,/g, '')).toLocaleString('ko-KR') + '원' : item.price, key = '$' + item.group;
      if (!lists[key]) { var part = add(box, 'div'); if (item.group) add(part, 'h3', item.group); lists[key] = add(part, 'ul'); }
      var li = add(lists[key], 'li'); if (item.photo) li.dataset.n = item.photo; add(li, 'b', item.name); add(li, 'span', price, 'p'); add(li, 'span', item.text, 'd');
    });
    window.refreshDishes();
  }
  function drawNews(items) {
    var section = document.getElementById('news'), box = section.querySelector('.two > div'), notice = document.getElementById('notice'), top = null;
    box.textContent = ''; section.hidden = !items.length;
    document.querySelector('header nav a[href="#news"]').hidden = !items.length;
    items.forEach(function (item) {
      var one = add(box, 'details'), head = add(one, 'summary', item.title);
      if (item.date) add(head, 'span', item.date);
      if (item.text) add(one, 'p', item.text);
      if (item.top && !top) top = { title: item.title, one: one };
    });
    notice.hidden = !top;
    if (top) { notice.textContent = top.title; notice.onclick = function () { top.one.open = true; }; }
  }
  function draw(data) {
    var now = JSON.stringify([data.menu, data.news]);
    if (now !== last) { last = now; if (data.menu) drawMenu(data.menu); if (data.news) drawNews(data.news); }
    return data;
  }
  function read(url) { return fetch(url, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(draw); }
  // 읽어 둔 내용을 먼저 보여준다. 구글 시트를 쓰고 1분이 지난 것이면 시트를 다시 읽는다.
  read('content.php').then(function (data) { if (data.more) return read('content.php?refresh=1'); }).catch(function () {});
})();
