import type { Photo } from './photos';
import { Riko } from './Riko';
import { useState } from 'react';
import { Cup } from './screens/Cup';
import './album.css';
function Print({photo}:{photo:Photo}){
  return <figure className="snapshot"><div className="snapshot-picture" data-scene={photo.scene}>
    <Riko name={photo.name} seed={photo.seed} parts={photo.parts} damage={photo.damage} happy={photo.happy}/>
    {photo.scene==='cup' && <Cup/>}
  </div><figcaption>{photo.caption}<small>{new Date(photo.at).toLocaleDateString('es-MX')}</small></figcaption></figure>;
}
export function Album({photos}:{photos:readonly Photo[]}){
  const [selected,select]=useState<Photo>();
  return <div className="photo-album">
    {photos.length ? <div className="photo-grid">{photos.map(p=><button key={p.id} aria-label={'Ver foto: '+p.caption} onClick={()=>select(p)}><Print photo={p}/></button>)}</div>
    : <p>El álbum aún no tiene fotos. Las próximas aventuras aparecerán aquí.</p>}
    {selected && <div className="photo-reader" role="dialog" aria-modal="true" aria-label="Fotografía">
      <button className="photo-close" onClick={()=>select(undefined)}>Cerrar foto ×</button><Print photo={selected}/>
    </div>}
  </div>;
}
