import { guardSource } from '../src/duelo/guard';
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
const builds = {
  inicial: ['optica-scout', 'blaster-mki', 'hoja', 'piernas-zancudas'],
  doble: ['visor-guerra', 'martillo-hidraulico', 'martillo-hidraulico', 'piernas-orugas'],
  mixto: ['visor-guerra', 'blaster-mki', 'martillo-hidraulico', 'piernas-orugas'],
  fuego: ['optica-scout', 'lanzallamas', 'hoja', 'piernas-zancudas'],
};
for (const rival of LEAGUE_RIVALS)
  for (const [name, ids] of Object.entries(builds)) {
    const [head, leftArm, rightArm, legs] = ids.map(id => pieceModel(id));
    const results = [];
    for (const tactic of ['rush', 'break', 'react', 'read']) {
      let wins = 0,
        rounds = 0,
        early = 0;
      for (let seed = 1; seed <= Number(process.env.N ?? 100); seed++) {
        let s = createDuel({
          seed,
          sideA: fighterSetup('player', 'a', 'Tuerca', {
            ...STARTER_PLAYER,
            head,
            leftArm,
            rightArm,
            legs,
          }),
          sideB: fighterSetup(rival.id, 'b', rival.name, rival.models),
          pattern: rival.pattern,
        });
        for (let i = 0; s.phase !== 'finished'; i++) {
          if (i > 250) throw Error('loop');
          if (s.phase === 'playerAction') {
            const cards = playableHand(s.a).filter((c) => canPlayCard(s, c.uid).ok);
            const attack = cards
              .filter((c) => cardDef(c.cardId).effect?.damage)
              .sort(
                (a, b) => cardDef(b.cardId).effect!.damage! - cardDef(a.cardId).effect!.damage!,
              )[0];
            const src = s.intention?.steps.find(
              (step) =>
                step.source !== 'core' &&
                step.source !== 'head' &&
                !s.b.pieces[step.source].broken &&
                step.predictedDamage,
            )?.source;
            const guard = tactic === 'read' ? guardSource(s) : undefined;
            const target: Slot =
              guard ?? (tactic === 'break' && src && src !== 'core' && s.round <= 3 ? src : 'head');
            const mark =
              !guard &&
              attack &&
              !s.b.pieces[target].marked &&
              s.a.energy >= cardDef(attack.cardId).cost + 1 &&
              cards.find((c) => c.cardId === 'marcar');
            const c = guard
              ? (cards.find(
                  (c) =>
                    c.source !== 'core' &&
                    cardDef(c.cardId).effect?.damage &&
                    cardDef(c.cardId).cost === 1,
                ) ?? attack)
              : mark || attack;
            if (
              c &&
              !(
                tactic === 'react' &&
                s.a.energy === 1 &&
                s.a.hand.some((c) => cardDef(c.cardId).reaction)
              )
            ) {
              s = applyInput(s, { kind: 'play', side: 'a', uid: c.uid, target });
              continue;
            }
          }
          if (tactic === 'react' && s.phase === 'reactionWindow' && legalReactions(s).length) {
            s = applyInput(s, { kind: 'react', side: 'a', uid: legalReactions(s)[0].uid });
            continue;
          }
          s = applyInput(s, { kind: 'pass', side: 'a' });
        }
        wins += +(s.winner === 'a');
        early += +(s.winner === 'a' && s.round <= 4);
        rounds += s.round;
      }
      results.push([wins, early, rounds].join('/'));
    }
    console.log(rival.pattern.id, name, ...results);
  }
