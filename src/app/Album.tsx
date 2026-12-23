import type { Photo } from './photos';
import { Riko } from './Riko';
import { useEffect, useRef, useState } from 'react';
import { Cup } from './screens/Cup';
import './album.css';
function Print({photo}:{photo:Photo}){
  return <figure className="snapshot"><div className="snapshot-picture" data-scene={photo.scene} data-rival={!!photo.rival}>
    <Riko name={photo.name} seed={photo.seed} parts={photo.parts} damage={photo.damage} happy={photo.happy}/>
    {photo.rival && <Riko name={photo.rival.name} seed={0} parts={photo.rival.parts} damage={photo.rival.damage} enemy rivalId={photo.rival.id}/>}
    {photo.scene==='cup' && <Cup/>}
  </div><figcaption>{photo.caption}<small>{new Date(photo.at).toLocaleDateString('es-MX')}</small></figcaption></figure>;
}
export function Album({photos}:{photos:readonly Photo[]}){
  const [selected,select]=useState<Photo>();
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(selected&&!dialog.current?.open)dialog.current?.showModal()},[selected]);
  return <div className="photo-album">
    {photos.length ? <div className="photo-grid">{photos.map(p=><button key={p.id} aria-label={'Ver foto: '+p.caption} onClick={()=>select(p)}><Print photo={p}/></button>)}</div>
    : <p>El álbum aún no tiene fotos. Las próximas aventuras aparecerán aquí.</p>}
    {selected && <dialog className="photo-reader" ref={dialog} aria-label="Fotografía" onClose={()=>select(undefined)}>
      <button className="photo-close" onClick={()=>dialog.current?.close()}>Cerrar foto ×</button><Print photo={selected}/>
    </dialog>}
  </div>;
}
