// Run via esbuild scripts/barrio-balance.ts --bundle --platform=node | node
import {
  LEAGUE_RIVALS,
  STARTER_PLAYER,
  pieceModel,
  createDuel,
  fighterSetup,
  playableHand,
  canPlayCard,
  applyInput,
  cardDef,
  legalReactions,
} from '../src/duelo';
import type { Slot } from '../src/shared';

for (const rival of LEAGUE_RIVALS)
  for (const rightArm of ['hoja', 'martillo-hidraulico'])
    for (const tactic of ['cabeza', 'desarme', 'defensa', 'marca']) {
      const rounds: number[] = [];
      let wins = 0,
        warm = 0,
        broken = 0;
      for (let seed = 1; seed <= 100; seed++) {
        const config = {
          seed,
          sideA: fighterSetup('player', 'a', 'Riko', {
            ...STARTER_PLAYER,
            rightArm: pieceModel(rightArm),
          }),
          sideB: fighterSetup(rival.id, 'b', rival.name, rival.models),
          pattern: rival.pattern,
        };
        let s = createDuel(config),
          hot = false;
        for (let i = 0; s.phase !== 'finished'; i++) {
          if (i > 300) throw Error('No terminó ' + seed);
          hot ||= s.a.heat >= 50;
          if (s.phase === 'playerAction') {
            const cards = playableHand(s.a).filter((c) => canPlayCard(s, c.uid).ok);
            const strike = cards
              .filter((c) => cardDef(c.cardId).effect?.damage)
              .sort((a, b) => cardDef(b.cardId).effect!.damage! - cardDef(a.cardId).effect!.damage!)[0];
            const mark =
              tactic === 'marca' &&
              !s.b.pieces.head.marked &&
              s.a.energy >= 2 &&
              cards.find((c) => c.cardId === 'marcar');
            const c = mark || strike;
            const arm = s.intention?.steps.find(
              (t) => t.source !== 'core' && t.source !== 'head' && !s.b.pieces[t.source].broken,
            )?.source;
            const target: Slot = tactic === 'desarme' && arm && arm !== 'core' ? arm : 'head';
            if (
              c &&
              !(
                tactic === 'defensa' &&
                s.a.energy <= cardDef(c.cardId).cost &&
                s.a.hand.some((k) => cardDef(k.cardId).tags.includes('reaction'))
              )
            ) {
              s = applyInput(s, { kind: 'play', side: 'a', uid: c.uid, target });
              continue;
            }
          }
          if (tactic === 'defensa' && s.phase === 'reactionWindow' && legalReactions(s).length) {
            s = applyInput(s, { kind: 'react', side: 'a', uid: legalReactions(s)[0].uid });
            continue;
          }
          s = applyInput(s, { kind: 'pass', side: 'a' });
        }
        rounds.push(s.round);
        wins += Number(s.winner === 'a');
        warm += Number(hot);
        broken += Number(s.log.some((e) => e.type === 'piece_broken' && e.target !== 'head'));
      }
      rounds.sort((a, b) => a - b);
      console.log(rival.id, rightArm, tactic, wins, rounds[49], warm, broken);
    }
