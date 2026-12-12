import {readFileSync as read, writeFileSync as write, mkdirSync, rmSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {build,context} from 'esbuild'
import {MeshoptSimplifier as simplify} from 'three/examples/jsm/libs/meshopt_simplifier.module.js'
import {coat} from './src/detail.js'
import {unpack} from './src/decode.js'

const out='dist'
const site=new URL(process.env.SITE_ORIGIN||'https://petmyredpoodle.com')
if(!['http:','https:'].includes(site.protocol))throw Error('Expected an HTTP(S) site origin')
const origin=site.origin
rmSync(out,{recursive:true,force:true})
mkdirSync(out+'/assets',{recursive:true})

function embed(file,type){
  return 'data:'+type+';base64,'+read('src/'+file,'base64')
}
function asset(name,ext,bytes){
  const hash=createHash('sha256').update(bytes).digest('hex').slice(0,16)
  const url=`/assets/${name}.${hash}.${ext}`
  write(out+url,bytes)
  return url
}
const mesh=read('src/sunny.bin')
const files={
  MOBILE_MODEL:asset('curls','bin',await compactMesh(mesh)),
  MESH_URL:asset('sunny','bin',mesh),
  SOUND_URL:asset('sounds','mp3',read('src/sounds.mp3'))
}
async function bundle(entry,extra={}){
  const values={...files,...extra}
  const define=Object.fromEntries(Object.entries(values).map(([key,value])=>[key,JSON.stringify(value)]))
  const result=await build({entryPoints:['src/'+entry+'.js'],bundle:true,write:false,
    target:'es2021',minify:true,legalComments:'inline',define})
  return result.outputFiles[0]
}
const [groom,game]=await Promise.all([bundle('coat-worker'),bundle('main')])
const script=await bundle('boot',{
  GROOM_URL:asset('coat-worker','js',groom.contents),
  GAME_URL:asset('main','js',game.contents)
})
const html=read('src/index.html','utf8')
  .replaceAll('https://petmyredpoodle.com',()=>origin)
  .replace('SUNNY_REGULAR',()=>embed('fonts/SunnySans-Regular.woff2','font/woff2'))
  .replace('SUNNY_MEDIUM',()=>embed('fonts/SunnySans-Medium.woff2','font/woff2'))
  .replace(/(WIDE|SQUARE|NARROW|MOBILE)_POSTER/g,(_,size)=>{
    const name=size.toLowerCase()
    return asset(name,'webp',read('src/posters/'+name+'.webp'))
  })
  .replaceAll('HAND_OPEN',()=>embed('hand.svg','image/svg+xml'))
  .replace('HAND_CLOSED',()=>embed('scritch.svg','image/svg+xml'))
  .replace('SITE_LICENSE',()=>read('LICENSE','utf8'))
  .replace('THREE_LICENSE',()=>read('node_modules/three/LICENSE','utf8'))
  .replace('SITE_SCRIPT',()=>script.text.replace(/<\/script/gi,'<\\/script'))
write(out+'/index.html',html)
write(out+'/sunny.jpg',read('src/sunny.jpg'))
write(out+'/robots.txt',`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`)
write(out+'/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc></url></urlset>\n`)
write(out+'/404.html','<!doctype html><html lang="en"><meta charset="utf-8"><title>Page not found</title><a href="/">Play with Sunny</a></html>')
write(out+'/_headers',`/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
/assets/*
  Cache-Control: public, max-age=31536000, immutable
`)
if(process.argv.includes('--serve')){
  const server=await context({write:false})
  const {port}=await server.serve({host:'127.0.0.1',port:Number(process.env.PORT||4173),servedir:out})
  console.log('Open http://localhost:'+port)
}

async function compactMesh(mesh){
  await simplify.ready
  const header=[],low=[],high=[]
  function channel(n,get){
    let last=0
    for(let i=0;i<n;i++){
      const value=Math.round(get(i)),delta=value-last
      if(!Number.isFinite(value)||Math.abs(value)>32767)throw Error('Mobile attribute overflow')
      const d=delta<<16>>16,code=(d<<1)^(d>>15)
      low.push(code&255);high.push(code>>8);last=value
    }
  }
  coat(.50,await unpack(mesh),(name,skin,roots,state)=>{
    const {position:[pos],normal:[normal],binds:[weights],tint:[color]}=skin.attrs
    const locks=new Uint8Array(pos.length/3)
    for(let i=0;i<locks.length;i+=13)locks[i]=1
    const original=skin.index[0]
    const ratio=name==='head'||name==='jaw'?.165:.11
    const [idx]=simplify.simplifyWithAttributes(original,pos,3,normal,3,[.025,.025,.025],locks,
       Math.ceil(original.length*ratio/3)*3,.009)
    const hits=Math.ceil(locks.length/13)
    for(const i of idx)locks[i]=1
    const vertices=[],remap=new Uint16Array(locks.length)
    for(let i=0;i<locks.length;i++)if(locks[i])remap[i]=vertices.push(i)-1
    const n=vertices.length
    header.push([name,n,hits,idx.length,roots.length,state])
    channel(n,i=>vertices[i]%13===0?1:0)
    for(const [a,quant] of [[pos,320],[normal,127],[weights,1],[color,256]]){
      for(let j=0;j<3;j++)channel(n,i=>a[3*vertices[i]+j]*(a===weights&&j===2?1024:quant))
    }
    for(let j=0;j<3;j++)channel(idx.length/3,i=>remap[idx[3*i+j]])
    for(const key of ['p','n','bind'])for(const axis of ['x','y','z']){
      const scale=key==='p'?512:key==='n'?512:axis==='z'?1024:1
      channel(roots.length,i=>(roots[i][key][axis]-(key==='p'&&axis==='y'?40:0))*scale)
    }
  })
  const meta=Buffer.from(JSON.stringify(header)),length=Buffer.alloc(4)
  length.writeUInt32LE(meta.length)
  return gzipSync(Buffer.concat([length,meta,Buffer.from(low),Buffer.from(high)]),{level:9})
}
