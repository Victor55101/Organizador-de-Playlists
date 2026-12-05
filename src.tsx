import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {session,login,read,pages,saveOrder,saveCopy} from './spotify'
import {arrange,scopeKey} from './order.mjs'
import './style.css'
const fields={artist:'Artista',album:'Álbum',date:'Lanzamiento',added:'Fecha de adición',title:'Canción',track:'Orden del disco',listened:'Tiempo que escuché'}
const demo=[
 {title:'Mar abierto',artist:'Luna Azul',album:'Horizonte',date:'2022',added:'2025-04-01'},
 {title:'Brisa',artist:'Alba',album:'Sur',date:'2020',added:'2025-05-02'},
 {title:'Aurora',artist:'Luna Azul',album:'Albor',date:'2024',added:'2025-01-01'}]
const fold=text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es')
function groups(rows,kind){
 const result=new Map()
 for(const track of rows){
   const key=scopeKey(track,kind)
   const name=kind==='artist'?(track.primary||track.artist):track.album
   if(!name) continue
   if(!result.has(key)) result.set(key,{key,name,track,count:0})
   result.get(key).count++
 }
 return [...result.values()].sort((a,b)=>a.name.localeCompare(b.name,'es'))
}
function directions(key){
 if(['date','added'].includes(key)) return ['Más antigua primero','Más reciente primero']
 if(key==='track') return ['Primera pista primero','Última pista primero']
 if(key==='listened') return ['Menos escuchada','Más escuchada']
 return ['A → Z','Z → A']
}
function Cover({track}){
 const [failed,setFailed]=useState('')
 return track.cover && failed!==track.cover ? <img className="cover" src={track.cover} loading="lazy" alt="" onError={()=>setFailed(track.cover)}/> : <span aria-hidden="true" className={'cover art art'+((track.album||'').length%3)}>♫</span>
}
function App(){
 const [busy,B]=useState(false),[snapshot,V]=useState('')
 const [token,T]=useState(''),[lists,L]=useState([]),[id,I]=useState(''),[rows,R]=useState(demo),[msg,M]=useState(''),[general,setGeneral]=useState([])
 const [artist,setArtist]=useState(''),[album,setAlbum]=useState(''),[query,setQuery]=useState(''),[scoped,setScoped]=useState({}),[times,setTimes]=useState(new Map())
 const scope=album||artist
 function focusArtist(key){setArtist(key);setAlbum('');setQuery('')}
 const artists=React.useMemo(()=>groups(rows,'artist'),[rows])
 const albums=React.useMemo(()=>groups(rows.filter(t=>scopeKey(t,'artist')===artist),'album'),[artist,rows])
 const matches=artists.filter(g=>fold(g.name).includes(fold(query.trim())))
 const artistName=artists.find(g=>g.key===artist)?.name
 const albumName=albums.find(g=>g.key===album)?.name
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
     V(meta.snapshot_id);R(items.map((entry,index)=>{const t=entry?.item??entry?.track;return {index,cover:t?.album?.images?.at(-1)?.url,disc:t?.disc_number,track:t?.track_number,primaryId:t?.artists?.[0]?.id,primary:t?.artists?.[0]?.name,albumId:t?.album?.id,uri:t?.uri,title:t?.name||'Elemento no disponible',artist:t?.artists?.map(a=>a.name).join(', ')||'',album:t?.album?.name||'',date:t?.album?.release_date||'',added:entry?.added_at||'',url:t?.external_urls?.spotify}}));M('')
   }).catch(e=>{if(active)M(e.message)})
   return ()=>{active=false}
 },[id,token])
 const ordered=React.useMemo(()=>arrange(rows,general,scoped,times),[rows,general,scoped,times])
 const positions=React.useMemo(()=>new Map(ordered.map((track,i)=>[track,i])),[ordered])
 const visible=ordered.filter(t=>(!artist||scopeKey(t,'artist')===artist)&&(!album||scopeKey(t,'album')===album))
 const available=Object.keys(fields).filter(k=>k!=='listened'||times.size)
 const playlist=lists.find(p=>p.id===id)
 const changes=ordered.filter((t,i)=>(t.index??rows.indexOf(t))!==i).length
 function preset(value){
   const keys=value==='album'?(album?['track']:artist?['album','track']:['artist','album','track']):value==='recent'?['added']:['title']
   S(keys.map(key=>({key,desc:value==='recent'})))
 }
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
 return <fieldset disabled={busy}><header><strong><i aria-hidden="true">≋</i> Organizador de playlists</strong><button onClick={()=>login().catch(e=>M(e.message))}>{token?'Reconectar':'Conectar con Spotify'}</button></header>
 <div className="hero"><div className="sleeve" aria-hidden="true">{playlist?.images?.[0]?.url?<img src={playlist.images[0].url} alt=""/>:<div className="record"/>}</div><div><small>PLAYLIST</small><h1>{playlist?.name||'Playlist de ejemplo'}</h1><span>{rows.length} canciones</span></div></div>
 <div className="layout"><aside><h2>Organizar</h2><label>Playlist<select value={id} onChange={e=>{focusArtist('');setScoped({});setGeneral([]);I(e.target.value);M('')}}><option value="">Playlist de ejemplo</option>{lists.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
 <label>Buscar artista principal<input type="search" placeholder="Nombre del artista…" value={query} onChange={e=>setQuery(e.target.value)}/></label>
 <div className="artists">{matches.map(g=><button key={g.key} aria-pressed={artist===g.key} onClick={()=>focusArtist(g.key)}><span>{g.name}</span><small>{g.count}</small></button>)}{!matches.length&&<p>Sin artistas que coincidan.</p>}</div>
 {artist&&<button className="back" onClick={()=>focusArtist('')}>← Ver playlist completa</button>}
 <h3>Ordenar {albumName||artistName||'toda la playlist'}</h3>
 <div className="presets">{[['album',album?'Por pista':artist?'Por álbum y pista':'Por artista y álbum'],['alpha','Canciones A–Z'],['recent','Agregadas recientemente']].map(([key,label])=><button key={key} onClick={()=>preset(key)}>{label}</button>)}</div>
  <h3>Prioridad de criterios</h3><p>El siguiente criterio desempata al anterior.</p>{rules.map((r,i)=><div className="rule" key={i}><span>{i+1}.</span><select aria-label={'Criterio '+(i+1)} value={r.key} onChange={e=>S(rules.map((v,j)=>j===i?{...v,key:e.target.value}:v))}>{Object.entries(fields).filter(([k])=>k!=='listened'||times.size).map(([k,v])=><option key={k} value={k} disabled={rules.some((x,j)=>j!==i&&x.key===k)}>{v}</option>)}</select><select aria-label={'Dirección '+(i+1)} value={Number(r.desc)} onChange={e=>S(rules.map((v,j)=>j===i?{...v,desc:e.target.value==='1'}:v))}><option value="0">{directions(r.key)[0]}</option><option value="1">{directions(r.key)[1]}</option></select><button disabled={i===0} aria-label={'Subir criterio '+(i+1)} onClick={()=>move(i,i-1)}>↑</button><button disabled={i===rules.length-1} aria-label={'Bajar criterio '+(i+1)} onClick={()=>move(i,i+1)}>↓</button><button onClick={()=>S(rules.filter((_,j)=>j!==i))} aria-label={"Quitar criterio "+(i+1)}>×</button></div>)}
 <button disabled={rules.length===available.length} onClick={()=>S([...rules,{key:Object.keys(fields).filter(k=>k!=='listened'||times.size).find(k=>!rules.some(r=>r.key===k)),desc:false}])} className="add">+ Agregar criterio</button>
<details><summary>Usar mi tiempo de escucha</summary><p>Selecciona juntos los JSON de música del historial ampliado de Spotify. Se procesan en tu navegador. Los temas sin coincidencia quedan al final.</p><input type="file" multiple accept=".json" onChange={e=>{if(e.target.files.length)importHistory([...e.target.files])}}/></details></aside>
 <section className="preview"><div className="bar"><div><h2>{albumName||artistName||'Playlist completa'}</h2><p>{visible.length} canciones · {scope?'Posiciones dentro de la playlist':changes?changes+' cambian de posición':'Orden original'}</p></div>{id && snapshot && !scope && <div className="actions"><button disabled={!changes} onClick={()=>save(false)}>Aplicar a la original</button><button className="green" onClick={()=>save(true)}>Crear copia ordenada</button></div>}</div>
 {artist&&<div className="albums" aria-label="Filtrar por álbum"><button aria-pressed={!album} onClick={()=>setAlbum('')}>Todos los álbumes</button>{albums.map(g=><button key={g.key} aria-pressed={album===g.key} onClick={()=>setAlbum(g.key)}><Cover track={g.track}/>{g.name}</button>)}</div>}
 <p className="status" role="status">{msg}</p><div className="scroll"><table><thead><tr><th>#</th><th>Canción</th><th>Álbum</th><th>Lanzamiento</th><th>Agregada</th></tr></thead><tbody>{visible.map(t=>{const i=positions.get(t);const before=(t.index??rows.indexOf(t))+1;return <tr key={before}><td><b>{i+1}</b>{before!==i+1&&<small title="Posición original">de {before}</small>}</td><td><div className="song"><Cover track={t}/><div>{t.url?<a href={t.url}>{t.title}</a>:<strong>{t.title}</strong>}<small>{t.artist}</small></div></div></td><td>{t.album}</td><td>{t.date}</td><td>{t.added.slice(0,10)}</td></tr>})}</tbody></table></div></section></div></fieldset>
}
createRoot(document.getElementById('root')!).render(<App/>)