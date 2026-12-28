// The office drawn as pixel art: one SVG string. Pure functions of the scene.

export type HeadStyle = 'short' | 'beard' | 'glasses' | 'curly' | 'long' | 'hijab' | 'grey'
export type Look = { skin: string; hair: string; style: HeadStyle; shirt: string; pants: string; tie?: string }
export type Seat = { name: string; tip: string; look: Look }
export type Scene = {
  isMainBusy: boolean
  mainTip: string
  desks: (Seat | undefined)[]
  resting: Seat[]
  waiting: number
}

export const DESKS = 8

const VW = 316
const VH = 196
const LEFT = 10
const WIDTH = 296
const FLOOR_Y = [38, 74, 110, 146]

const C = {
  ink: '#1f2433', frame: '#33415c', wall: '#465a80', accent: '#ffb703', partition: '#263248',
  wood: '#c8935a', woodDark: '#9c6b3b', floor: '#a47b52', floorLine: '#8a6440', eye: '#241a1a',
  shoe: '#25222b', white: '#ffffff', glass: '#bfe6f7', sky: '#bfe6f7', leaf: '#3f9a4a', leaf2: '#5bbd62', pot: '#b9683a',
}

// ---------------------------------------------------------------- sprites

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const r = (x: number, y: number, w: number, h: number, fill: string, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${extra}/>`

const text = (x: number, y: number, s: string, size: number, fill: string, weight = 700) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="middle" font-family="Verdana,Tahoma,Arial,sans-serif">${esc(s)}</text>`

// ---------------------------------------------------------------- sprites

const HEAD: Record<Look['style'], string[]> = {
  short: ['..hhhh..', '.hhhhhh.', '.hssssh.', '.sesses.', '.ssssss.', '..ssss..', '...ss...'],
  grey: ['..hhhh..', '.hhhhhh.', '.hssssh.', '.sesses.', '.ssssss.', '..ssss..', '...ss...'],
  beard: ['..hhhh..', '.hhhhhh.', '.hssssh.', '.sesses.', '.bssssb.', '..bbbb..', '...ss...'],
  glasses: ['..hhhh..', '.hhhhhh.', '.hssssh.', '.geggeg.', '.ssssss.', '..ssss..', '...ss...'],
  curly: ['.hhhhhh.', 'hhhhhhhh', 'hhsssshh', '.sesses.', '.ssssss.', '..ssss..', '...ss...'],
  long: ['..hhhh..', '.hhhhhh.', 'hhsssshh', 'hsessesh', 'hssssssh', 'hhsssshh', 'hh.ss.hh'],
  hijab: ['..hhhh..', '.hhhhhh.', 'hhsssshh', 'hhessehh', 'hhsssshh', 'hhhsshhh', 'hhhhhhhh'],
}

function torso(look: Look): string[] {
  const top = look.tie ? ['.cwttwc.', 'cccttccc', 'cccttccc'] : ['.cccccc.', 'cccccccc', 'cccccccc']
  if (look.style === 'long') top[0] = 'hcccccch'
  return top
}

function palette(look: Look): Record<string, string> {
  return {
    h: look.hair, s: look.skin, e: C.eye, b: look.style === 'beard' ? shade(look.hair, 10) : look.hair,
    g: '#1b1b22', c: look.shirt, t: look.tie ?? look.shirt, w: '#f4f4f4', p: look.pants, f: C.shoe,
  }
}

function shade(hex: string, add: number): string {
  const n = parseInt(hex.slice(1), 16)
  const ch = (v: number) => Math.max(0, Math.min(255, v + add)).toString(16).padStart(2, '0')
  return `#${ch((n >> 16) & 255)}${ch((n >> 8) & 255)}${ch(n & 255)}`
}

// Rows of letters to rects, one rect per run of a colour.
function pixels(rows: string[], pal: Record<string, string>, x0: number, y0: number): string {
  let out = ''
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const ch = row[x]
      let n = 1
      while (x + n < row.length && row[x + n] === ch) n++
      if (ch !== '.' && pal[ch]) out += r(x0 + x, y0 + y, n, 1, pal[ch])
      x += n
    }
  })
  return out
}

// A person seated behind a desk or table: head and torso, hands on the top.
function seated(look: Look, x: number, top: number, isTyping: boolean): string {
  const pal = palette(look)
  const rows = [...HEAD[look.style], ...torso(look), '.cccccc.']
  let out = pixels(rows, pal, x, top)
  const hy = top + 11
  if (isTyping) {
    out += r(x + 1, hy, 1, 1, look.skin, '') .replace('/>', `><animate attributeName="y" values="${hy};${hy - 1};${hy}" dur="0.35s" repeatCount="indefinite"/></rect>`)
    out += r(x + 6, hy, 1, 1, look.skin, '').replace('/>', `><animate attributeName="y" values="${hy - 1};${hy};${hy - 1}" dur="0.35s" repeatCount="indefinite"/></rect>`)
  } else {
    out += r(x + 1, hy, 1, 1, look.skin) + r(x + 6, hy, 1, 1, look.skin)
  }
  return out
}

