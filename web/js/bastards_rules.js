// BASTARDS — Klaus Veen's card game. Rules engine, kept separate from the UI so the ruleset can be swapped in one place.
// Default ruleset = Dutch PESTEN (the standard birthday-table set): 52 cards + 2 jokers, deal 7, match suit or rank.
//   2 = next player draws 2 (stackable with 2s / jokers) · Joker = on anything, next draws 5 (stackable) · 7 = play again
//   8 = next player skips · Jack = name the next suit · Ace = reverse direction
//   Can't play: draw one, you may play it if it fits. Down to one card: call LAST CARD or draw 2.
// (Sources: cardrulesplus.com/games/pesten, masa.io/games/pesten, guruofcards.com/en/games/pesten.) The user's own house rules
// for "Bastards" are pending — edit RULESETS.bastards (or add one) and pass it to new Game(..., rules).
export const SUITS = ['♠', '♥', '♦', '♣'], RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const RULESETS = {
  pesten: {
    name: 'Pesten (house default)', deal: 7, jokers: 2, drawThenPlay: true, lastCardPenalty: 2, noFinishOnAction: false, firstCardNoEffect: true,
    actions: { '2': { draw: 2 }, JK: { draw: 5, wild: true }, '7': { again: true }, '8': { skip: 1 }, J: { chooseSuit: true, wild: true }, A: { reverse: true } },
    stackWith: ['2', 'JK'],               // during a draw debt only these may answer; otherwise you pick up the whole lot and lose the turn
    points: { JK: 50, J: 20, A: 11, K: 10, Q: 10 },
    help: [
      ['Goal', 'Get rid of all your cards first.'],
      ['Playing', 'Play one card matching the top card by suit or by rank. Jokers and Jacks go on anything.'],
      ['Can\'t play?', 'Draw one card. If it fits, you may play it straight away; otherwise your turn ends.'],
      ['2', 'Next player draws 2, unless they answer with another 2 or a Joker — the penalty stacks and passes on.'],
      ['Joker', 'Goes on anything. Next player draws 5 unless they answer with a Joker or a 2 (stacks).'],
      ['7', 'Seven sticks: play again. If you can\'t, draw one.'],
      ['8', 'Wait! The next player misses a turn.'],
      ['Jack', 'Name the suit the next player must follow.'],
      ['Ace', 'Reverse the direction of play.'],
      ['Last card', 'Hit LAST CARD before you play down to one card. Forget and the table catches you: draw 2.'],
      ['Scoring', 'Winner collects points from every other hand: Joker 50, Jack 20, Ace 11, K/Q 10, others face value.'],
    ],
  },
};
RULESETS.bastards = RULESETS.pesten;     // placeholder until the user's own rules arrive

