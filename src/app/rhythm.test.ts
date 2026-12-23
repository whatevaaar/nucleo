import { expect,it } from 'vitest';
import { phrase } from './rhythm';
it('keeps the training phrases and varies the free duet',()=>{
 expect(phrase(32,1,0)).toHaveLength(3);
 expect(phrase(32,3,0)).toHaveLength(5);
 const phrases=Array.from({length:12},(_,i)=>phrase(32,3,i+1));
 expect(new Set(phrases.map(p=>p.join(','))).size).toBeGreaterThan(4);
 expect(phrases.flat().every(n=>n>=0&&n<=2)).toBe(true);
});
