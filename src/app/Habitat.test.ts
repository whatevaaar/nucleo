import { expect,it } from 'vitest';
import { roomLayout } from './Habitat';

it.each([[390,844],[1280,820],[844,390],[320,568],[1360,540]])('keeps a common scale and accessible furniture at %sx%s',(width,height)=>{
 const room=roomLayout(width,height);
 expect(room.w/room.h).toBeCloseTo(width/height,1);
 expect(room.bed.w).toBeGreaterThanOrEqual(room.pet.size);
 const objects=[room.bed,room.arm,room.album,room.terminal,room.meet,room.radio];
 for(const [i,a] of objects.entries()){
  expect(a.x).toBeGreaterThanOrEqual(0);expect(a.y).toBeGreaterThanOrEqual(0);
  expect(a.x+a.w).toBeLessThanOrEqual(room.w);expect(a.y+a.h).toBeLessThanOrEqual(room.h);
  for(const b of objects.slice(i+1)){
   expect(a.x+a.w<=b.x || b.x+b.w<=a.x || a.y+a.h<=b.y || b.y+b.h<=a.y).toBe(true);
  }
 }
});
