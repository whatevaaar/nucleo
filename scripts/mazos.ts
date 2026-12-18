import {
  LEAGUE_RIVALS,
  STARTER_PLAYER,
  createDuel,
  fighterSetup,
  playableHand,
  canPlayCard,
  applyInput,
  cardDef,
  legalReactions,
  legalTargets,
} from '../src/duelo';
import { starters, programs } from '../src/duelo/programs';
import { guardSource } from '../src/duelo/guard';
const rush = !!process.env.RUSH;
const n = Number(process.env.N ?? 100);
const builds = [{ name: 'Hardware', cards: [] }, ...starters];
if (process.env.ALL)
  for (const [i, c] of programs.entries()) {
    const cards = [...starters[Math.floor(i / 10)].cards];
    cards[i % 5] = c.id;
    if (i % 10 >= 5) builds.push({ name: c.id, cards });
  }
for (const build of builds) {
  const played = new Map<string, number>();
  const results = [];
  for (const r of LEAGUE_RIVALS) {
    let wins = 0,
      rounds = 0,
      hot = 0;
    for (let seed = 1; seed <= n; seed++) {
      let s = createDuel({
        seed,
        sideA: { ...fighterSetup('p', 'a', 'Riko', STARTER_PLAYER), programs: build.cards },
        sideB: fighterSetup(r.id, 'b', r.name, r.models),
        pattern: r.pattern,
      });
      for (let i = 0; s.phase !== 'finished'; i++) {
        if (i > 220) throw Error('loop');
        if (s.phase === 'playerAction') {
          const a = s.a;
          const head = a.pieces.head;
          const options = playableHand(a)
            .flatMap((c) => {
              const def = cardDef(c.cardId);
              const free =
                a.heat >= 80 &&
                a.heat < 100 &&
                !a.overclockUsed &&
                def.cost === 2 &&
                !a.overheatedThisRound;
              if (!free && !canPlayCard(s, c.uid).ok) return [];
              const target = def.selfTarget
                ? legalTargets(s, c.uid)[0]
                : (guardSource(s) ?? 'head');
              const next = applyInput(s, {
                kind: free ? 'overclock' : 'play',
                side: 'a',
                uid: c.uid,
                target,
              });
              const b = next.a;
              const dmg = Object.values(s.b.pieces).reduce(
                (v, p) => v + p.hp - next.b.pieces[p.slot].hp,
                0,
              );
              const cost = a.energy - b.energy;
              const value = rush
                ? (next.winner === 'a' ? 1000 : 0) +
                  dmg +
                  Math.max(0, -cost) * 7 +
                  Math.max(0, b.heat - a.heat) * 0.15 +
                  3 * (b.hand.length - a.hand.length + Number(c.sourceModelId !== 'core'))
                : (next.winner === 'a' ? 1000 : 0) +
                  dmg +
                  (b.pieces.head.hp - head.hp) +
                  (b.fuse && !a.fuse ? 8 : 0) +
                  Math.max(0, a.heat - 65 - b.heat) * 0.4 +
                  0.56 * (b.pieces.head.shield - head.shield) +
                  Math.max(0, -cost) * 7 +
                  3 * (b.hand.length - a.hand.length + Number(c.sourceModelId !== 'core')) +
                  (c.cardId === 'arranque' ? 2 : 0) -
                  (b.overheatedThisRound ? b.energy * 6 : 0);
              return [{ next, score: value / Math.max(0.6, cost), id: c.cardId }];
            })
            .sort((x, y) => y.score - x.score);
          if (options[0]?.score > 0) {
            const { id, next } = options[0];
            played.set(id, (played.get(id) ?? 0) + 1);
            s = next;
            continue;
          }
        }
        const react = s.phase === 'reactionWindow' && legalReactions(s)[0];
        s = applyInput(
          s,
          react ? { kind: 'react', side: 'a', uid: react.uid } : { kind: 'pass', side: 'a' },
        );
      }
      wins += Number(s.winner === 'a');
      rounds += s.round;
      hot += Number(s.log.some((e) => e.type === 'overheat_shutdown' && e.side === 'a'));
    }
    results.push([wins, rounds, hot].join('/'));
  }
  console.log(
    build.name,
    results.join(' '),
    build.cards.map((id) => id + '=' + (played.get(id) ?? 0)).join(' '),
  );
}
