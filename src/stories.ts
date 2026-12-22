/* What each thing in the room says about me. Click a thing and its story pops up in 3D.
   Edit the words here; the 3D piece above the words is picked by `piece` (see Hologram.tsx). */
export type Piece = 'apps' | 'cards' | 'globe' | 'statue' | 'cameras' | 'temple' | 'none' | 'chess' | 'map' | 'device'
export type V3 = [number, number, number]
export type Story = {
  id: string
  hint: string // small label when the pointer is on the thing
  title: string
  text: string[]
  links?: { label: string; href: string }[]
  piece: Piece // 'device' = a real thing that works without the glasses
  view: 'left' | 'window' | 'desk' | 'right'
  label: V3 // where the hint floats
  at: V3 // the thing itself
  from: V3 // where the visitor stands to look at it
  look?: V3 // where they look, if not at the thing itself
  fromNarrow?: V3 // the same two on a phone
  lookNarrow?: V3
  fromTouch?: V3 // and on a phone held sideways
  lookTouch?: V3
}

/* The desk and the chess corner are built facing the wall at -z, then turned as one block onto their place in the room.
   desk() and chess() turn a point of the block into a point in the room. Labels inside a block stay in the block's own numbers. */
export type Block = { position: V3; rotation: V3 }
export const DESK: Block = { position: [0.5, 0, -0.6], rotation: [0, -Math.PI / 2, 0] }
export const CHESS: Block = { position: [1.3, 0, -0.29], rotation: [0, -Math.PI / 2, 0] }
const turned = (b: Block) => (x: number, y: number, z: number): V3 => [b.position[0] - z, y, b.position[2] + x]
const desk = turned(DESK), chess = turned(CHESS)

export const STORIES: Record<string, Story> = {
  cat: {
    id: 'cat', hint: 'Pet the cat', title: 'Cat', text: [], piece: 'device', view: 'right', label: [-0.1, 0.9, 2.2], at: [-0.17, 0.56, 2.25],
    from: [-0.12, 0.9, 1.56], look: [-0.13, 0.575, 2.25],
  },
  window: {
    id: 'window', hint: 'Whose room is this?', title: 'Hi, I’m Vichet.',
    text: ['I’m from Cambodia, and I’m a master’s student at Toyohashi University of Technology in Japan.', 'This is my digital room. Click on anything you’re curious about.'],
    piece: 'none', view: 'window', label: [0.4, 1.78, -2.5], at: [0.2, 1.75, -2.6], from: [0.5, 1.55, -0.3],
  },
  monitor: {
    id: 'monitor', hint: 'What’s on the screen?', title: 'I build apps for my own problems.',
    text: ['Studying Japanese. Keeping my part-time work under the 28-hour limit. Remembering what I lifted last time.'],
    links: [
      { label: 'Japanese Mind Palace', href: 'https://hengvichet123.github.io/jmp/' },
      { label: 'shift-hours', href: 'https://hengvichet123.github.io/shift-hours/' },
      { label: 'Lift Log', href: 'https://hengvichet123.github.io/lift-log/' },
    ],
    piece: 'apps', view: 'desk', label: [0, 1.42, -2.1], at: desk(0, 1.09, -2.18), from: desk(0.1, 1.36, -0.55),
  },
  laptop: {
    id: 'laptop', hint: 'What’s he working on?', title: 'Computer vision, one minute at a time.',
    text: ['I’m making short videos that explain computer vision. The first one shows how two cameras find depth. It’s still in progress.'],
    links: [
      { label: 'ComputerVisionLad', href: 'https://hengvichet123.github.io/computervisionlad/' },
      { label: 'GitHub', href: 'https://github.com/HengVichet123' },
    ],
    piece: 'cameras', view: 'desk', label: [-0.82, 1.42, -2.0], at: desk(-0.82, 1.09, -2.07), from: desk(-0.3, 1.36, -0.6),
  },
  notebooks: {
    id: 'notebooks', hint: 'What’s he studying?', title: 'Japanese, every way I can.',
    text: ['I passed JLPT N2, and now I’m studying for N1. I built my own app for it.'],
    links: [{ label: 'Try the app', href: 'https://hengvichet123.github.io/jmp/' }],
    piece: 'cards', view: 'desk', label: [1.08, 1.0, -1.57], at: desk(1.06, 0.8, -1.57), from: desk(0.8, 1.35, -0.7),
  },
  cork: {
    id: 'cork', hint: 'Where has he been?', title: 'Phnom Penh to Toyohashi.',
    text: ['2017 · Institute of Technology of Cambodia', '2020 · MEXT scholarship, Japanese course in Tokyo', '2021 · Kitakyushu KOSEN', '2024 · Toyohashi University of Technology', '2026 · Master’s course, computer vision'],
    piece: 'globe', view: 'window', label: [-1.85, 2.08, -2.45], at: [-1.85, 1.65, -2.54], from: [-1.05, 1.55, -1.2],
  },
  shelf: {
    id: 'shelf', hint: 'What does he research?', title: 'I complete broken things.',
    text: ['Give me an object with missing or hidden parts. My research generates its full 3D shape.'],
    piece: 'statue', view: 'left', label: [-2.3, 1.95, 0.4], at: [-2.43, 1.1, 0.35], from: [-0.85, 1.4, 0.45],
  },
  home: {
    id: 'home', hint: 'Where is home?', title: 'Home is Cambodia.',
    text: ['I grew up in Phnom Penh and came to Japan in 2020.'],
    piece: 'temple', view: 'window', label: [1.05, 0.96, -2.2], at: [1.05, 0.8, -2.2], from: [0.8, 1.3, -1.0],
  },
  map: { // the disc on the drawers: the whole home as a hologram (HomeMap.tsx)
    id: 'map', hint: 'See the whole home', title: 'The whole home', text: [], piece: 'map', view: 'window', label: [0.68, 0.84, -2.2], at: [0.68, 0.66, -2.2],
    from: [0.68, 1.5, -0.72], look: [0.68, 0.97, -2.12],
  },
  tv: {
    id: 'tv', hint: 'Watch a trailer', title: 'TV', text: [], piece: 'device', view: 'desk', label: [2.9, 2.6, -0.6], at: [2.95, 2.05, -0.6],
    from: [1.48, 1.96, -0.42], look: [2.95, 1.99, -0.42], fromNarrow: [0.45, 1.8, -0.6], lookNarrow: [2.95, 1.7, -0.6],
  },
  game: { // the controller is in the hand; played from the sofa
    id: 'game', hint: 'Play a game', title: 'Game', text: [], piece: 'device', view: 'right', label: [0, 0, 0], at: [2.95, 1.9, -0.6], from: [-0.9, 1.12, 1.78],
  },
  chess: {
    id: 'chess', hint: 'Fancy a game?', title: 'Chess', text: [], piece: 'chess', view: 'right', label: [2.6, 1.3, -0.4], at: chess(2.6, 0.74, -0.4),
    from: chess(1.86, 1.59, -0.4), look: chess(2.8, 0.79, -0.4), fromNarrow: chess(2.2, 1.55, -0.4), lookNarrow: chess(2.55, 0.76, -0.4), fromTouch: chess(2.38, 1.33, -0.21), lookTouch: chess(2.6, 0.77, -0.21),
  },
}
