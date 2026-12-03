let travas = 0

export function travarRolagem(): () => void {
  travas += 1
  document.body.style.overflow = 'hidden'
  let liberada = false
  return () => {
    if (liberada) return
    liberada = true
    travas = Math.max(0, travas - 1)
    if (travas === 0) document.body.style.overflow = ''
  }
}
