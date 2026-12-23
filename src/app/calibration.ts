import type { DuelState } from '../duelo';
export type Calibration = 'boost'|'unstable';
export type RepairSession = { rotations:number[]; moves:number; faults:number };
const paths = [
  [4,0,1,5,6,2,3,7],
  [4,5,9,10,6,7],
  [4,8,9,5,6,2,3,7],
  [4,5,1,2,6,10,11,7],
  [4,0,1,2,6,10,11,7],
  [4,8,9,10,11,7],
] as const;
const directions=[-4,1,4,-1];
const opposite=(d:number)=>(d+2)%4;
function direction(a:number,b:number){return directions.indexOf(b-a)}
export function rotate(mask:number){return ((mask<<1)|(mask>>3))&15}
function initial(seed:number,index:number){return ((seed>>>((index*3)%29))^(index*13))&3}
export function board(seed:number){
  const path=paths[(seed>>>0)%paths.length];
  const goal=Array<number>(12).fill(0);
  path.forEach((tile,index)=>{
    const entry=index===0?3:direction(tile,path[index-1]);
    const exit=index===path.length-1?1:direction(tile,path[index+1]);
    goal[tile]=(1<<entry)|(1<<exit);
  });
  const mixed=goal.map((mask,i)=>{
    for(let step=0;step<initial(seed,i);step++)mask=rotate(mask);
    return mask;
  });
  if(mixed.every((m,i)=>m===goal[i]))mixed[path[0]]=rotate(mixed[path[0]]);
  return {goal,mixed,minimum:mixed.reduce((sum,m,i)=>{
    let turns=0;while(m!==goal[i]&&turns<4){m=rotate(m);turns++}return sum+turns;
  },0)};
}
export function session():RepairSession{return {rotations:Array(12).fill(0),moves:0,faults:0}}
export function tiles(seed:number,session:RepairSession){
  return board(seed).mixed.map((mask,i)=>{
    for(let step=0;step<session.rotations[i];step++)mask=rotate(mask);
    return mask;
  });
}
export function powered(masks:readonly number[]){
  const visited:number[]=[];
  if(!(masks[4]&8))return visited;
  const queue=[4];
  while(queue.length){
    const i=queue.shift()!;
    if(visited.includes(i))continue;visited.push(i);
    const mask=masks[i];
    directions.forEach((delta,d)=>{
      if(!(mask&(1<<d)))return;
      if(d===1&&i%4===3||d===3&&i%4===0)return;
      const j=i+delta;
      if(j>=0&&j<12&&(masks[j]&(1<<opposite(d))))queue.push(j);
    });
  }
  return visited;
}
export function connected(masks:readonly number[]){
  return !!(masks[7]&2)&&powered(masks).includes(7);
}
export function turn(seed:number,current:RepairSession,index:number){
  if(!Number.isInteger(index)||index<0||index>=12||!board(seed).mixed[index])return current;
  const rotations=[...current.rotations];rotations[index]=(rotations[index]+1)%4;
  return {...current,rotations,moves:current.moves+1};
}
export function inspect(seed:number,current:RepairSession):{done:boolean;result?:Calibration;session:RepairSession}{
  if(connected(tiles(seed,current))){
    const minimum=board(seed).minimum;
    const result=current.moves<=minimum+2&&current.faults===0?'boost':current.moves>minimum+8?'unstable':undefined;
    return {done:true,result,session:current};
  }
  const next={...current,faults:current.faults+1};
  return {done:next.faults>=2,result:next.faults>=2?'unstable':undefined,session:next};
}
export const calibrationLabel=(value:Calibration)=>value==='boost'?'Calibración fina · +6 escudo inicial en cabeza':'Calibración inestable · +12 calor inicial';
export function applyCalibration(duel:DuelState,value:Calibration|undefined):DuelState{
  if(!value)return duel;
  const next=structuredClone(duel);
  if(value==='boost')next.a.pieces.head.shield+=6;
  else next.a.heat+=12;
  next.calibration=value;
  next.log.push({round:1,side:'a',type:value==='boost'?'guard':'heat',text:calibrationLabel(value)});
  return next;
}
