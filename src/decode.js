export const parts=[["body",12766,25528],["head",15982,31968],["jaw",2220,4436],["ear",3310,6616],["ear",3312,6620],["tail",2348,4696],["front",4650,9296],["front",4652,9300],["hind",7804,15604],["hind",7832,15660]], legs=[[[-6.65,46,20],[-7.3,31,17.7],[-7.15,8,20],[-7.15,3.1,21.5]],[[6.65,46,20],[7.3,31,17.7],[7.15,8,20],[7.15,3.1,21.5]],[[-6.6,47,-22],[-7.35,30,-16],[-7.8,14,-26.5],[-7.8,3.1,-24]],[[6.6,47,-22],[7.35,30,-16],[7.8,14,-26.5],[7.8,3.1,-24]]];

export async function unpack(compressed){
 if(!compressed){
   const response=await fetch(MESH_URL)
   if(!response.ok)throw Error('Mesh unavailable')
   compressed=await response.arrayBuffer()
 }
 const source=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
 const src=unpackChannels(parts,await new Response(source).arrayBuffer())
 const buf=new ArrayBuffer(parts.reduce((size,[,nv,nt])=>size+nv*36+nt*12,0))
 let k=0,at=0;
 for(let [,nv,nt] of parts){
  let values=new Float32Array(buf,at,nv*9);
  for(let j=0;j<9;j++){
   let last=0;for(let i=0;i<nv;i++)values[i*9+j]=(last+=src[k++])/(j<3?320:j<6?255:j<8?1:1024)
  }
  at+=nv*36;
  let tri=new Uint32Array(buf,at,nt*3),last=0;
  for(let i=0;i<nt*3;i++)tri[i]=last+=src[k++];
  at+=nt*12
 }
 return buf
}

// Zigzag-encoded deltas, low bytes first.
function unpackChannels(parts,buffer){
  const bytes=new Uint8Array(buffer)
  const output=new Int16Array(bytes.length/2)
  let k=0
  for(let channel=0;channel<10;channel++){
    let start=0
    for(const [,vertices,triangles] of parts){
      const offset=start+channel*vertices
      const count=channel===9?3*triangles:vertices
      for(let i=offset;i<offset+count;i++){
        const coded=bytes[k]|bytes[k+output.length]<<8
        output[i]=(coded>>>1)^-(coded&1)
        k++
      }
      start+=9*vertices+3*triangles
    }
  }
  if(k!==output.length)throw Error('Unexpected mesh size')
  return output
}
