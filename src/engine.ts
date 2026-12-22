/* Stockfish 10 (WebAssembly, GPL-3.0, public/stockfish) running in the visitor's own browser. Loaded at the first move. */
export type Level = 'easy' | 'medium' | 'hard'
const LEVELS: Record<Level, { skill: number; go: string }> = {
  easy: { skill: 0, go: 'depth 1' },
  medium: { skill: 6, go: 'depth 6' },
  hard: { skill: 20, go: 'movetime 900' },
}
export class Engine {
  private w: Worker | null = null
  private done: ((m: string) => void) | null = null
  private fail: ((e: Error) => void) | null = null
  private start() {
    const w = new Worker(`${import.meta.env.BASE_URL}stockfish/stockfish.js`)
    w.onmessage = (e) => { const m = /^bestmove (\S+)/.exec(String(e.data)); if (m) { const d = this.done; this.done = null; d?.(m[1]) } }
    w.onerror = () => { this.stop(); this.fail?.(new Error('engine did not load')) }
    w.postMessage('uci')
    return w
  }
  /** Best move for this position, like "e7e5". */
  move(fen: string, level: Level) {
    this.w ??= this.start()
    const l = LEVELS[level]
    return new Promise<string>((res, rej) => {
      this.done = res; this.fail = rej
      this.w!.postMessage(`setoption name Skill Level value ${l.skill}`)
      this.w!.postMessage(`position fen ${fen}`)
      this.w!.postMessage(`go ${l.go}`)
    })
  }
  /** Drop whatever it is thinking about. */
  stop() { this.w?.terminate(); this.w = null; this.done = null }
}
