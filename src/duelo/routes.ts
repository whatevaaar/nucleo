import type { DuelState } from './types';

export const routes = {
  street: {name:'Calle', effect:'Sin cambios.'},
  foundry: {name:'Fundición', effect:'+1 energía y +30 calor.'},
  bunker: {name:'Refugio', effect:'−1 energía y +12 escudo en cabeza y torso.'},
};
export type Route = keyof typeof routes;

export function startRoute(state:DuelState) {
  const route = state.aiPattern.route;
  if (state.round !== 1 || !route || route === 'street') return;
  const {a} = state;
  if (route === 'foundry') {
    a.energy++;
    a.heat += 30;
  } else {
    a.energy--;
    a.pieces.head.shield += 12;
    a.pieces.torso.shield += 12;
  }
  const {name,effect} = routes[route];
  state.log.push({round:1, type:'guard', side:'a', text:name+' · '+effect});
}
