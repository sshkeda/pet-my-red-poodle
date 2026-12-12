export function unavailable(){
  window.firstTouch?.()
  document.getElementById('retry').hidden=false
}

export function reveal(){
  performance.mark('sunny-interactive')
  const picture=document.querySelector('picture')
  if(!picture)return
  requestAnimationFrame(()=>{
    picture.classList.add('ready')
    setTimeout(()=>picture.remove(),135)
  })
}
