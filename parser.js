/* Pure helpers; only matching media objects are accepted. */
const ReelParser = (() => {
  const fields = ['account_id','account_name','published_date','plays','likes','comments'];
  const parseURL = (url) => {
    const u = new URL(url);
    const m = u.pathname.match(/^\/(?:([A-Za-z0-9_.]+)\/)?(reel|p)\/([A-Za-z0-9_-]+)\/?$/);
    if (!['https://www.instagram.com','https://instagram.com'].includes(u.origin) || !m) throw Error('Invalid Instagram post or Reel URL');
    return {owner:m[1] || null,route:m[2],code:m[3]};
  };
  const integer = v => {
    if (typeof v === 'string' && /^\d+$/.test(v)) v = Number(v);
    return Number.isSafeInteger(v) && v >= 0 ? v : null;
  };
  const id = v => typeof v === 'string' && /^\d+$/.test(v) ? v : integer(v) !== null ? String(v) : null;
  const username = v => typeof v === 'string' && /^[A-Za-z0-9_.]+$/.test(v) ? v : null;
  const date = v => {
    let d;
    const n = integer(v);
    if (n !== null) d = new Date(n > 1e12 ? n : n*1000);
    else if (typeof v === 'string' && /^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/i.test(v)) d = new Date(v);
    else return null;
    return Number.isFinite(+d) && d.getUTCFullYear() >= 2010 && +d <= Date.now()+86400000 ? d.toISOString() : null;
  };
  const decode = raw => {
    // Quote long numeric identifiers before JSON.parse can round them.
    // Skip all other string literals, including captions containing JSON.
    const s = raw.trim().replace(/^for\s*\(;;\);\s*/, '')
      .replace(/("(?:pk|id|pk_id)"\s*:\s*)(\d{16,})(?=\s*[,}])|"(?:[^"\\]|\\.)*"/g,
        (whole,key,digits)=>key ? key+'"'+digits+'"' : whole);
    try {return [JSON.parse(s)];} catch (_) {return s.split('\n').flatMap(l=>{try{return [JSON.parse(l)];}catch(_){return [];}});}
  };
  // Only classify from explicit media metadata; /p/ alone is not a photo.
  const mediaType = o => {
    if (o.product_type === 'clips') return 'Reel';
    const t = integer(o.media_type);
    if (t === 8 || o.__typename === 'GraphSidecar') return 'Carousel Post';
    if (t === 1 || o.__typename === 'GraphImage') return 'Photo Post';
    if (t === 2 || o.__typename === 'GraphVideo' || o.is_video === true) return 'Video Post';
    return null;
  };
  const noPlays = d => ['Photo Post','Carousel Post'].includes(d.content_type);
  const missingFields = d => fields.filter(k => !(k==='plays' && noPlays(d)) && d[k]===undefined)
    .concat(d.content_type==='Post' || !d.content_type ? ['content type'] : []);
  const hidden = new WeakSet();
  const merge = (d, o) => {
    if (o.like_and_view_counts_disabled === true) hidden.add(d);
    const t = mediaType(o);
    if (t && (d.content_type!=='Reel' || t==='Reel')) {
      // Avoid overriding a specific type with a less-specific video marker.
      if (t!=='Video Post' || !['Photo Post','Carousel Post'].includes(d.content_type)) d.content_type=t;
    }
    for (const [key,dst] of [['play_count','plays'],['like_count','likes'],['comment_count','comments']]) {
      const n=integer(o[key]); if(n!==null) d[dst]=n;
    }
    // Graph-style post payloads may expose total counts in nested count objects.
    if (d.likes===undefined) { const n=integer(o.edge_media_preview_like?.count); if(n!==null) d.likes=n; }
    if (d.comments===undefined) { const n=integer(o.edge_media_to_parent_comment?.count); if(n!==null) d.comments=n; }
    if (hidden.has(d)) {delete d.likes; delete d.plays;}
    for (const key of ['taken_at','taken_at_timestamp','published_at','created_at']) {
      const dt=date(o[key]); if(dt){d.published_date=dt;break;}
    }
    for (const key of ['user','owner']) {
      const u=o[key], name=username(u?.username);
      if (!name || (d.account_name && d.account_name.toLowerCase()!==name.toLowerCase())) continue;
      d.account_name=name;
      const i=id(u.pk)??id(u.id)??id(u.pk_id); if(i!==null) d.account_id=i;
      break;
    }
  };
  const capture = (raw, code, data) => {
    if (typeof raw !== 'string' || !raw.includes(code)) return 0;
    let matches=0;
    for (const root of decode(raw)) {
      const stack=[root];
      while(stack.length) {
        const x=stack.pop(); if(!x || typeof x!=='object') continue;
        if(!Array.isArray(x) && (x.code===code || x.shortcode===code)) {merge(data,x);matches++;}
        for(const v of Object.values(x)) if(v && typeof v==='object') stack.push(v);
      }
    }
    return matches;
  };
  return {fields,parseURL,username,date,capture,noPlays,missingFields};
})();
if(typeof module!=='undefined') module.exports=ReelParser;
