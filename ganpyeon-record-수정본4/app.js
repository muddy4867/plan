// 간편기록: 기록은 이 기기(브라우저)에만 저장됩니다.
(function () {
  'use strict';

  var KEY = 'ganpyeon-record-v1';
  var DEFAULT_NOTICE = '결석신고서 제출해주세요.';
  var HINT = { att: '5번 질병결석', guide: '7번 모둠 발표를 잘함' };

  var data = load();
  var ui = { sec: 'att', view: 'list', editId: null, fWho: '', fDate: '', month: firstOfMonth(new Date()) };

  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY));
      if (d && Array.isArray(d.att) && Array.isArray(d.guide)) {
        if (typeof d.notice !== 'string') d.notice = DEFAULT_NOTICE;
        tidyWho(d.att); tidyWho(d.guide);
        return d;
      }
    } catch (e) {}
    return { att: [], guide: [], notice: DEFAULT_NOTICE };
  }
  // 예전 기록의 번호를 「5번」 꼴로 맞춥니다: "5" → 5번, "5번질병결석"(종류 빈칸) → 5번 / 질병결석
  function tidyWho(rows) {
    rows.forEach(function (r) {
      var n = String(r.who).match(/^(\d{1,2})\s*번?\s*(.*)$/);
      if (!n) return;
      r.who = n[1] + '번';
      if (n[2] && !r.what) r.what = n[2].trim();
    });
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(data)); }

  function $(id) { return document.getElementById(id); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(dt) { return dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate()); }
  function firstOfMonth(dt) { return new Date(dt.getFullYear(), dt.getMonth(), 1); }
  function md(isoDate) { var p = isoDate.split('-'); return +p[1] + '/' + +p[2]; }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  // 연도는 학기 기준: 1학기 3~8월, 2학기 9월~다음 해 2월.
  // 지금 학기에 들어가는 달이면 지금 학기로, 아니면 바로 앞 학기로 봅니다.
  function semYear(mon, today) {
    var y = today.getFullYear(), tm = today.getMonth() + 1;
    if (tm >= 3 && tm <= 8) {               // 지금 1학기
      if (mon >= 3 && mon <= 8) return y;   // 이번 1학기
      return mon >= 9 ? y - 1 : y;          // 앞 2학기
    }
    if (tm === 2 && mon === 3) return y;    // 2월에 쓴 3월은 다가오는 새 학년
    var a = tm >= 9 ? y : y - 1;            // 지금 2학기 (a년 9월 ~ a+1년 2월)
    if (mon >= 9) return a;
    if (mon <= 2) return a + 1;
    return a;                               // 앞 1학기 (a년 3~8월)
  }

  // "12/3 5번 질병결석", "어제 5번 질병결석" 또는 "5번 질병결석" → { date, who, what }
  function parse(txt) {
    var today = new Date();
    var date = iso(today);
    var rest = txt.trim();
    var m = rest.match(/^(\d{1,2})[\/.](\d{1,2})\.?\s+(.*)$/);
    if (m) {
      var mon = +m[1], day = +m[2];
      if (mon >= 1 && mon <= 12 && day >= 1 && day <= 31) {
        date = iso(new Date(semYear(mon, today), mon - 1, day));
        rest = m[3].trim();
      }
    } else {
      // "어제 5번 질병결석"처럼 말로 쓴 날짜
      var w = rest.match(/^(오늘|어제|그제|그저께)\s*(.*)$/);
      if (w) {
        var back = { '오늘': 0, '어제': 1, '그제': 2, '그저께': 2 }[w[1]];
        date = iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() - back));
        rest = w[2].trim();
      }
    }
    // 앞의 숫자는 번호로 나눕니다: "5질병결석", "5 질병결석", "5번질병결석" → 5번 / 질병결석
    var n = rest.match(/^(\d{1,2})\s*번?\s*(.*)$/);
    if (n) return { date: date, who: n[1] + '번', what: n[2].trim() };
    var sp = rest.indexOf(' ');
    return { date: date, who: sp < 0 ? rest : rest.slice(0, sp), what: sp < 0 ? '' : rest.slice(sp + 1).trim() };
  }

  function list() { return data[ui.sec]; }
  function sorted() {
    return list().slice().sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.t < b.t ? 1 : -1);
    });
  }
  function shown() {
    return sorted().filter(function (r) {
      return (!ui.fWho || r.who === ui.fWho) && (!ui.fDate || r.date === ui.fDate);
    });
  }
  function whoNum(w) { var n = parseInt(w, 10); return isNaN(n) ? 9999 : n; }

  // ---------- 그리기 ----------
  function render() {
    document.querySelectorAll('.tab').forEach(function (b) { b.classList.toggle('on', b.dataset.sec === ui.sec); });
    var left = list().filter(function (r) { return !r.nice; }).length;
    $('left').textContent = '나이스 안 옮김 ' + left + '건';
    $('left').classList.toggle('has', left > 0);

    $('text').placeholder = HINT[ui.sec];
    $('editbar').hidden = !ui.editId;

    var isAtt = ui.sec === 'att';
    $('views').hidden = !isAtt;
    var view = isAtt ? ui.view : 'list';
    document.querySelectorAll('.view').forEach(function (b) { b.classList.toggle('on', b.dataset.view === view); });
    $('cal').hidden = view !== 'cal';
    $('list').hidden = view !== 'list';
    $('notice').hidden = !isAtt;
    if (document.activeElement !== $('noticeText')) $('noticeText').value = data.notice;

    if (view === 'cal') renderCal(); else renderList();
  }

  function options(sel, first, values, current) {
    sel.innerHTML = '';
    var o = document.createElement('option'); o.value = ''; o.textContent = first; sel.appendChild(o);
    values.forEach(function (v) {
      var op = document.createElement('option'); op.value = v.value; op.textContent = v.label; sel.appendChild(op);
    });
    sel.value = current;
  }

  function renderList() {
    var whos = Array.from(new Set(list().map(function (r) { return r.who; })))
      .sort(function (a, b) { return whoNum(a) - whoNum(b) || (a < b ? -1 : 1); });
    var dates = Array.from(new Set(sorted().map(function (r) { return r.date; })));
    if (ui.fWho && whos.indexOf(ui.fWho) < 0) ui.fWho = '';
    if (ui.fDate && dates.indexOf(ui.fDate) < 0) ui.fDate = '';
    options($('fwho'), '학생 전체', whos.map(function (w) { return { value: w, label: w }; }), ui.fWho);
    options($('fdate'), '날짜 전체', dates.map(function (d) { return { value: d, label: md(d) }; }), ui.fDate);

    var box = $('rows');
    box.innerHTML = '';
    var rows = shown();
    if (!rows.length) {
      var e = document.createElement('div'); e.className = 'empty';
      e.textContent = list().length ? '기록이 없어요.' : '위 칸에 「' + HINT[ui.sec] + '」처럼 한 줄 쓰고 저장하세요.';
      box.appendChild(e);
      return;
    }
    rows.forEach(function (r) {
      var row = document.createElement('div');
      row.className = 'row' + (r.id === ui.editId ? ' editing' : '');

      var main = document.createElement('button');
      main.className = 'rowMain';
      main.type = 'button';
      [['date', md(r.date)], ['who', r.who], ['what', r.what]].forEach(function (p) {
        var s = document.createElement('span'); s.className = p[0]; s.textContent = p[1]; main.appendChild(s);
      });
      main.onclick = function () { startEdit(r); };

      var chk = document.createElement('button');
      chk.type = 'button';
      chk.className = 'check' + (r.nice ? ' on' : '');
      chk.setAttribute('aria-label', '나이스에 옮김 표시');
      chk.setAttribute('aria-pressed', r.nice ? 'true' : 'false');
      chk.innerHTML = '<span class="box"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg></span>';
      chk.onclick = function () { r.nice = !r.nice; save(); render(); };

      row.appendChild(main);
      row.appendChild(chk);
      box.appendChild(row);
    });
  }

  function renderCal() {
    var y = ui.month.getFullYear(), m = ui.month.getMonth();
    $('monthLabel').textContent = y + '년 ' + (m + 1) + '월';
    var grid = $('grid');
    grid.innerHTML = '';
    var first = new Date(y, m, 1).getDay();
    var days = new Date(y, m + 1, 0).getDate();
    var todayIso = iso(new Date());
    for (var i = 0; i < first; i++) grid.appendChild(document.createElement('span'));
    for (var d = 1; d <= days; d++) {
      var dIso = y + '-' + pad(m + 1) + '-' + pad(d);
      var hits = data.att.filter(function (r) { return r.date === dIso; }).map(function (r) { return r.who; });
      var tags = hits.length > 2 ? [hits[0], hits[1], '+' + (hits.length - 2)] : hits;
      var cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'cell' + (dIso === todayIso ? ' today' : '');
      var dn = document.createElement('span'); dn.className = 'd'; dn.textContent = d; cell.appendChild(dn);
      tags.forEach(function (t) { var s = document.createElement('span'); s.className = 't'; s.textContent = t; cell.appendChild(s); });
      cell.onclick = (function (dateIso) {
        return function () { ui.view = 'list'; ui.fDate = dateIso; ui.fWho = ''; render(); };
      })(dIso);
      grid.appendChild(cell);
    }
  }

  // ---------- 동작 ----------
  function startEdit(r) {
    ui.editId = r.id;
    $('text').value = md(r.date) + ' ' + r.who + (r.what ? ' ' + r.what : '');
    $('text').focus();
    render();
  }
  function stopEdit() { ui.editId = null; $('text').value = ''; render(); }

  $('form').onsubmit = function (e) {
    e.preventDefault();
    var txt = $('text').value;
    if (!txt.trim()) return;
    var p = parse(txt);
    if (!p.who) return;   // "어제"만 쓰면 저장하지 않음
    if (ui.editId) {
      list().forEach(function (r) { if (r.id === ui.editId) { r.date = p.date; r.who = p.who; r.what = p.what; } });
    } else {
      list().push({ id: newId(), t: Date.now(), date: p.date, who: p.who, what: p.what, nice: false });
    }
    save();
    ui.editId = null;
    ui.fWho = ''; ui.fDate = '';   // 저장하면 걸러보기를 풀어 방금 쓴 줄이 보이게
    $('text').value = '';
    render();
  };

  $('del').onclick = function () {
    if (!confirm('이 기록을 지울까요?')) return;
    data[ui.sec] = list().filter(function (r) { return r.id !== ui.editId; });
    save();
    stopEdit();
  };
  $('cancel').onclick = stopEdit;

  document.querySelectorAll('.tab').forEach(function (b) {
    b.onclick = function () { ui.sec = b.dataset.sec; ui.fWho = ''; ui.fDate = ''; stopEdit(); };
  });
  document.querySelectorAll('.view').forEach(function (b) {
    b.onclick = function () {
      ui.view = b.dataset.view;
      if (ui.view === 'cal') { ui.fWho = ''; ui.fDate = ''; }   // 달력에서는 전체 기록을 엑셀로 받게
      render();
    };
  });
  $('prev').onclick = function () { ui.month = new Date(ui.month.getFullYear(), ui.month.getMonth() - 1, 1); render(); };
  $('next').onclick = function () { ui.month = new Date(ui.month.getFullYear(), ui.month.getMonth() + 1, 1); render(); };
  $('fwho').onchange = function () { ui.fWho = this.value; render(); };
  $('fdate').onchange = function () { ui.fDate = this.value; render(); };

  $('noticeText').oninput = function () { data.notice = this.value; save(); };
  // 「복사」를 누르면 안내문이 복사됩니다. 칸은 고치기만 합니다.
  var copiedTimer;
  $('copy').onclick = function () {
    var txt = data.notice;
    if (!txt.trim()) return;
    function done() {
      $('copy').textContent = '복사됨';
      clearTimeout(copiedTimer);
      copiedTimer = setTimeout(function () { $('copy').textContent = '복사'; }, 1500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done, fallback);
    } else fallback();
    function fallback() { var t = $('noticeText'); t.focus(); t.select(); try { document.execCommand('copy'); done(); } catch (e) {} t.blur(); }
  };

  // 엑셀에서 열리는 CSV(한글 깨짐 방지 BOM 포함). 지금 걸러 놓은 기록만 내려받습니다.
  $('excel').onclick = function () {
    var rows = shown().slice().reverse();
    if (!rows.length) { alert('내려받을 기록이 없어요.'); return; }
    var head = ui.sec === 'att' ? ['날짜', '번호', '종류', '나이스'] : ['날짜', '번호', '내용', '나이스'];
    var cell = function (v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var lines = [head.join(',')].concat(rows.map(function (r) {
      return [r.date, r.who, r.what, r.nice ? '옮김' : ''].map(cell).join(',');
    }));
    var blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    // 한글 파일 이름은 일부 브라우저에서 'download'로 바뀌어 영문으로 씁니다.
    a.download = (ui.sec === 'att' ? 'attendance' : 'guidance') + '_' + iso(new Date()) + '.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };

  $('reload').onclick = function () { location.reload(); };

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }

  render();
})();
