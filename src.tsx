import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {session,login,read,pages,saveOrder,saveCopy} from './spotify'
import {arrange,scopeKey} from './order.mjs'
import './style.css'
const fields={artist:'Artista',album:'Álbum',date:'Lanzamiento',added:'Fecha de adición',title:'Canción',listened:'Tiempo que escuché'}
const demo=[
 {title:'Mar abierto',artist:'Luna Azul',album:'Horizonte',date:'2022',added:'2025-04-01'},
 {title:'Brisa',artist:'Alba',album:'Sur',date:'2020',added:'2025-05-02'},
 {title:'Aurora',artist:'Luna Azul',album:'Albor',date:'2024',added:'2025-01-01'}]
function App(){
 const [busy,B]=useState(false),[snapshot,V]=useState('')
 const [token,T]=useState(''),[lists,L]=useState([]),[id,I]=useState(''),[rows,R]=useState(demo),[msg,M]=useState(''),[general,setGeneral]=useState([{key:'artist',desc:false},{key:'album',desc:false}])
 const [scope,setScope]=useState(''),[scoped,setScoped]=useState({}),[times,setTimes]=useState(new Map())
 const rules=scope?(scoped[scope]||[]):general
 const S=next=>scope?setScoped({...scoped,[scope]:next}):setGeneral(next)
 const move=(i,j)=>{const next=[...rules];next.splice(j,0,next.splice(i,1)[0]);S(next)}
 async function importHistory(files){
   const totals=new Map()
   try {
     for(const file of files){
       const entries=JSON.parse(await file.text())
       if(!Array.isArray(entries)) throw Error()
       for(const entry of entries){
         const uri=entry?.spotify_track_uri
         if(uri && Number.isFinite(entry.ms_played) && entry.ms_played>=0) totals.set(uri,(totals.get(uri)||0)+entry.ms_played)
       }
     }
     if(!totals.size) throw Error()
     setTimes(totals);M('Historial cargado en este navegador.')
   } catch {M('Selecciona los archivos JSON de música de tu historial ampliado.')}
 }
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
     V(meta.snapshot_id);R(items.map((entry,index)=>{const t=entry?.item??entry?.track;return {index,primaryId:t?.artists?.[0]?.id,primary:t?.artists?.[0]?.name,albumId:t?.album?.id,uri:t?.uri,title:t?.name||'Elemento no disponible',artist:t?.artists?.map(a=>a.name).join(', ')||'',album:t?.album?.name||'',date:t?.album?.release_date||'',added:entry?.added_at||'',url:t?.external_urls?.spotify}}));M('')
   }).catch(e=>{if(active)M(e.message)})
   return ()=>{active=false}
 },[id,token])
 const ordered=arrange(rows,general,scoped,times)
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
 <label>Playlist <select value={id} onChange={e=>{setScope('');setScoped({});I(e.target.value);M('')}}><option value="">Playlist de ejemplo</option>{lists.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
 <h2>Reglas de orden</h2><label>Aplicar reglas a <select value={scope} onChange={e=>setScope(e.target.value)}><option value="">Toda la playlist</option>{['artist','album'].map(kind=><optgroup key={kind} label={kind==='artist'?'Artista principal':'Álbum'}>{Array.from(new Map(rows.map(t=>[scopeKey(t,kind),kind==='artist'?(t.primary||t.artist):t.album+' · '+(t.primary||t.artist)])).entries()).sort((a,b)=>a[1].localeCompare(b[1],'es')).map(([key,label])=><option value={key} key={key}>{label}{scoped[key]?.length?' ✓':''}</option>)}</optgroup>)}</select></label>
 <details><summary>Usar mi tiempo de escucha</summary><p>Selecciona juntos los JSON de música del historial ampliado de Spotify. Se procesan en tu navegador. Los temas sin coincidencia quedan al final.</p><input type="file" multiple accept=".json" onChange={e=>{if(e.target.files.length)importHistory([...e.target.files])}}/></details>{rules.map((r,i)=><div className="rule" key={i}><span>{i+1}.</span><select aria-label={'Criterio '+(i+1)} value={r.key} onChange={e=>S(rules.map((v,j)=>j===i?{...v,key:e.target.value}:v))}>{Object.entries(fields).filter(([k])=>k!=='listened'||times.size).map(([k,v])=><option key={k} value={k} disabled={rules.some((x,j)=>j!==i&&x.key===k)}>{v}</option>)}</select><select aria-label={'Dirección '+(i+1)} value={Number(r.desc)} onChange={e=>S(rules.map((v,j)=>j===i?{...v,desc:e.target.value==='1'}:v))}><option value="0">Ascendente</option><option value="1">Descendente</option></select><button disabled={i===0} aria-label={'Subir criterio '+(i+1)} onClick={()=>move(i,i-1)}>↑</button><button disabled={i===rules.length-1} aria-label={'Bajar criterio '+(i+1)} onClick={()=>move(i,i+1)}>↓</button><button onClick={()=>S(rules.filter((_,j)=>j!==i))}>Quitar</button></div>)}
 <button disabled={rules.length===(times.size?6:5)} onClick={()=>S([...rules,{key:Object.keys(fields).filter(k=>k!=='listened'||times.size).find(k=>!rules.some(r=>r.key===k)),desc:false}])}>Agregar criterio</button>
 {id && snapshot && <div className="rule"><button onClick={()=>save(false)}>Aplicar a la original</button><button onClick={()=>save(true)}>Crear playlist ordenada</button></div>}</fieldset>
 <p role="status">{msg}</p><h2>Vista previa · {rows.length} canciones</h2><section><table><thead><tr>{['Canción','Artista','Álbum','Lanzamiento','Agregada'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{ordered.map((t,i)=><tr key={i}><td>{t.url?<a href={t.url}>{t.title}</a>:t.title}</td><td>{t.artist}</td><td>{t.album}</td><td>{t.date}</td><td>{t.added.slice(0,10)}</td></tr>)}</tbody></table></section></>
}
createRoot(document.getElementById('root')!).render(<App/>)