import { useEffect, useRef } from 'react';
import './habitat.css';

/** Original low-resolution room, drawn to the actual mobile/desktop proportions. */
function paint(canvas:HTMLCanvasElement) {
  const ratio=canvas.clientWidth/canvas.clientHeight;
  const w=Math.max(82,Math.min(216,Math.round(ratio*132)));
  const h=132;canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const rect=(x:number,y:number,ww:number,hh:number,c:string)=>{
    ctx.fillStyle=c;ctx.fillRect(Math.round(x*w/100),Math.round(y*h/100),Math.ceil(ww*w/100),Math.ceil(hh*h/100));
  };
  const line=(x:number,y:number,ex:number,ey:number,c:string)=>{
    ctx.strokeStyle=c;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(Math.round(x*w/100),Math.round(y*h/100));ctx.lineTo(Math.round(ex*w/100),Math.round(ey*h/100));ctx.stroke();
  };
  const mobile=ratio<.9;
  rect(0,0,100,100,'#3b354d');
  rect(0,0,100,52,'#55445a');
  rect(0,2,100,4,'#332b43');
  for(let y=11;y<42;y+=7)for(let x=(y%2)*3;x<100;x+=8)rect(x,y,.8,.7,'#655065');
  rect(0,42,100,10,'#42354b');
  for(let x=0;x<100;x+=12)rect(x,43,.8,8,'#332c42');
  rect(0,50,100,4,'#9b665a');
  rect(0,54,100,46,'#645b6c');
  for(let y=59;y<100;y+=8)rect(0,y,100,.7,'#4a425b');
  for(let x=-50;x<=150;x+=18)line(50+(x-50)*.34,54,x,100,'#4a425b');
  // A window into the neighborhood, with bevel, blinds, city and sill.
  const wx=mobile?26:31,ww=mobile?48:38;
  rect(wx-2,6,ww+4,34,'#282438');rect(wx,7,ww,30,'#a57386');
  rect(wx,15,ww,22,'#df8c85');rect(wx,27,ww,10,'#e6a46c');
  rect(wx+ww*.58,13,ww*.22,12,'#ffdf9a');rect(wx+ww*.53,16,ww*.32,6,'#ffdf9a');
  for(let i=0;i<9;i++){const dx=wx+i*ww/9;const height=5+(i*7%12);
    rect(dx,37-height,ww/9+1,height,i%2?'#77556d':'#926577');
    for(let j=1;j<height-1;j+=4)rect(dx+.8,37-j,ww/18,1.2,'#e7ac6b');
  }
  rect(wx+ww*.49,7,2,30,'#322c43');rect(wx,20,ww,1.6,'#322c43');rect(wx-3,37,ww+6,3,'#b57a61');
  rect(wx+2,11,1,7,'#d094a0');rect(wx+3,11,1,4,'#d094a0');
  rect(wx,7,ww,2,'#d39d82');rect(wx,9,ww,1,'#765369');
  // Photo shelf: three distinct prints and a book.
  const sx=5,sy=mobile?32:26,sw=mobile?22:19;
  rect(sx-2,sy+10,sw+4,2,'#282438');rect(sx-1,sy+9,sw+2,2,'#ae7964');
  for(let i=0;i<3;i++){const px=sx+i*(sw/3);const py=sy+(i%2)*2;
    rect(px,py,sw/3-1,8,'#2f2a41');rect(px+1,py+1,sw/3-3,6,i===1?'#8cb9a9':'#b78783');
    rect(px+2,py+3,sw/3-5,3,'#e6d7ad');
  }
  // Lamp, cubby, blanket and a pillow where the robot can idle.
  const bx=mobile?74:76,by=mobile?37:29,bw=mobile?23:20;
  rect(bx+1,by+24,2,3,'#282438');rect(bx+bw-3,by+24,2,3,'#282438');
  rect(bx-1,by+13,bw+2,13,'#393047');rect(bx,by+11,bw,13,'#aa7568');
  rect(bx+1,by+12,bw-2,4,'#e7c7a1');rect(bx+2,by+16,bw-4,6,'#738d9d');rect(bx+2,by+19,bw-4,2,'#9ac0bd');
  for(let x=bx+3;x<bx+bw-2;x+=3)rect(x,by+16,1,2,'#aec5bc');
  rect(bx+3,by+8,bw*.5,5,'#f1e1b6');rect(bx+4,by+8,bw*.3,1,'#fff1cd');
  rect(bx+10,by-12,1,18,'#30293c');rect(bx+7,by+5,8,1.5,'#30293c');
  rect(bx+5,by-16,11,7,'#c99a6f');rect(bx+4,by-11,13,2,'#ffe4a0');
  // Rug and stitching.
  rect(23,61,54,23,'#463d56');rect(25,63,50,20,'#a27270');rect(28,65,44,15,'#705771');
  rect(30,67,40,11,'#8d6e86');
  for(let x=27;x<76;x+=5){rect(x,63,2,1,'#ebcda0');rect(x,82,2,1,'#ebcda0')}
  // Workbench with drawers and solder station.
  rect(3,73,24,19,'#32293e');rect(4,73,22,3,'#ce9574');
  rect(5,77,20,13,'#76566a');
  for(let y=79;y<91;y+=4){rect(6,y,18,3,'#ae766d');rect(13,y+1,4,1,'#e5c5a0')}
  rect(6,66,11,7,'#242a42');rect(7,67,9,4,'#7ca9a4');rect(19,69,5,4,'#ddba75');rect(20,68,3,1,'#eed8a4');
  rect(18,67,2,2,'#30293c');rect(21,66,3,2,'#30293c');
  for(let y=78;y<89;y+=4)rect(7,y,2,1,'#c49b82');
  // Arena terminal on its own crate (not another modal on the floor).
  rect(77,74,20,18,'#30283f');rect(79,75,16,14,'#705b79');
  rect(80,65,14,11,'#22283c');rect(81,66,12,8,'#527e83');rect(83,68,8,1,'#b2e2c2');rect(83,70,6,1,'#e7d08b');
  rect(77,76,20,2,'#b68781');
  // Warm light at the rug edges.
  rect(1,96,98,2,'#322a40');rect(0,98,100,2,'#292239');
}
export function Habitat(){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const c=ref.current;if(!c)return;
    const draw=()=>paint(c);draw();
    const observer=new ResizeObserver(draw);observer.observe(c);
    return ()=>observer.disconnect();
  },[]);
  return <canvas className="habitat-art" ref={ref} aria-hidden="true"/>;
}
