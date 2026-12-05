import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {session,login,read,pages,saveOrder,saveCopy} from './spotify'
import './style.css'
const fields={artist:'Artista',album:'Álbum',date:'Lanzamiento',added:'Fecha de adición',title:'Canción'}
const demo=[
 {title:'Mar abierto',artist:'Luna Azul',album:'Horizonte',date:'2022',added:'2025-04-01'},
 {title:'Brisa',artist:'Alba',album:'Sur',date:'2020',added:'2025-05-02'},
 {title:'Aurora',artist:'Luna Azul',album:'Albor',date:'2024',added:'2025-01-01'}]
function App(){
 const [busy,B]=useState(false),[snapshot,V]=useState('')
 const [token,T]=useState(''),[lists,L]=useState([]),[id,I]=useState(''),[rows,R]=useState(demo),[msg,M]=useState(''),[rules,S]=useState([{key:'artist',desc:false},{key:'album',desc:false}])
 useEffect(()=>{session().then(async t=>{
   if(!t)return
   const me=await read('me',t)
   const all=await pages('me/playlists?limit=50',t)
   L(all.filter(p=>p?.owner?.id===me.id));T(t)
 }).catch(e=>M(e.message))},[])
 useEffect(()=>{
   let active=true
   V('');if(!id){R(demo);return}
   R([]);M('Cargando canciones…')
   read('playlists/'+id+'?fields=snapshot_id',token).then(async meta=>({meta,items:await pages('playlists/'+id+'/items?limit=50',token)})).then(({meta,items})=>{
     if(!active)return
     V(meta.snapshot_id);R(items.map((entry,index)=>{const t=entry?.item??entry?.track;return {index,uri:t?.uri,title:t?.name||'Elemento no disponible',artist:t?.artists?.map(a=>a.name).join(', ')||'',album:t?.album?.name||'',date:t?.album?.release_date||'',added:entry?.added_at||'',url:t?.external_urls?.spotify}}));M('')
   }).catch(e=>{if(active)M(e.message)})
   return ()=>{active=false}
 },[id,token])
 const ordered=[...rows].sort((a,b)=>{for(const r of rules){const d=a[r.key].localeCompare(b[r.key],'es',{numeric:true,sensitivity:'base'});if(d)return r.desc?-d:d}return 0})
 async function save(copy:boolean){
   const name=lists.find(p=>p.id===id)?.name
   const title=copy?window.prompt('Nombre de la nueva playlist privada',name+' · ordenada')?.trim():name
   if(!title || (!copy && !window.confirm('¿Aplicar este orden a «'+name+'»?')))return
   B(true);M('Guardando…')
   try {
     if(copy){const created=await saveCopy(title,ordered.map(t=>t.uri),token);L([...lists,created])}
     else {V(await saveOrder(id,snapshot,ordered.map(t=>t.index),token));R(ordered.map((t,index)=>({...t,index})))}
     M(copy?'Playlist creada: '+title:'Orden guardado en Spotify.')
   }catch(e){M(e.message)}
   finally{B(false)}
 }
 return <><fieldset disabled={busy} style={{border:0,padding:0,margin:0,minWidth:0}}><header><h1>Organizador de playlists</h1><button onClick={()=>login().catch(e=>M(e.message))}>{token?'Reconectar':'Conectar con Spotify'}</button></header>
 <label>Playlist <select value={id} onChange={e=>{I(e.target.value);M('')}}><option value="">Playlist de ejemplo</option>{lists.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
 <h2>Ordenar por</h2>{rules.map((r,i)=><div className="rule" key={i}><span>{i+1}.</span><select aria-label={'Criterio '+(i+1)} value={r.key} onChange={e=>S(rules.map((v,j)=>j===i?{...v,key:e.target.value}:v))}>{Object.entries(fields).map(([k,v])=><option key={k} value={k} disabled={rules.some((x,j)=>j!==i&&x.key===k)}>{v}</option>)}</select><select aria-label={'Dirección '+(i+1)} value={Number(r.desc)} onChange={e=>S(rules.map((v,j)=>j===i?{...v,desc:e.target.value==='1'}:v))}><option value="0">Ascendente</option><option value="1">Descendente</option></select><button onClick={()=>S(rules.filter((_,j)=>j!==i))}>Quitar</button></div>)}
 <button disabled={rules.length===5} onClick={()=>S([...rules,{key:Object.keys(fields).find(k=>!rules.some(r=>r.key===k)),desc:false}])}>Agregar criterio</button>
 {id && snapshot && <div className="rule"><button onClick={()=>save(false)}>Aplicar a la original</button><button onClick={()=>save(true)}>Crear playlist ordenada</button></div>}</fieldset>
 <p role="status">{msg}</p><h2>Vista previa · {rows.length} canciones</h2><section><table><thead><tr>{['Canción','Artista','Álbum','Lanzamiento','Agregada'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{ordered.map((t,i)=><tr key={i}><td>{t.url?<a href={t.url}>{t.title}</a>:t.title}</td><td>{t.artist}</td><td>{t.album}</td><td>{t.date}</td><td>{t.added.slice(0,10)}</td></tr>)}</tbody></table></section></>
}
createRoot(document.getElementById('root')!).render(<App/>)