# whoami

My digital room, in 3D. Look around, click on things, and get to know me from them.

**Live:** https://hengvichet123.github.io/whoami/ (on a computer or a phone)

![The desk at night](docs/screenshots/desk.jpg)

**The desk.** Watch a trailer or play music on the TV, change the lights with the small round controller, and ask the right monitor a question about me.

## Look around

| The AR glasses | My apps |
|---|---|
| ![The AR glasses](docs/screenshots/glasses.jpg) | ![My apps](docs/screenshots/apps.jpg) |
| They lie on the desk. Put them on, and things in the room tell their story as holograms. | The middle monitor shows the apps I built, with links to try them. |

| The living room | The cat |
|---|---|
| ![The living room](docs/screenshots/living.jpg) | ![The cat](docs/screenshots/cat.jpg) |
| Click a place to walk there, or double-click the floor to stand exactly there. Drag to look around, scroll or pinch to get closer. Click the sofa to sit down. | Click it to come closer, then pet it. It meows and purrs. |

| Chess | Rooftop Cat |
|---|---|
| ![Chess](docs/screenshots/chess.jpg) | ![Rooftop Cat](docs/screenshots/game.jpg) |
| Play against Stockfish, on easy, medium or hard. My pieces are only visible through the glasses. | Pick up the controller on the coffee table and jump from roof to roof. |

| The whole home | The bedroom |
|---|---|
| ![The whole home](docs/screenshots/map.jpg) | ![The bedroom](docs/screenshots/bed.jpg) |
| The disc on the drawers shows every room as a small hologram. Turn it, zoom in, move it. | Turn off the light and only the sleeping light stays on. The picture over the bed can change. |

| The bathroom | The kitchen |
|---|---|
| ![The bathroom](docs/screenshots/bath.jpg) | ![The kitchen](docs/screenshots/kitchen.jpg) |
| The tap, the shower and the bathtub all run. The curtain closes. | Open the fridge, turn on the stove, start the washing machine. |

## Run it

```sh
npm install
npm run dev
```

<details>
<summary><b>Where to change things in the code</b></summary>

- **Words:** `src/stories.ts`. One entry per thing in the room.
- **3D pieces that pop up:** `src/Hologram.tsx`
- **The room itself:** `src/Room3D.tsx`
- **The "ask me" monitor:** answers in `src/answers.ts`, screen in `src/Monitors.tsx`
- **Pictures on the wall:** files in `public/art`, list in `src/Wall.tsx`
- **The digital picture over the bed:** list in `src/Panel.tsx`
- **The AR glasses:** `src/Glasses.tsx`. A real object: it lies where you took it off, and digital things only show while it is on.
- **Walking:** click a place to go there, click the sofa to sit down (`Walk` and `VIEWS` in `src/Room3D.tsx`)
- **The game on the TV:** `src/Game.tsx` (Rooftop Cat), `src/Pad.tsx` (the controller on the coffee table)
- **The sign:** `src/Sign.tsx`
- **How devices are controlled:** glasses on = light controls next to the device (`src/Screens.tsx`); glasses off = the remote (`src/Remote.tsx`)
- **The gaming lights:** colours in `src/rgb.ts`, lamps in `src/GameLights.tsx`
- **Music and trailers (both play on the TV):** `src/music.ts`, `src/trailers.ts`
- **The cat:** `src/Cat.tsx` (shape and behaviour), `src/fur.ts` (fur), `src/meow.ts` and `src/purr.ts` (sounds, files in `public/cat`)
- **Bedroom, bathroom and the doors:** `src/Rooms.tsx`
- **Furniture:** `src/Desk.tsx`, `src/Drawers.tsx`, `src/Lounge.tsx` (sofa, chairs, glass table, shelves), `src/DeskChair.tsx`, `src/Games.tsx` (the game rack; the games are made up), `src/OnDrawers.tsx` (things on the chest), `src/CatMug.tsx`
- **The disc on the drawers (the whole home as a hologram):** `src/HomeMap.tsx`. It shows the real rooms, so it never has to be updated.
- **The kitchen:** `src/Kitchen.tsx`; **stickers:** `src/Stickers.tsx`; **books:** `src/Books.tsx`
- **The chess game:** `src/ChessTable.tsx` (board and pieces), `src/engine.ts` (how strong it plays)

For testing, add `?open=shelf` to open one story, `?glasses=1` to start with the glasses on, or `?hour=21` to set the time of day. With `npm run dev`, `?person=1` puts a 1.70 m figure next to the desk to check sizes.

</details>

## Credits

