export function scopeKey(track, kind) {
  if(kind === 'artist') return 'artist:'+ (track.primaryId || track.artist)
  return 'album:'+ JSON.stringify([scopeKey(track,'artist'),track.albumId || track.album])
}

export function arrange(rows, globalRules, scoped, minutes) {
  const compare = rules => (a,b) => {
    for(const rule of rules) {
      let delta
      if(rule.key === 'listened') {
        const left=minutes.get(a.uri), right=minutes.get(b.uri)
        if(left == null && right != null) return 1
        if(right == null && left != null) return -1
        delta=(left ?? 0)-(right ?? 0)
      } else {
        const value=t=>rule.key==='artist'?(t.primary||t.artist):t[rule.key]
        const left=value(a), right=value(b)
        if(!left && right) return 1
        if(!right && left) return -1
        delta=rule.key==='track'?((a.disc||1)-(b.disc||1) || (left||0)-(right||0)):String(left||'').localeCompare(String(right||''),'es',{numeric:true,sensitivity:'base'})
      }
      if(delta) return rule.desc ? -delta : delta
    }
    return 0
  }
  const result=[...rows].sort(compare(globalRules))
  for(const kind of ['artist','album']) {
    const slots=new Map()
    result.forEach((track,index)=>{
      const group=scopeKey(track,kind)
      if(!scoped[group]?.length) return
      if(!slots.has(group)) slots.set(group,[])
      slots.get(group).push(index)
    })
    for(const [group,indices] of slots) {
      const sorted=indices.map(i=>result[i]).sort(compare(scoped[group]))
      indices.forEach((position,i)=>{result[position]=sorted[i]})
    }
  }
  return result
}
