const client_id = 'b0af5833bc3242998ab253d34718d86a'
const redirect_uri = 'http://127.0.0.1:5173/callback'
const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
export async function login() {
  const verifier = encode(crypto.getRandomValues(new Uint8Array(48)))
  const state = crypto.randomUUID()
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  sessionStorage.setItem('login', JSON.stringify({verifier,state}))
  location.assign('https://accounts.spotify.com/authorize?' + new URLSearchParams({client_id,redirect_uri,state,response_type:'code',code_challenge_method:'S256',code_challenge:encode(new Uint8Array(hash)),scope:'playlist-read-private playlist-read-collaborative playlist-modify-public playlist-modify-private'}))
}
export async function session() {
  if (location.pathname === '/callback') {
    const query = new URLSearchParams(location.search)
    history.replaceState({}, '', '/')
    const saved = JSON.parse(sessionStorage.getItem('login') || 'null')
    sessionStorage.removeItem('login')
    if (!saved || query.get('state') !== saved.state || !query.get('code')) throw Error('Inicio de sesión cancelado o caducado. Vuelve a conectar.')
    const response = await fetch('https://accounts.spotify.com/api/token',{method:'POST',body:new URLSearchParams({client_id,redirect_uri,grant_type:'authorization_code',code:query.get('code')!,code_verifier:saved.verifier})})
    if (!response.ok) throw Error('Spotify no pudo completar el inicio de sesión.')
    sessionStorage.setItem('token',(await response.json()).access_token)
  }
  return sessionStorage.getItem('token')
}
export async function read(path:string,token:string) {
  const response = await fetch('https://api.spotify.com/v1/'+path,{headers:{Authorization:'Bearer '+token}})
  if (response.status === 401) { sessionStorage.removeItem('token'); throw Error('La sesión venció. Vuelve a conectar.') }
  if (!response.ok) throw Error('Spotify respondió con el código '+response.status+'. Intenta nuevamente.')
  return response.json()
}
export async function pages(path:string, token:string) {
  const result = []
  while(path) {
    const page = await read(path,token)
    result.push(...page.items)
    path = page.next ? new URL(page.next).pathname.slice(4)+new URL(page.next).search : ''
  }
  return result
}
async function write(path:string, method:string, body:object, token:string) {
  const response = await fetch('https://api.spotify.com/v1/'+path, {
    method, headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'}, body:JSON.stringify(body)
  })
  if (!response.ok) throw Error(response.status === 403 ? 'Acceso denegado. Reconecta para conceder permisos de edición.' : 'Spotify respondió con '+response.status+'. Revisa la playlist antes de reintentar.')
  return response.json()
}
export async function saveOrder(id:string, snapshot:string, positions:number[], token:string) {
  const current = await read('playlists/'+id+'?fields=snapshot_id',token)
  if(current.snapshot_id!==snapshot) throw Error('La playlist cambió. Vuelve a seleccionarla para cargar el orden actual.')
  const sequence=positions.map((_,i)=>i)
  for(let i=0;i<positions.length;i++){
    const start=sequence.indexOf(positions[i],i)
    if(start===i) continue
    let length=1
    while(i+length<positions.length && sequence[start+length]===positions[i+length]) length++
    const result=await write('playlists/'+id+'/items','PUT',{range_start:start,range_length:length,insert_before:i,snapshot_id:snapshot},token)
    snapshot=result.snapshot_id
    sequence.splice(i,0,...sequence.splice(start,length))
    i+=length-1
  }
  return snapshot
}
export async function saveCopy(name:string,uris:string[],token:string){
  if(uris.some(uri=>!/^spotify:(track|episode):/.test(uri))) throw Error('La lista contiene elementos que Spotify no puede copiar.')
  const copy=await write('me/playlists','POST',{name,public:false},token)
  try {
    for(let i=0;i<uris.length;i+=100) await write('playlists/'+copy.id+'/items','POST',{uris:uris.slice(i,i+100)},token)
  } catch(error){throw Error('Se creó «'+name+'», pero la carga quedó incompleta. '+error.message)}
  return copy
}
