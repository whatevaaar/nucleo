import { useEffect, useRef } from 'react';
import './habitat.css';

type Rect = { x: number; y: number; w: number; h: number };
const box = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

/** One undistorted pixel grid for furniture, the companion and hit targets. */
export function roomLayout(width: number, height: number) {
  const portrait = width / height < .9;
  const scale = portrait ? width / 160 : Math.min(width / 260, height / 176);
  const w = Math.round(width / scale), h = Math.round(height / scale);
  const wall = Math.round(h * (portrait ? .35 : .31));
  const bed = box(w - 98, wall + 2, 92, portrait ? 51 : 49);
  const album = box(8, wall - 31, 57, 27);
  const arm = box(7, h - 62, 65, 55);
  const terminal = box(w - 69, h - 66, 62, 59);
  const meet = box(9, wall + 7, 43, 34);
  const radio = portrait ? box(11, wall + 45, 26, 24) : box(58, wall + 9, 26, 24);
  const rug = portrait ? box(28, h - 150, 104, 83) : box(w / 2 - 53, wall + 30, 106, h - wall - 42);
  const pet = { x: w / 2, feet: portrait ? h - 78 : h - 12, size: portrait ? 90 : 82 };
  const toy = { x: portrait ? w-24 : w/2+56, y: portrait ? h-83 : h-15 };
  return {w,h,wall,portrait,bed,album,arm,terminal,meet,radio,rug,pet,toy};
}