// A person standing, feet on the line `feet`.
function standing(look: Look, x: number, feet: number, hasCup: boolean): string {
  const pal = palette(look)
  const rows = [...HEAD[look.style], ...torso(look), 'sccccccs', '.pppppp.', '.pp..pp.', '.ff..ff.']
  const top = feet - rows.length + 1
  let out = pixels(rows, pal, x, top)
  if (hasCup) out += r(x + 8, top + 9, 2, 2, C.white) + r(x + 8, top + 8, 1, 1, '#d9d9d9')
  return out
}

// ---------------------------------------------------------------- objects

function monitor(x: number, y: number, isOn: boolean): string {
  let out = r(x, y, 9, 7, '#2a2a33')
  if (isOn) {
    out += r(x + 1, y + 1, 7, 5, '#5fd4a8').replace('/>', '><animate attributeName="fill" values="#5fd4a8;#4fb0e8;#9be15d;#5fd4a8" dur="1.6s" repeatCount="indefinite"/></rect>')
    out += r(x + 2, y + 2, 4, 1, '#1d3b2f').replace('/>', '><animate attributeName="width" values="1;5;3;5;1" dur="1.2s" repeatCount="indefinite"/></rect>')
    out += r(x + 2, y + 4, 3, 1, '#1d3b2f').replace('/>', '><animate attributeName="width" values="4;2;5;1;4" dur="1.4s" repeatCount="indefinite"/></rect>')
  } else {
    out += r(x + 1, y + 1, 7, 5, '#15171f')
  }
  return out + r(x + 4, y + 7, 1, 1, '#2a2a33')
}

function plant(x: number, y: number): string {
  return r(x + 1, y, 4, 3, C.leaf) + r(x, y + 2, 6, 3, C.leaf2) + r(x + 2, y + 4, 2, 2, C.leaf) + r(x + 1, y + 6, 4, 4, C.pot)
}

function windowPane(x: number, y: number, w: number, h: number): string {
  return r(x, y, w, h, '#6b5a86') + r(x + 1, y + 1, w - 2, h - 2, C.glass) + r(x + 2, y + 2, 2, 1, C.white) + r(x + Math.floor(w / 2), y + 1, 1, h - 2, '#6b5a86')
}

// ---------------------------------------------------------------- people

const SKIN = ['#f2cba8', '#e3b08a', '#c98d62', '#a8714c', '#7d5237']
const HAIR = ['#2b1d16', '#4a2f1f', '#6b4423', '#1c1c22', '#a5672f']
const SHIRT = ['#2a9d8f', '#e76f51', '#457b9d', '#8d5a97', '#6a994e', '#d1495b', '#edae49', '#3d5a80']
const STYLES: HeadStyle[] = ['short', 'long', 'glasses', 'beard', 'curly', 'hijab', 'short']

/** The same id always gets the same person. */
export function lookOf(id: string): Look {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0
  const pick = <T,>(list: T[], shift: number) => list[(h >>> shift) % list.length]
  const style = pick(STYLES, 3)
  return { skin: pick(SKIN, 7), hair: style === 'hijab' ? pick(SHIRT, 17) : pick(HAIR, 11), style, shirt: pick(SHIRT, 14), pants: '#2f3a56' }
}

const MAIN: Look = { skin: '#e3b08a', hair: '#2b1d16', style: 'glasses', shirt: '#1f2433', pants: '#2f3a56', tie: '#ffb703' }

// ---------------------------------------------------------------- rooms

function shell(w: number, wall: string): string {
  return r(0, 0, w, 29, wall) + r(0, 28, w, 1, shade(wall, -40)) + r(0, 29, w, 3, C.floor) + r(0, 29, w, 1, C.floorLine) + r(0, 0, 1, 32, C.partition)
}

const hover = (w: number, tip: string) =>
  `<title>${esc(tip)}</title><rect class="hl" x="1.5" y="0.5" width="${w - 2}" height="31" fill="none" stroke="${C.accent}" stroke-width="1"/>`

const light = (x: number, isOn: boolean) =>
  isOn
    ? r(x, 2, 3, 3, C.accent).replace('/>', '><animate attributeName="opacity" values="1;0.25;1" dur="1s" repeatCount="indefinite"/></rect>')
    : r(x, 2, 3, 3, '#7c879c')

const short = (s: string, n: number) => (Array.from(s).length > n ? `${Array.from(s).slice(0, n - 1).join('')}…` : s)

