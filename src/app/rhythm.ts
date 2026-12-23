/** Initial signals stay recognizable; after training, the robot varies its phrase. */
export function phrase(seed:number,level:number,jam:number) {
  const motif=[0,1,2,1,0];
  if(jam===0) return Array.from({length:level+2},(_,i)=>((seed%3)+motif[i]+level)%3);
  return Array.from({length:3+jam%3},(_,i)=>((seed>>>((i*5+jam)%27))+jam+motif[i])%3);
}