export const cardStr = (c) => c.r === 'JK' ? 'Joker' : c.r + c.s;
export class Game {
  constructor(names, rules = RULESETS.bastards, rng = Math.random) {
    this.R = rules; this.rng = rng; this.players = names.map((n, i) => ({ name: n, hand: [], ai: i > 0, saidLast: false }));
    const deck = []; for (const s of SUITS) for (const r of RANKS) deck.push({ r, s }); for (let j = 0; j < rules.jokers; j++) deck.push({ r: 'JK', s: '★' });
    this.deck = this.shuffle(deck); this.pile = []; this.dir = 1; this.turn = 0; this.debt = 0; this.suit = null; this.again = false; this.drawn = null; this.winner = -1; this.log = []; this.moves = 0;
    for (let k = 0; k < rules.deal; k++) for (const p of this.players) p.hand.push(this.deck.pop());
    this.pile.push(this.deck.pop()); if (!rules.firstCardNoEffect) this.applyEffect(this.top, -1);
  }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  get top() { return this.pile[this.pile.length - 1]; }
  act(c) { return this.R.actions[c.r] || null; }
  next(from = this.turn, n = 1) { const N = this.players.length; return ((from + this.dir * n) % N + N) % N; }
  ev(type, o = {}) { this.log.push({ type, ...o }); }
  takeCard() { if (!this.deck.length) { const t = this.pile.pop(); this.deck = this.shuffle(this.pile); this.pile = [t]; this.ev('reshuffle'); } return this.deck.pop(); }
  drawN(pi, n) { let k = 0; for (; k < n; k++) { const c = this.takeCard(); if (!c) break; this.players[pi].hand.push(c); } this.players[pi].saidLast = false; return k; }
  canPlay(c) {
    if (this.debt > 0) return this.R.stackWith.includes(c.r);
    const a = this.act(c); if (a?.wild) return true; const t = this.top;
    if (this.suit) return c.s === this.suit || c.r === t.r && t.r !== 'J';
    return c.s === t.s || c.r === t.r || t.r === 'JK';
  }
  legal(pi) { if (pi !== this.turn || this.winner >= 0) return []; const h = this.players[pi].hand; const idx = h.map((c, i) => i).filter(i => this.canPlay(h[i])); return this.drawn != null ? idx.filter(i => i === this.drawn) : idx; }
  // play card idx from player pi's hand. o.suit for jacks, o.last = called LAST CARD
  play(pi, idx, o = {}) {
    if (pi !== this.turn || this.winner >= 0) return false; const P = this.players[pi], c = P.hand[idx]; if (!c || !this.legal(pi).includes(idx)) return false;
    P.hand.splice(idx, 1); this.pile.push(c); this.drawn = null; this.moves++; if (o.last) P.saidLast = true; this.ev('play', { pi, c: { ...c } });
    if (P.hand.length === 1 && !P.saidLast) { this.ev('caught', { pi }); this.drawN(pi, this.R.lastCardPenalty); }
    if (P.hand.length === 0) { if (this.R.noFinishOnAction && this.act(c)) { this.drawN(pi, 1); this.ev('noFinishOnAction', { pi }); } else { this.winner = pi; this.ev('win', { pi }); return true; } }
    this.applyEffect(c, pi, o); return true;
  }
  applyEffect(c, pi, o = {}) {
    const a = this.act(c) || {}; this.suit = null; let steps = 1;
    if (a.draw) { this.debt += a.draw; this.ev('debt', { n: this.debt }); }
    if (a.chooseSuit) { this.suit = o.suit || SUITS[0]; this.ev('suit', { s: this.suit, pi }); }
    if (a.reverse) { this.dir *= -1; this.ev('reverse'); if (this.players.length === 2) steps = 0; }
    if (a.skip) { steps += a.skip; this.ev('skip', { pi: this.next(this.turn, 1) }); }
    if (pi < 0) return;
    if (a.again) { this.again = true; this.ev('again', { pi }); return; }
    this.again = false; this.turn = this.next(this.turn, steps);
  }
  // draw: pays a debt (turn lost), or draws one (then maybe play it, else pass)
  draw(pi) {
    if (pi !== this.turn || this.winner >= 0) return false; this.moves++;
    if (this.drawn != null) { this.pass(pi); return true; }
    if (this.debt > 0) { const n = this.drawN(pi, this.debt); this.ev('pay', { pi, n }); this.debt = 0; this.again = false; this.turn = this.next(); return true; }
    const got = this.drawN(pi, 1); this.ev('draw', { pi }); const P = this.players[pi];
    if (got && this.R.drawThenPlay && this.canPlay(P.hand[P.hand.length - 1])) { this.drawn = P.hand.length - 1; return true; }
    this.pass(pi); return true;
  }
  pass(pi) { this.drawn = null; this.again = false; this.turn = this.next(); this.ev('pass', { pi }); }
  score() { const pts = this.R.points; return this.players.map(p => p.hand.reduce((a, c) => a + (pts[c.r] ?? (+c.r || 0)), 0)); }
  // simple, decent AI: answer debts, dump high-value/action cards smartly, pick its strongest suit on a jack
  aiMove(pi) {
    const P = this.players[pi], L = this.legal(pi); if (!L.length) return this.draw(pi);
    const nextN = this.players[this.next(pi)].hand.length, val = (c) => this.R.points[c.r] ?? (+c.r || 0);
    let best = L[0], bs = -1e9;
    for (const i of L) { const c = P.hand[i], a = this.act(c) || {}; let s = val(c) * 0.3 + this.rng() * 2;
      if (a.draw) s += nextN <= 2 ? 12 : 3; if (a.again) s += P.hand.length > 2 ? 6 : -4; if (a.skip) s += nextN <= 2 ? 8 : 2;
      if (a.wild && !a.draw) s -= P.hand.length > 2 ? 6 : -2; if (c.r === 'JK') s -= this.debt ? -20 : (nextN <= 2 ? -10 : 5);
      if (s > bs) { bs = s; best = i; } }
    const c = P.hand[best]; let suit; if (this.act(c)?.chooseSuit) { const cnt = {}; for (const h of P.hand) if (h !== c) cnt[h.s] = (cnt[h.s] || 0) + 1; suit = SUITS.slice().sort((a, b) => (cnt[b] || 0) - (cnt[a] || 0))[0]; }
    return this.play(pi, best, { suit, last: P.hand.length === 2 && this.rng() < (this.aiLastChance ?? 0.88) });
  }
}