const WALLS = ['#f2d6b3', '#cfe3d4', '#d5def0', '#f0d0cb', '#e4dcef', '#f3e5a9', '#cbe5ea', '#dfe3c8']

function drawDesk(i: number, seat: Seat | undefined): string {
  const w = WIDTH / 4
  let out = shell(w, WALLS[i % WALLS.length])
  if (seat) out += text(w / 2 - 2, 6.5, short(seat.name, 16), 4.6, C.ink)
  out += light(w - 5, seat !== undefined) + windowPane(5, 10, 12, 9) + plant(w - 9, 18)
  out += r(33, 11, 8, 9, '#3b3b4f') + r(33, 11, 8, 1, '#5a5a74') + r(32, 18, 10, 2, '#2c2c3c')
  if (seat) out += seated(seat.look, 33, 9, true)
  out += monitor(23, 13, seat !== undefined)
  out += r(21, 21, 23, 2, C.wood) + r(22, 23, 21, 5, C.woodDark) + r(22, 28, 2, 1, C.woodDark) + r(41, 28, 2, 1, C.woodDark)
  return out + hover(w, seat ? seat.tip : 'Free desk')
}

function drawMain(scene: Scene): string {
  const w = 176
  let out = shell(w, '#e8d9c0')
  out += text(88, 6.5, 'Main session', 5, C.ink) + light(w - 5, scene.isMainBusy)
  out += r(6, 8, 22, 20, '#6e4a2e')
  const books = ['#c0392b', '#2e86de', '#ffb703', '#8e44ad', '#16a085', '#e67e22', '#34495e', '#d35400']
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 7; i++) out += r(7 + i * 3, 9 + row * 6, 2, 5, books[(i + row * 2) % books.length])
    out += r(6, 14 + row * 6, 22, 1, '#5a3a22')
  }
  out += windowPane(36, 9, 28, 10) + windowPane(118, 9, 28, 10)
  out += r(86, 9, 12, 12, '#3a2420') + r(86, 9, 12, 1, '#5a3a32') + seated(MAIN, 88, 9, scene.isMainBusy) + monitor(75, 13, scene.isMainBusy)
  out += r(68, 21, 46, 2, '#9c6239') + r(70, 23, 42, 5, '#7a4b2a') + r(103, 19, 4, 2, C.white)
  out += r(152, 17, 18, 6, C.frame) + r(150, 20, 3, 9, C.frame) + r(169, 20, 3, 9, C.frame) + r(152, 23, 18, 4, C.wall)
  return out + hover(w, scene.mainTip)
}

function drawServers(isOn: boolean): string {
  const w = WIDTH - 176
  let out = r(0, 0, w, 29, '#29303f') + r(0, 29, w, 3, '#3a3f4f') + r(0, 0, 1, 32, C.partition)
  const leds = ['#5fd4a8', C.accent, '#4fb0e8', '#f2a93b']
  for (let k = 0; k < 4; k++) {
    const x = 12 + k * 25
    out += r(x, 6, 17, 23, '#3c4252') + r(x + 1, 7, 15, 21, '#11141c')
    for (let row = 0; row < 7; row++) {
      out += r(x + 2, 8 + row * 3, 11, 2, '#1c2130')
      const led = r(x + 13, 8 + row * 3, 2, 2, isOn ? leds[(k + row) % leds.length] : '#39424f')
      const dur = (0.6 + ((k * 7 + row * 3) % 10) / 10).toFixed(1)
      out += isOn ? led.replace('/>', `><animate attributeName="opacity" values="1;0.15;1" dur="${dur}s" repeatCount="indefinite"/></rect>`) : led
    }
  }
  return out + hover(w, isOn ? 'Servers: busy' : 'Servers: quiet')
}

function drawLobby(scene: Scene): string {
  const w = 112
  let out = r(0, 0, w, 29, '#efe7da') + r(0, 0, 1, 32, C.partition)
  for (let x = 0; x < w; x += 4) out += r(x, 29, 4, 3, (x / 4) % 2 ? '#d8d2c6' : '#cbc3b4')
  out += r(6, 4, 16, 25, C.wall) + r(7, 5, 6, 24, C.glass) + r(15, 5, 6, 24, C.glass) + r(8, 7, 1, 5, C.white) + r(16, 7, 1, 5, C.white)
  out += r(60, 18, 38, 2, '#f8f8f8') + r(61, 20, 36, 9, C.accent) + r(61, 24, 36, 1, C.frame) + plant(101, 18)
  for (let i = 0; i < Math.min(3, scene.waiting); i++) out += standing(lookOf(`waiting-${i}`), 26 + i * 10, 30, false)
  if (scene.waiting > 0) out += text(79, 13, `+${scene.waiting}`, 7, C.ink)
  return out + hover(w, scene.waiting ? `Lobby: ${scene.waiting} more at work, all desks are taken` : 'Lobby')
}

