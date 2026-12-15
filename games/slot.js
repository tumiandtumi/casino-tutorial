/*
 * games/slot.js — スロットの盤面(3リール)
 * hidden: true … ふだんは作成ツールのゲーム一覧に出ない(特別なファイルを開いたときだけ使う)
 * 形は blackjack.js と同じ(targets / actions / setupFields / create)。
 */
(function () {
  'use strict';

  const SYMBOLS = {
    SEVEN: { label: '7', name: 'セブン', pay: 50 },
    BAR: { label: 'BAR', name: 'バー', pay: 20 },
    BELL: { label: '🔔', name: 'ベル', pay: 10 },
    CHERRY: { label: '🍒', name: 'チェリー', pay: 5 },
    LEMON: { label: '🍋', name: 'レモン', pay: 3 },
    LUCKY: { label: '🐰', name: 'ラッキー', pay: 0 },
    FACE: { label: '', name: '？？？', pay: 0, cls: 'sl-sym-face' }
  };
  const ALIAS = { '7': 'SEVEN', '🔔': 'BELL', '🍒': 'CHERRY', '🍋': 'LEMON', '🐰': 'LUCKY' };
  const STRIP = ['SEVEN', 'CHERRY', 'BELL', 'LEMON', 'BAR', 'CHERRY', 'BELL', 'LEMON'];

  function parseReels(text) {
    const parts = String(text || '').split(/[\s,、]+/).filter(Boolean).map((p) => {
      const u = p.toUpperCase();
      return ALIAS[p] || ALIAS[u] || (SYMBOLS[u] ? u : null);
    });
    if (parts.length !== 3 || parts.some((p) => !p)) return null;
    return parts;
  }

  /** 3つそろえば当たり。🐰(ラッキー)が1つでも出たら、はずれ */
  function evalReels(r) {
    if (!r) return { win: false };
    if (r.indexOf('LUCKY') >= 0) return { win: false, lucky: true };
    if (r.indexOf('FACE') >= 0) return { win: false, face: true };
    if (r[0] === r[1] && r[1] === r[2]) return { win: true, mult: SYMBOLS[r[0]].pay, sym: r[0] };
    return { win: false };
  }

  /** リールの1マスに絵柄を出す(FACE だけは絵で描く) */
  function setSym(f, key) {
    const d = SYMBOLS[key];
    f.textContent = d.label;
    f.className = 'sl-face' + (d.cls ? ' ' + d.cls : '');
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  const SlotGame = {
    id: 'slot',
    name: 'スロット',
    hidden: true,

    targets: [
      { id: 'table', label: '台全体' },
      { id: 'reels', label: 'リール(3つ)' },
      { id: 'reel-1', label: '左のリール' },
      { id: 'reel-2', label: '真ん中のリール' },
      { id: 'reel-3', label: '右のリール' },
      { id: 'paytable', label: '配当表' },
      { id: 'history', label: 'さいきんの結果' },
      { id: 'chip-count', label: '持ちチップ' },
      { id: 'btn-bet', label: 'ベットボタン' },
      { id: 'btn-spin', label: 'スピンボタン' }
    ],

    actions: [
      { id: 'bet', label: 'ベットする', demo: true, input: true, target: 'btn-bet', sound: 'chip',
        params: [{ key: 'amount', label: '賭けるチップ', type: 'number', default: 10, min: 1 }] },
      { id: 'spin', label: 'スピン(リールを回す)', demo: true, input: true, target: 'btn-spin', sound: 'spin',
        params: [{ key: 'reels', label: '止まる絵柄(左 真ん中 右)', type: 'text', default: 'BELL BELL BELL',
          help: 'SEVEN(7) BAR BELL(🔔) CHERRY(🍒) LEMON(🍋) LUCKY(🐰) を空白区切りで3つ' }] },
      { id: 'settle', label: '当たりを判定してチップを払う', demo: true, input: false, target: 'reels', sound: 'auto', params: [] },
      { id: 'clear', label: '片付けて次のゲームへ', demo: true, input: false, target: 'table', sound: 'chip', params: [] }
    ],

    setupFields: [
      { key: 'chips', label: '最初の持ちチップ', type: 'number', default: 100, min: 0 },
      { key: 'history', label: 'さいきんの結果(台に表示)', type: 'text', default: '',
        help: '「|」で区切って書くと、台の下に並びます' }
    ],

    parseReels,
    evalReels,
    SYMBOLS,

    create(root, setup, ctx) {
      const opts = setup || {};
      const S = {
        chips: Number.isFinite(Number(opts.chips)) ? Number(opts.chips) : 100,
        bet: 0, result: null, settled: false, inputHandler: null
      };

      root.innerHTML = '';
      const table = el('div', 'sl-table');
      table.dataset.target = 'table';

      const pay = el('div', 'sl-pay');
      pay.dataset.target = 'paytable';
      ['SEVEN', 'BAR', 'BELL', 'CHERRY', 'LEMON'].forEach((k) => {
        const row = el('div', 'sl-pay-row');
        row.append(el('span', 'sl-pay-sym', SYMBOLS[k].label + SYMBOLS[k].label + SYMBOLS[k].label), el('span', 'sl-pay-x', '×' + SYMBOLS[k].pay));
        pay.append(row);
      });

      const machine = el('div', 'sl-machine');
      const reelsBox = el('div', 'sl-reels');
      reelsBox.dataset.target = 'reels';
      const reels = [0, 1, 2].map((i) => {
        const r = el('div', 'sl-reel');
        r.dataset.target = 'reel-' + (i + 1);
        const face = el('div', 'sl-face');
        setSym(face, STRIP[i * 2]);
        r.append(face);
        reelsBox.append(r);
        return face;
      });
      const banner = el('div', 'bj-banner');
      machine.append(reelsBox, banner);

      const info = el('div', 'rl-info');
      const chipCount = el('div', 'bj-chipcount');
      chipCount.dataset.target = 'chip-count';
      const betTotal = el('div', 'rl-bettotal');
      info.append(chipCount, betTotal);

      const hist = el('div', 'sl-history');
      hist.dataset.target = 'history';
      const lines = String(opts.history || '').split('|').map((x) => x.trim()).filter(Boolean);
      if (lines.length) {
        hist.append(el('div', 'sl-history-title', 'さいきんの結果'));
        lines.forEach((l, i) => { const d = el('div', 'sl-history-row', l); d.dataset.secret = 'history-' + (i + 1); hist.append(d); });
      }

      table.append(pay, machine, info, hist);

      const controls = el('div', 'bj-controls sl-controls');
      [['bet', 'ベット'], ['spin', 'スピン']].forEach(([id, label]) => {
        const b = el('button', 'bj-btn', label);
        b.type = 'button';
        b.dataset.target = 'btn-' + id;
        b.addEventListener('click', () => { if (S.inputHandler) S.inputHandler(id, {}); });
        controls.append(b);
      });
      root.append(table, controls);

      function render() {
        chipCount.textContent = '持ちチップ ' + S.chips;
        betTotal.textContent = 'ベット ' + S.bet;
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
          const a = Math.max(1, Number(p.amount) || 10);
          if (S.chips < a) throw new Error('持ちチップが足りません');
          S.chips -= a;
          S.bet += a;
          ctx.sfx('chip');
          render();
          await wait(300, o);
        },
        async spin(p, o) {
          if (!S.bet) throw new Error('先にベットしてください');
          if (S.settled) throw new Error('先に「片付けて次のゲームへ」を入れてください');
          const r = parseReels(p.reels);
          if (!r) throw new Error('止まる絵柄は3つ、空白区切りで書いてください(例:BELL BELL BELL)');
          showBanner('');
          if (o.animate) {
            ctx.sfx('spin');
            let k = 0;
            const timer = setInterval(() => { k++; reels.forEach((f, i) => { if (!f.dataset.stop) setSym(f, STRIP[(k + i * 3) % STRIP.length]); }); }, 70);
            reels.forEach((f) => { delete f.dataset.stop; f.parentNode.classList.add('sl-spinning'); });
            for (let i = 0; i < 3; i++) {
              await wait(700 + i * 380, o);
              reels[i].dataset.stop = '1';
              setSym(reels[i], r[i]);
              reels[i].parentNode.classList.remove('sl-spinning');
              ctx.sfx('tap');
            }
            clearInterval(timer);
          } else {
            r.forEach((s, i) => { setSym(reels[i], s); });
          }
          S.result = r;
          await wait(300, o);
        },
        async settle(p, o) {
          if (!S.result) throw new Error('まだスピンしていません');
          if (S.settled) throw new Error('このゲームの判定はもう終わっています');
          const ev = evalReels(S.result);
          if (ev.face) {
            showBanner('……', 'lose');
            ctx.sfx('lose');
          } else if (ev.win) {
            const gain = S.bet * ev.mult;
            S.chips += S.bet + gain;
            showBanner((ev.sym === 'SEVEN' ? 'ジャックポット! ' : '当たり! ') + '+' + gain, 'win');
            ctx.sfx('win');
          } else if (!ev.face) {
            showBanner('はずれ', 'lose');
            ctx.sfx('lose');
          }
          S.settled = true;
          if (ctx.report) ctx.report({ game: 'slot', win: ev.win, reels: S.result.join(' ') });
          render();
          await wait(900, o);
        },
        async clear(p, o) {
          S.bet = 0;
          S.result = null;
          S.settled = false;
          showBanner('');
          render();
          await wait(250, o);
        }
      };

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
  window.CasinoGames.slot = SlotGame;
})();
