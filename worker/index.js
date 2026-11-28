const OWNER="eduwilliams90-cyber", REPO="mami-tv-addon", BRANCH="main";
const RAW=`https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}`;
const CINEMETA="https://v3-cinemeta.strem.io";
const LOGO="https://eduwilliams90-cyber.github.io/mami-tv-addon/assets/mami-tv-logo.svg";
const CATALOGS=[
{type:"movie",id:"mami_destacadas",name:"Mami TV · Películas para descubrir",source:"catalog/movie/mami_destacadas.json",target:500},
{type:"movie",id:"mami_misterio",name:"Mami TV · Misterio y detectives",genre:"Mystery",target:150},
{type:"movie",id:"mami_comedia",name:"Mami TV · Comedias para sentirse bien",genre:"Comedy",target:150},
{type:"movie",id:"mami_romance",name:"Mami TV · Romance y grandes historias",genre:"Romance",target:150},
{type:"movie",id:"mami_familia",name:"Mami TV · Para disfrutar en familia",genre:"Family",target:150},
{type:"movie",id:"mami_crimen",name:"Mami TV · Crimen e investigación",genre:"Crime",target:150},
{type:"movie",id:"mami_historia",name:"Mami TV · Época e historia",genre:"History",target:150},
{type:"movie",id:"mami_animacion",name:"Mami TV · Animación y fantasía",genre:"Animation",target:150},
{type:"series",id:"mami_series",name:"Mami TV · Series para descubrir",source:"catalog/series/mami_series.json",target:250},
{type:"series",id:"mami_detectives",name:"Mami TV · Series de detectives",genre:"Crime",target:150},
{type:"series",id:"mami_misterios",name:"Mami TV · Misterios y enigmas",genre:"Mystery",target:150},
{type:"series",id:"mami_drama",name:"Mami TV · Grandes dramas",genre:"Drama",target:150},
{type:"series",id:"mami_comedias",name:"Mami TV · Series ligeras y comedias",genre:"Comedy",target:150},
{type:"series",id:"mami_romance_series",name:"Mami TV · Romance y relaciones",genre:"Romance",target:100},
{type:"series",id:"mami_realities",name:"Mami TV · Realities",source:"catalog/series/mami_realities.json",genre:"Reality",target:150}
];
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","access-control-allow-origin":"*","access-control-allow-methods":"GET, OPTIONS","cache-control":"no-store, max-age=0"}});}
async function getCatalog(path){const r=await fetch(`${RAW}/${path}`,{cf:{cacheTtl:300,cacheEverything:true}});if(!r.ok)throw new Error(`GitHub ${r.status}: ${path}`);return r.json();}
async function getPage(type,genre,skip){const p=new URLSearchParams({skip:String(skip)});if(genre)p.set("genre",genre);const r=await fetch(`${CINEMETA}/catalog/${type}/top.json?${p}`,{cf:{cacheTtl:3600,cacheEverything:true}});if(!r.ok)throw new Error(`Cinemeta ${r.status}`);const d=await r.json();return Array.isArray(d.metas)?d.metas:[];}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;}
function dailyShuffle(items,salt=""){const day=new Date().toISOString().slice(0,10);return [...items].sort((a,b)=>hash(day+salt+a.id)-hash(day+salt+b.id));}
function normalize(m,type){if(!m?.id||!m?.name)return null;return {...m,type,poster:m.poster||`https://images.metahub.space/poster/medium/${encodeURIComponent(m.id)}/img`,posterShape:"poster"};}
const ALIASES={Mystery:["mystery","misterio"],Comedy:["comedy","comedia"],Romance:["romance"],Family:["family","familia"],Crime:["crime","crimen"],History:["history","historia","histórico","historico","época","epoca"],Animation:["animation","animación","animacion"],Reality:["reality","reality-tv","realities"],Drama:["drama"]};
function matchesGenre(m,g){if(!g)return true;const a=ALIASES[g]||[g.toLowerCase()];return(m.genres||[]).some(x=>a.includes(String(x).toLowerCase()));}
async function buildCatalog(entry){const local=entry.source?getCatalog(entry.source).catch(()=>({metas:[]})):Promise.resolve({metas:[]});const count=Math.max(2,Math.ceil(entry.target*3/100));const pages=Promise.all(Array.from({length:count},(_,i)=>getPage(entry.type,entry.genre,i*100)));const [seed,remote]=await Promise.all([local,pages]);const seen=new Set(),all=[];for(const raw of [...(seed.metas||[]),...remote.flat()]){const m=normalize(raw,entry.type);if(!m||seen.has(m.id)||!matchesGenre(m,entry.genre))continue;seen.add(m.id);all.push(m);}return dailyShuffle(all,entry.id).slice(0,entry.target);}
export default{async fetch(request){const u=new URL(request.url);if(request.method==="OPTIONS")return new Response(null,{headers:{"access-control-allow-origin":"*","access-control-allow-methods":"GET, OPTIONS"}});if(request.method!=="GET")return json({error:"Method not allowed"},405);
if(u.pathname==="/"||u.pathname==="/manifest.json"){const shelves=dailyShuffle(CATALOGS,"shelves").map(({type,id,name})=>({type,id,name,extra:[{name:"skip",isRequired:false}]}));return json({id:"com.mamitv.catalog",version:"1.3.0",name:"Mami TV",description:"15 colecciones temáticas de películas, series y realities. Orden mezclado diariamente.",logo:LOGO,resources:["catalog"],types:["movie","series"],catalogs:shelves,behaviorHints:{configurable:false,configurationRequired:false}});}
const match=u.pathname.match(/^\/catalog\/(movie|series)\/([a-z0-9_]+)(?:\/skip=(\d+))?\.json$/i);if(!match)return json({error:"Not found"},404);const[,type,id,pathSkip]=match;const entry=CATALOGS.find(c=>c.type===type&&c.id===id);if(!entry)return json({metas:[]},404);const skip=Math.max(0,Number(pathSkip||u.searchParams.get("skip")||0));try{const metas=await buildCatalog(entry);return json({metas:metas.slice(skip,skip+100)});}catch(error){if(entry.source){try{const seed=await getCatalog(entry.source);const fallback=dailyShuffle((seed.metas||[]).map(m=>normalize(m,type)).filter(m=>m&&matchesGenre(m,entry.genre)),entry.id);return json({metas:fallback.slice(skip,skip+100),warning:"Catálogo de respaldo: Cinemeta no respondió."});}catch{}}return json({metas:[],error:String(error)},502);}}};