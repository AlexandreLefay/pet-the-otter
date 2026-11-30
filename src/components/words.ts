/** Les mots d'un titre, et le rang de leur première lettre. */
export const words = (s: string) => {
  let at = 0
  return s.split(' ').map(text => { const w = { text, at }; at += text.length + 1; return w })
}