Plants, the bookshelf, small books, the chess set, the food, pot, bowl and board in the kitchen, the camera, stone cat and duck on the bookshelf, and textures are CC0 from [Poly Haven](https://polyhaven.com). The AR glasses are SyncGlass, my own model. The bedding and throws are my own cloth simulations.

Sofa, bed, cushions, chairs: [Amazon Berkeley Objects](https://amazon-berkeley-objects.s3.amazonaws.com/index.html) (c) Amazon.com, CC BY 4.0, made smaller and recoloured (items B07P5LM5CQ, B075QFCHM9, B074VLRP9S, B074VKWJWP, B07JLGCKPV, B07B4Z6PYT, B075YN3HPQ, B07DC15YRP).

From Sketchfab, CC BY 4.0, made smaller, some recoloured:
- [Headphones Skullcandy Crusher Wireless](https://sketchfab.com/3d-models/4e902017e4624547b440da0a6658a689) by Ankledot
- [CR4-B (TV remote)](https://sketchfab.com/3d-models/5a55cb61df1f4a5da29a985b2dd96105) by cleanremote
- [Toilet](https://sketchfab.com/3d-models/132a8ee2af3a40d39d270fbed3d3666c) by hippostance
- [Velvet Bean Bag](https://sketchfab.com/3d-models/bee48f52ffe5407fab1f0f8b206f4424) by Blerim_Arifi
- [Hangers W Clothes](https://sketchfab.com/3d-models/6df08ef8a8504504911ef520cd870aa8) by melaamory
- [T-Shirt On Hanger](https://sketchfab.com/3d-models/5263eaaaed8041ef8413746306284bb8) by FeisalKassim
- [Male jeans](https://sketchfab.com/3d-models/42c9ae9b6b724735851cb72417c296c5) by assetfactory
- [White Towel](https://sketchfab.com/3d-models/35b76b90614d49a3aa92eeeb6afec60f) by anezka
- [sneakers](https://sketchfab.com/3d-models/689c29ec3a8a4f44b32f616bcb97cfaa) by abazibiz
- [Shoes Violet](https://sketchfab.com/3d-models/8bd01d4db0b142dd918dd374de9b4c1b) by topfrank2013
- [Playstation 5 Dualsense](https://sketchfab.com/3d-models/878c1f882808477ab81c2fe86d5a3936) by AHarmlessPotato
- [Play Station 5](https://sketchfab.com/3d-models/1b1adbe34d824862b13414110c717253) by Welllan
- [Vintage Style Kettle](https://sketchfab.com/3d-models/8e53dadfbcdf4875bc6190545f9f688b) by AardwolfDigital

The globe uses [Natural Earth](https://www.naturalearthdata.com) land data (public domain).

The chess opponent is [Stockfish.js 10](https://github.com/nmrugg/stockfish.js) (GPL-3.0, licence in `public/stockfish/Copying.txt`), running unchanged in the visitor's browser. Chess rules: [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause).

Music: "LOFI AMBIENT SONGS !" by [Loyalty Freak Music](https://archive.org/details/loyalty-freak-music-lofi-ambient-songs) (CC0). "The End of the World" (Sienna Spiro, from Avengers: Doomsday) and the trailers are played by YouTube from the studios' and distributors' own channels.

The cat photo on the wall is [Ready to play](https://commons.wikimedia.org/wiki/File:Ready_to_play_(Unsplash).jpg) by Dariusz Sankowski (CC0).

The cat's voice is real: [meows by peridactyloptrix](https://freesound.org/people/peridactyloptrix/sounds/214759/) and [purring by cubilon](https://freesound.org/people/cubilon/sounds/130968/), both CC0 from Freesound.

Other photos on the wall and on the digital picture are from Unsplash ([licence](https://unsplash.com/license)): [Anna Popović](https://unsplash.com/photos/x7HJdJZqplo), [Julien Moreau](https://unsplash.com/photos/688Fna1pwOQ), [Gabriel Santiago](https://unsplash.com/photos/1vYkQVDWXl0), [Marat Gilyadzinov](https://unsplash.com/photos/wpTWYBll4_w), [Rodion Kutsaev](https://unsplash.com/photos/IJ25m7fXqtk), [Padurariu Alexandru](https://unsplash.com/photos/iNmouRApXYM), [Samuel Zeller](https://unsplash.com/photos/j0g8taxHZa0), [Greg Rakozy](https://unsplash.com/photos/oMpAz-DN-9I), [NASA](https://unsplash.com/photos/6-jTZysYY_U), [Dmitry Sytnik](https://unsplash.com/photos/bW2vHKCxbx4), [Marcelo Quinan](https://unsplash.com/photos/R3pUGn5YiTg), [贝莉儿 NG](https://unsplash.com/photos/bviex5lwf3s), [Michael Baird](https://unsplash.com/photos/6WLGMivmV00).

Paintings on the song covers are public domain, from Wikimedia Commons: Monet (Water Lilies), Renoir (Dance at Le Moulin de la Galette), Constable (Cloud Study), Friedrich (Two Men Contemplating the Moon), Cézanne (The Basket of Apples).
