/* What the "ask me" screen on the desk can answer. Add a line here to teach it something new.
   `keys` = words that lead to this answer; `see` = the thing in the room that shows it. */
export type Answer = { q: string; keys: string; a: string; see?: string; link?: { label: string; href: string } }
export const ANSWERS: Answer[] = [
  { q: 'Who are you?', keys: 'who name vichet heng yourself introduce about', a: 'I’m HENG Vichet. I’m from Cambodia, and I’m a master’s student at Toyohashi University of Technology in Japan.', see: 'window' },
  { q: 'Where are you from?', keys: 'from country home cambodia phnom penh born grow grew city', a: 'Phnom Penh, Cambodia. I came to Japan in 2020.', see: 'home' },
  { q: 'What do you research?', keys: 'research study field computer vision 3d object shape lab thesis missing broken', a: 'Computer vision and 3D data. Give me an object with missing or hidden parts, and my research generates its full 3D shape.', see: 'shelf' },
  { q: 'What have you built?', keys: 'built build apps app projects project software make made program code portfolio work', a: 'Japanese Mind Palace for studying Japanese, shift-hours for part-time work, and Lift Log for workouts.', see: 'monitor' },
  { q: 'Which schools did you go to?', keys: 'school schools university education kosen college student study path career history where been degree', a: 'Institute of Technology of Cambodia, Kitakyushu KOSEN, and now Toyohashi University of Technology.', see: 'cork' },
  { q: 'How did you come to Japan?', keys: 'japan why come came scholarship mext move moved', a: 'With a MEXT scholarship, in 2020. I started with a Japanese course in Tokyo.', see: 'cork' },
  { q: 'Do you speak Japanese?', keys: 'japanese language languages speak jlpt n1 n2 kanji', a: 'Yes. I passed JLPT N2, and I’m studying for N1 with an app I built myself.', see: 'notebooks' },
  { q: 'How is your English?', keys: 'english toeic language languages speak score', a: 'My TOEIC Listening & Reading score is 870.' },
  { q: 'What are you working on now?', keys: 'now working current currently video videos youtube channel progress', a: 'ComputerVisionLad: short videos that explain computer vision. It’s still in progress.', see: 'laptop' },
  { q: 'Can I see your code?', keys: 'code github source repository repo open', a: 'It’s on my GitHub.', link: { label: 'Open GitHub', href: 'https://github.com/HengVichet123' } },
  { q: 'Want to play chess?', keys: 'chess game play fun bored', a: 'The board is ready by the front door.', see: 'chess' },
]
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 1 && !SKIP.has(w))
const SKIP = new Set('the is are was do does did you your can have has what which how of to in on me my it and for tell about'.split(' '))
/** Best answers first; the last word may be half typed. */
export function find(text: string): Answer[] {
  const t = words(text)
  if (!t.length) return []
  return ANSWERS.map((a) => {
    const k = new Set([...words(a.keys), ...words(a.q)])
    let s = 0
    t.forEach((w) => { if (k.has(w)) s += 3; else if ([...k].some((x) => (w.length > 2 && x.startsWith(w)) || (x.length > 3 && w.startsWith(x)))) s += 1.5 })
    if (a.q.toLowerCase().startsWith(text.trim().toLowerCase())) s += 2
    return { a, s }
  }).filter((x) => x.s > 0).sort((x, y) => y.s - x.s).map((x) => x.a)
}