/** Object coordinates also define their accessible HTML buttons. */
function paint(canvas: HTMLCanvasElement) {
  if (!canvas.clientWidth || !canvas.clientHeight || !canvas.parentElement) return;
  const room = roomLayout(canvas.clientWidth, canvas.clientHeight);
  const {w,h,wall,bed,album,arm,terminal,meet,radio,rug,pet,toy} = room;
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const style = canvas.parentElement.style;
  const px=(x:number)=>100*x/w+'%';
  const py=(y:number)=>100*y/h+'%';
  for(const [id,r] of Object.entries({bed,album,arm,terminal,meet,radio})){
    style.setProperty('--'+id+'-x',px(r.x));
    style.setProperty('--'+id+'-y',py(r.y));
    style.setProperty('--'+id+'-w',px(r.w));
    style.setProperty('--'+id+'-h',py(r.h));
  }
  style.setProperty('--pet-w',px(pet.size));
  style.setProperty('--pet-bottom',py(h-pet.feet));
  style.setProperty('--bed-center',px(bed.x+bed.w/2));
  style.setProperty('--bed-bottom',py(h-bed.y-bed.h+9));
  style.setProperty('--toy-x',px(toy.x));
  style.setProperty('--toy-y',py(toy.y));
  const rect=(x:number,y:number,ww:number,hh:number,c:string)=>{
    ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.round(ww),Math.round(hh));
  };
  const outline=(r:Rect,c:string)=>rect(r.x,r.y,r.w,r.h,c);
  const line=(x:number,y:number,ex:number,ey:number,c:string)=>{
    ctx.strokeStyle=c;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(Math.round(x)+.5,Math.round(y)+.5);ctx.lineTo(Math.round(ex)+.5,Math.round(ey)+.5);ctx.stroke();
  };
  // Timber, plaster and the same board width on both aspect ratios.
  rect(0,0,w,wall,'#55465a');rect(0,0,w,5,'#342b45');
  for(let y=12;y<wall-16;y+=9)for(let x=5+(y%2)*7;x<w;x+=15)rect(x,y,2,1,'#624e62');
  rect(0,wall-13,w,13,'#43364b');
  for(let x=4;x<w;x+=16)rect(x,wall-12,2,10,'#382d43');
  rect(0,wall-3,w,3,'#ac7967');
  rect(0,wall,w,h-wall,'#655b70');
  for(let y=wall+11;y<h;y+=17)rect(0,y,w,1,'#4b435b');
  for(let x=-w;x<w*2;x+=24)line(w/2+(x-w/2)*.40,wall,x,h,'#4b435b');
  // Restrained window: same world-scale as the furnishings.
  const wx=room.portrait?w-70:Math.round(w/2-39),wy=Math.max(8,wall-48),ww=room.portrait?58:78,wh=41;
  rect(wx-3,wy-3,ww+6,wh+6,'#2b263b');rect(wx,wy,ww,wh,'#b28093');
  rect(wx,wy+12,ww,wh-12,'#d38b89');rect(wx,wy+26,ww,15,'#e5a66f');
  rect(wx+ww-22,wy+7,14,13,'#ffe1a5');
  for(let i=0;i<Math.floor(ww/8);i++){
    const y=7+i*7%17;rect(wx+i*8,wy+wh-y,7,y,i%2?'#76566d':'#8f6378');
    for(let j=3;j<y-2;j+=5)rect(wx+i*8+2,wy+wh-j,2,2,'#ebae74');
  }
  rect(wx+ww/2-1,wy,2,wh,'#322b40');rect(wx,wy+wh/2,ww,2,'#322b40');rect(wx-5,wy+wh+2,ww+10,3,'#b7836c');
  // Photos sit on the album shelf; the label is the shelf's own nameplate.
  outline(album,'#342b40');rect(album.x+2,album.y+2,album.w-4,album.h-8,'#735d73');
  for(let i=0;i<3;i++){
    const x=album.x+5+i*16,y=album.y+3+(i%2)*2;
    rect(x,y,13,15,'#2c293c');rect(x+2,y+2,9,11,i===1?'#8bb6aa':'#ba8887');
    rect(x+4,y+6,5,5,'#e8dab1');rect(x+3,y+12,7,1,'#f3dfbd');
  }
  rect(album.x-2,album.y+album.h-6,album.w+4,6,'#ae7d68');
  // Rug is under the furniture.
  outline(rug,'#463b53');rect(rug.x+2,rug.y+2,rug.w-4,rug.h-4,'#aa7a7d');
  rect(rug.x+6,rug.y+6,rug.w-12,rug.h-12,'#715971');
  for(let x=rug.x+6;x<rug.x+rug.w-6;x+=7){rect(x,rug.y+3,3,1,'#e6c69c');rect(x,rug.y+rug.h-4,3,1,'#e6c69c')}
  // A full-sized robot berth and pillow, not a doll-sized bed.
  rect(bed.x+4,bed.y+bed.h-4,5,5,'#2d2739');rect(bed.x+bed.w-9,bed.y+bed.h-4,5,5,'#2d2739');
  outline(bed,'#332b41');rect(bed.x+2,bed.y+2,bed.w-4,bed.h-5,'#9e6e65');
  rect(bed.x+5,bed.y+6,bed.w-10,bed.h-16,'#e4c4a0');
  rect(bed.x+8,bed.y+8,20,10,'#f5e3bd');
  rect(bed.x+31,bed.y+8,bed.w-39,bed.h-20,'#76999d');
  for(let x=bed.x+34;x<bed.x+bed.w-8;x+=5)rect(x,bed.y+10,2,bed.h-25,'#9dbcb9');
  rect(bed.x+6,bed.y+bed.h-10,bed.w-12,4,'#bc8b77');
  // Workbench, music station and arena kiosk.
  outline(arm,'#352b43');
  rect(arm.x+3,arm.y+16,arm.w-6,arm.h-20,'#815b70');rect(arm.x,arm.y+15,arm.w,4,'#d6a082');
  for(let y=arm.y+22;y<arm.y+arm.h-5;y+=9){rect(arm.x+6,y,arm.w-12,7,'#b77c71');rect(arm.x+28,y+2,9,2,'#e7c4a2')}
  rect(arm.x+5,arm.y+3,23,12,'#292a41');rect(arm.x+7,arm.y+5,19,8,'#70aaa4');
  rect(arm.x+12,arm.y+8,9,2,'#c8edbb');rect(arm.x+34,arm.y+11,22,4,'#d4b67c');rect(arm.x+39,arm.y+3,4,10,'#a7b7c9');
  outline(meet,'#322a42');rect(meet.x+2,meet.y+2,meet.w-4,meet.h-5,'#785d85');
  for(let i=0;i<3;i++){rect(meet.x+5+i*11,meet.y+6,9,13,'#25243e');rect(meet.x+6+i*11,meet.y+7,7,7,['#c58caa','#90beb6','#dfc281'][i])}
  rect(meet.x+2,meet.y+21,meet.w-4,3,'#a58aab');
  outline(radio,'#332a40');rect(radio.x+2,radio.y+2,radio.w-4,radio.h-4,'#aa7c68');
  rect(radio.x+4,radio.y+5,radio.w-8,11,'#493c56');
  outline(terminal,'#2b273d');rect(terminal.x+3,terminal.y+3,terminal.w-6,terminal.h-7,'#59475f');
  rect(terminal.x+5,terminal.y+5,terminal.w-10,27,'#24283c');rect(terminal.x+8,terminal.y+8,terminal.w-16,21,'#4d7e79');
  rect(terminal.x+13,terminal.y+12,terminal.w-26,2,'#b3e1bc');rect(terminal.x+13,terminal.y+17,terminal.w-30,2,'#e6ca83');
  rect(terminal.x+9,terminal.y+24,4,2,'#f3d78c');rect(terminal.x+5,terminal.y+34,terminal.w-10,3,'#bc917a');
  rect(0,h-2,w,2,'#2a2438');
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
