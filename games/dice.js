/*
 * games/dice.js — サイコロの盤面(大小:3つのサイコロの合計で当てる)
 * hidden: true … ふだんは作成ツールのゲーム一覧に出ない(特別なファイルを開いたときだけ使う)
 * ルール:合計11〜17は「大」、4〜10は「小」。ゾロ目(3つとも同じ)のときは、大も小もはずれ。
 */
(function () {
  'use strict';

  const KINDS = { big: { label: '大', min: 11, max: 17 }, small: { label: '小', min: 4, max: 10 } };
  const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };

  function parseDice(text) {
    const d = String(text || '').split(/[\s,、]+/).filter(Boolean).map(Number);
    if (d.length !== 3 || d.some((n) => !Number.isInteger(n) || n < 1 || n > 6)) return null;
    return d;
  }
  const isTriple = (d) => d[0] === d[1] && d[1] === d[2];
  const total = (d) => d[0] + d[1] + d[2];

  /** 賭け先 kind が、出た目 d で当たるか(ゾロ目は必ずはずれ) */
  function betWins(kind, d) {
    if (!d || isTriple(d)) return false;
    const k = KINDS[kind];
    return !!k && total(d) >= k.min && total(d) <= k.max;
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function face(n) {
    const f = el('div', 'dc-die');
    for (let i = 1; i <= 9; i++) f.append(el('span', PIPS[n].indexOf(i) >= 0 ? 'dc-pip' : 'dc-pip dc-off'));
    if (n === 1) f.classList.add('dc-one');
    return f;
  }

  const DiceGame = {
    id: 'dice',
    name: 'サイコロ(大小)',
    hidden: true,

    targets: [
      { id: 'table', label: 'テーブル全体' },
      { id: 'dice', label: 'サイコロ(3つ)' },
      { id: 'total', label: '出た目の合計' },
      { id: 'bet-small', label: '「小」のマス' },
      { id: 'bet-big', label: '「大」のマス' },
      { id: 'chip-count', label: '持ちチップ' },
      { id: 'btn-roll', label: 'ふるボタン' }
    ],

    actions: [
      { id: 'bet', label: 'チップを置く(ベット)', demo: true, input: true, target: 'bet-big', sound: 'chip',
        params: [
          { key: 'kind', label: '賭ける場所', type: 'select', options: [['big', '大(合計11〜17)'], ['small', '小(合計4〜10)']], default: 'big' },
          { key: 'amount', label: '置くチップ', type: 'number', default: 10, min: 1 }
        ] },
      { id: 'roll', label: 'サイコロをふる', demo: true, input: true, target: 'btn-roll', sound: 'auto',
        params: [{ key: 'dice', label: '出る目(3つ)', type: 'text', default: '4 5 6', help: '1〜6を空白区切りで3つ。例:4 5 6' }] },
      { id: 'settle', label: '当たりを判定してチップを払う', demo: true, input: false, target: 'total', sound: 'auto', params: [] },
      { id: 'clear', label: '片付けて次のゲームへ', demo: true, input: false, target: 'table', sound: 'chip', params: [] }
    ],

    setupFields: [
      { key: 'chips', label: '最初の持ちチップ', type: 'number', default: 100, min: 0 }
    ],

    parseDice, isTriple, betWins, total,

    matchInput(action, params, detail) {
      if (action !== 'bet') return true;
      return detail.kind === params.kind;
    },
    targetFor(action, params) { return action === 'bet' ? 'bet-' + (params.kind || 'big') : null; },
    inputLabel(action, params) {
      if (action === 'bet') return '「' + ((KINDS[params.kind] || KINDS.big).label) + '」にベット';
      if (action === 'roll') return 'サイコロをふる';
      return null;
    },

    create(root, setup, ctx) {
      const S = { chips: Number.isFinite(Number((setup || {}).chips)) ? Number(setup.chips) : 100, bets: [], dice: null, settled: false, inputHandler: null };

      root.innerHTML = '';
      const table = el('div', 'dc-table');
      table.dataset.target = 'table';
      const cup = el('div', 'dc-dice');
      cup.dataset.target = 'dice';
      const totalEl = el('div', 'dc-total', '合計 -');
      totalEl.dataset.target = 'total';
      const banner = el('div', 'bj-banner');
      const spots = el('div', 'dc-spots');
      const spot = {};
      ['small', 'big'].forEach((k) => {
        const b = el('button', 'dc-spot dc-' + k);
        b.type = 'button';
        b.dataset.target = 'bet-' + k;
        b.append(el('span', 'dc-spot-label', KINDS[k].label), el('span', 'dc-spot-sub', '合計 ' + KINDS[k].min + '〜' + KINDS[k].max));
        b.addEventListener('click', () => { if (S.inputHandler) S.inputHandler('bet', { kind: k }); });
        spot[k] = b;
        spots.append(b);
      });
      const note = el('div', 'dc-note', '配当 1倍');
      const info = el('div', 'rl-info');
      const chipCount = el('div', 'bj-chipcount');
      chipCount.dataset.target = 'chip-count';
      info.append(chipCount);
      table.append(cup, totalEl, banner, spots, note, info);

      const controls = el('div', 'rl-controls');
      const roll = el('button', 'bj-btn rl-spin-btn', 'ふる');
      roll.type = 'button';
      roll.dataset.target = 'btn-roll';
      roll.addEventListener('click', () => { if (S.inputHandler) S.inputHandler('roll', {}); });
      controls.append(roll);
      root.append(table, controls);

      function drawDice(d) {
        cup.innerHTML = '';
        (d || [1, 1, 1]).forEach((n) => cup.append(face(n)));
        cup.classList.toggle('dc-empty', !d);
      }
      function render() {
        chipCount.textContent = '持ちチップ ' + S.chips;
        Object.keys(spot).forEach((k) => {
          const old = spot[k].querySelector('.rl-chip');
          if (old) old.remove();
          const b = S.bets.find((x) => x.kind === k);
          if (b) { const c = el('span', 'rl-chip', String(b.amount)); if (b.state) c.classList.add('rl-chip-' + b.state); spot[k].append(c); }
        });
      }
      function showBanner(text, kind) {
        banner.textContent = text || '';
        banner.className = 'bj-banner' + (text ? ' bj-show' : '') + (kind ? ' bj-banner-' + kind : '');
      }
      function wait(ms, o) {
        if (!o.animate) return Promise.resolve();
        return new Promise((r) => setTimeout(r, ms / (o.speed || 1)));
      }

      const performers = {
        async bet(p, o) {
          if (S.settled) throw new Error('先に「片付けて次のゲームへ」を入れてください');
          const kind = KINDS[p.kind] ? p.kind : 'big';
          const a = Math.max(1, Number(p.amount) || 10);
          if (S.chips < a) throw new Error('持ちチップが足りません');
          S.chips -= a;
          const same = S.bets.find((b) => b.kind === kind);
          if (same) same.amount += a; else S.bets.push({ kind, amount: a });
          ctx.sfx('chip');
          render();
          await wait(300, o);
        },
        async roll(p, o) {
          if (S.settled) throw new Error('先に「片付けて次のゲームへ」を入れてください');
          const d = parseDice(p.dice);
          if (!d) throw new Error('出る目は1〜6を3つ、空白区切りで書いてください(例:4 5 6)');
          showBanner('');
          if (o.animate) {
            ctx.sfx('knock');
            cup.classList.add('dc-shake');
            for (let i = 0; i < 8; i++) { drawDice([1 + (i * 5) % 6, 1 + (i * 3 + 2) % 6, 1 + (i + 4) % 6]); await wait(90, o); }
            cup.classList.remove('dc-shake');
          }
          S.dice = d;
          drawDice(d);
          totalEl.textContent = '合計 ' + total(d) + (isTriple(d) ? ' ・ ゾロ目' : (total(d) >= 11 ? ' ・ 大' : ' ・ 小'));
          ctx.sfx('tap');
          await wait(450, o);
        },
        async settle(p, o) {
          if (!S.dice) throw new Error('まだサイコロをふっていません');
          if (S.settled) throw new Error('このゲームの判定はもう終わっています');
          if (!S.bets.length) throw new Error('チップが置かれていません');
          let gained = 0;
          S.bets.forEach((b) => {
            if (betWins(b.kind, S.dice)) { b.state = 'win'; S.chips += b.amount * 2; gained += b.amount; }
            else { b.state = 'lose'; gained -= b.amount; }
          });
          S.settled = true;
          render();
          if (gained > 0) { showBanner('当たり! +' + gained, 'win'); ctx.sfx('win'); }
          else { showBanner(isTriple(S.dice) ? 'ゾロ目 … はずれ' : 'はずれ', 'lose'); ctx.sfx('lose'); }
          if (ctx.report) ctx.report({ game: 'dice', win: gained > 0, dice: S.dice.join(' '), triple: isTriple(S.dice) });
          await wait(900, o);
        },
        async clear(p, o) {
          S.bets = [];
          S.dice = null;
          S.settled = false;
          totalEl.textContent = '合計 -';
          showBanner('');
          drawDice(null);
          render();
          await wait(250, o);
        }
      };

      drawDice(null);
      render();
      return {
        async perform(id, params, o) {
          const fn = performers[id];
          if (!fn) throw new Error('この盤面にない動きです:' + id);
          await fn(params || {}, o || { animate: true, speed: 1 });
        },
        target(id) { return root.querySelector('[data-target="' + id + '"]'); },
        setInput(handler) { S.inputHandler = handler; root.classList.toggle('bj-input', !!handler); },
        destroy() { root.innerHTML = ''; }
      };
    }
  };

  window.CasinoGames = window.CasinoGames || {};
  window.CasinoGames.dice = DiceGame;
})();