const SPOTS = [16, 27, 38, 66, 78, 90, 101, 141]
export const REST_SPOTS = SPOTS.length

function drawBreak(resting: Seat[]): string {
  const w = WIDTH - 112
  let out = shell(w, '#d9e6dc') + windowPane(12, 5, 28, 9)
  out += r(66, 5, 28, 11, '#1b1b22') + r(67, 6, 26, 9, '#3b82c4').replace('/>', '><animate attributeName="fill" values="#3b82c4;#8e6cc9;#5fd4a8;#3b82c4" dur="4s" repeatCount="indefinite"/></rect>')
  out += r(114, 20, 26, 2, '#e9dcc2') + r(115, 22, 24, 7, '#c9b28f') + r(120, 11, 10, 9, '#555b6e') + r(122, 13, 6, 3, '#2a2a33') + r(124, 18, 2, 2, C.white)
  out += r(124, 9, 1, 1, '#ffffff').replace('/>', '><animate attributeName="y" values="10;6;10" dur="1.8s" repeatCount="indefinite"/></rect>')
  out += r(154, 12, 6, 6, '#9fd3f0') + r(153, 18, 8, 11, '#e8e8ee') + r(165, 7, 13, 22, '#e9edf2') + r(165, 16, 13, 1, '#c9ced6') + r(175, 10, 1, 4, '#9aa0b0') + r(175, 18, 1, 5, '#9aa0b0')
  out += r(11, 17, 40, 7, C.wall)
  resting.slice(0, 3).forEach((p, i) => (out += seated(p.look, SPOTS[i], 13, false)))
  out += r(13, 23, 36, 3, '#6f86b3') + r(9, 20, 4, 9, C.frame) + r(49, 20, 4, 9, C.frame) + r(11, 26, 40, 3, C.frame)
  resting.slice(3, SPOTS.length).forEach((p, i) => (out += standing(p.look, SPOTS[i + 3], 30, i % 2 === 0)))
  return out + hover(w, resting.length ? `Break room: ${resting.map(p => p.name).join(', ')}` : 'Break room')
}

// ---------------------------------------------------------------- building

function outside(): string {
  let out = r(0, 0, VW, VH, C.sky) + r(286, 6, 10, 10, '#ffd75e') + r(284, 8, 14, 6, '#ffd75e') + r(288, 4, 6, 14, '#ffd75e')
  const cloud = (x: number, y: number, dur: number) =>
    `<g>${r(x, y + 2, 18, 4, C.white)}${r(x + 4, y, 9, 3, C.white)}${r(x + 12, y + 1, 4, 2, C.white)}<animateTransform attributeName="transform" type="translate" from="0 0" to="400 0" dur="${dur}s" repeatCount="indefinite"/></g>`
  out += cloud(-30, 8, 80) + cloud(40, 16, 120)
  out += r(4, 32, 308, 6, C.frame) + r(4, 32, 308, 1, shade(C.frame, 30))
  out += r(40, 18, 1, 14, '#6a6a78') + r(39, 16, 3, 2, '#e74c3c').replace('/>', '><animate attributeName="opacity" values="1;0.2;1" dur="1.5s" repeatCount="indefinite"/></rect>')
  out += r(230, 26, 16, 6, '#8d93a3') + r(232, 27, 12, 4, '#6f7585') + r(256, 27, 10, 5, '#8d93a3')
  out += r(6, 38, 4, 144, C.wall) + r(306, 38, 4, 144, C.wall)
  for (const y of FLOOR_Y) out += r(6, y + 32, 304, 4, C.frame)
  out += r(0, 182, VW, 6, '#cfc9bd') + r(0, 188, VW, 8, '#4a4652')
  for (let x = 4; x < VW; x += 20) out += r(x, 191, 10, 1, '#e6e0c8')
  return out
}

export function buildSvg(scene: Scene): string {
  const at = (x: number, floor: number, body: string) => `<g class="r" transform="translate(${LEFT + x},${FLOOR_Y[floor]})">${body}</g>`
  const isBusy = scene.isMainBusy || scene.waiting > 0 || scene.desks.some(Boolean)
  let rooms = at(0, 0, drawMain(scene)) + at(176, 0, drawServers(isBusy))
  for (let i = 0; i < DESKS; i++) rooms += at((i % 4) * (WIDTH / 4), 1 + Math.floor(i / 4), drawDesk(i, scene.desks[i]))
  rooms += at(0, 3, drawLobby(scene)) + at(112, 3, drawBreak(scene.resting))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VW} ${VH}" width="${VW * 2}" height="${VH * 2}" shape-rendering="crispEdges"><style>.r .hl{opacity:0}.r:hover .hl{opacity:1}</style>${outside()}${rooms}</svg>`
}
