import Phaser from 'phaser'

/**
 * Macaco Pulador — Desafio de Matemática
 * 8 plataformas em alturas diferentes, uma continha por rodada
 * (ex.: 7 + ? = 11), 10 segundos por resposta, barra de tempo no
 * rodapé (sem tapar o HUD), números nas plataformas, bônus de
 * +tempo e de 50/50 (apaga metade das erradas).
 * Arte 16-bit gerada por código (pixel art, sem SVG), parallax,
 * teclado (setas/WASD + Espaço) e toque no celular.
 */

type PlatformDef = { x: number; y: number; w: number }

const PLATFORMS: PlatformDef[] = [
  { x: 400, y: 565, w: 800 }, // chão — plataforma 1
  { x: 150, y: 475, w: 170 }, // 2
  { x: 380, y: 415, w: 170 }, // 3
  { x: 630, y: 470, w: 170 }, // 4
  { x: 150, y: 325, w: 170 }, // 5
  { x: 400, y: 265, w: 170 }, // 6
  { x: 650, y: 320, w: 170 }, // 7
  { x: 400, y: 175, w: 180 }, // 8 — topo
]

const TIME_LIMIT = 10

// Macaco 16x16 em pixel art: b=marrom, t=bege (rosto/barriga), k=preto
const MONKEY_MAP = [
  '......bbbb......',
  '....bbbbbbbb....',
  '...bbbbbbbbbb...',
  '...bbttttttbb...',
  '...bttkttkttb...',
  '...bttttttttb...',
  '....tttttttt....',
  '....ttkttktt....',
  '.....tttttt.....',
  '...bbbbbbbbbb...',
  '..bbbbbbbbbbbb..',
  '..bb.bbbbb.bb..',
  '..bb.bbbbb.bb..',
  '...b.bbbbb.b....',
  '...bb.....bb....',
  '..bbb.....bbb...',
]

export class MainScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys
  private wasd!: Record<string, Phaser.Input.Keyboard.Key>
  private jumpKey!: Phaser.Input.Keyboard.Key
  private platforms!: Phaser.Physics.Arcade.StaticGroup
  private tokens!: Phaser.Physics.Arcade.Group
  private bonuses!: Phaser.Physics.Arcade.Group

  private state: 'menu' | 'playing' | 'transition' | 'over' = 'menu'
  private score = 0
  private lives = 3
  private round = 1
  private correctCount = 0
  private wrongCount = 0
  private answer = 0
  private timeLeft = TIME_LIMIT
  private canDoubleJump = false
  private leftHeld = false
  private rightHeld = false
  private jumpQueued = false

  private tokenLabels = new Map<Phaser.Physics.Arcade.Sprite, Phaser.GameObjects.Text>()
  private bonusLabels = new Map<Phaser.Physics.Arcade.Sprite, Phaser.GameObjects.Text>()
  private clouds: Phaser.GameObjects.Container[] = []
  private leaves: Phaser.GameObjects.Image[] = []
  private audioCtx: AudioContext | null = null

  private scoreText!: Phaser.GameObjects.Text
  private livesText!: Phaser.GameObjects.Text
  private roundText!: Phaser.GameObjects.Text
  private questionText!: Phaser.GameObjects.Text
  private timerText!: Phaser.GameObjects.Text
  private feedbackText!: Phaser.GameObjects.Text
  private timeBar!: Phaser.GameObjects.Rectangle
  private menuOverlay!: Phaser.GameObjects.Container
  private overOverlay!: Phaser.GameObjects.Container
  private overScoreText!: Phaser.GameObjects.Text

  constructor() {
    super('MainScene')
  }

  preload(): void {
    // --- macaco pixel art 16x16 -> 48x48 ---
    const px = 3
    const g = this.add.graphics()
    const colors: Record<string, number> = { b: 0x8b5a2b, t: 0xe8c39a, k: 0x222222 }
    MONKEY_MAP.forEach((row, y) => {
      row.split('').forEach((ch, x) => {
        if (colors[ch] !== undefined) {
          g.fillStyle(colors[ch], 1).fillRect(x * px, y * px, px, px)
        }
      })
    })
    g.generateTexture('monkey', 48, 48)
    g.clear()

    // --- plataforma 160x24: topo verde, corpo marrom ---
    g.fillStyle(0x8a5a2b, 1).fillRect(0, 0, 160, 24)
    g.fillStyle(0x3fae4a, 1).fillRect(0, 0, 160, 8)
    g.fillStyle(0x2e8b3a, 1).fillRect(0, 6, 160, 2)
    g.fillStyle(0x6b4423, 1).fillRect(12, 12, 8, 6).fillRect(70, 14, 8, 6).fillRect(130, 12, 8, 6)
    g.generateTexture('platform', 160, 24)
    g.clear()

    // --- ficha de número: círculo amarelo ---
    g.fillStyle(0xffd93d, 1).fillCircle(24, 24, 22)
    g.lineStyle(4, 0x8a5a2b, 1).strokeCircle(24, 24, 20)
    g.generateTexture('numToken', 48, 48)
    g.clear()

    // --- bônus +tempo: círculo azul com relógio ---
    g.fillStyle(0x3aa7ff, 1).fillCircle(20, 20, 18)
    g.lineStyle(3, 0xffffff, 1).strokeCircle(20, 20, 13)
    g.lineStyle(3, 0xffffff, 1).lineBetween(20, 20, 20, 11).lineBetween(20, 20, 26, 20)
    g.generateTexture('bonusTime', 40, 40)
    g.clear()

    // --- bônus 50/50: círculo roxo ---
    g.fillStyle(0xb366ff, 1).fillCircle(20, 20, 18)
    g.lineStyle(3, 0xffffff, 1).strokeCircle(20, 20, 16)
    g.generateTexture('bonusFifty', 40, 40)
    g.clear()

    // --- folha caindo ---
    g.fillStyle(0x4caf50, 1).fillRect(0, 0, 8, 8)
    g.generateTexture('leaf', 8, 8)
    g.destroy()
  }

  create(): void {
    // ---------- fundo: céu, sol, morros, nuvens (parallax) ----------
    this.add.rectangle(400, 300, 800, 600, 0x7ec8e3).setOrigin(0.5)
    this.add.circle(680, 80, 34, 0xffe66d)
    this.add.circle(680, 80, 44, 0xffe66d, 0.25)
    // morros ao fundo (2 camadas)
    this.add.ellipse(180, 590, 520, 150, 0x5aa469)
    this.add.ellipse(640, 600, 560, 170, 0x478a56)
    this.add.ellipse(400, 610, 700, 120, 0x2f6b3a)
    for (let i = 0; i < 3; i++) {
      const c = this.add.container(Phaser.Math.Between(0, 800), 60 + i * 45, [])
      const puff = this.add.graphics()
      puff.fillStyle(0xffffff, 0.9)
      puff.fillEllipse(0, 0, 70, 26).fillEllipse(22, -8, 44, 22).fillEllipse(-24, -6, 40, 20)
      c.add(puff)
      c.setData('speed', 6 + i * 4)
      this.clouds.push(c)
    }
    // folhas caindo na frente
    for (let i = 0; i < 10; i++) {
      const leaf = this.add.image(Phaser.Math.Between(0, 800), Phaser.Math.Between(0, 600), 'leaf')
        .setAlpha(0.7).setScale(Phaser.Math.FloatBetween(0.7, 1.4))
      leaf.setData('fall', Phaser.Math.FloatBetween(12, 30))
      this.leaves.push(leaf)
    }

    // ---------- plataformas (8, alturas diferentes) ----------
    this.platforms = this.physics.add.staticGroup()
    for (const p of PLATFORMS) {
      const plat = this.platforms.create(p.x, p.y, 'platform') as Phaser.Physics.Arcade.Image
      plat.setDisplaySize(p.w, 24).refreshBody()
    }

    // ---------- jogador ----------
    this.player = this.physics.add.sprite(400, 500, 'monkey')
    this.player.setCollideWorldBounds(true)
    this.player.setBodySize(34, 44)
    this.player.setOffset(7, 4)
    this.physics.add.collider(this.player, this.platforms)

    this.tokens = this.physics.add.group()
    this.bonuses = this.physics.add.group()
    this.physics.add.overlap(this.player, this.tokens, (_p, t) => this.onToken(t as Phaser.Physics.Arcade.Sprite))
    this.physics.add.overlap(this.player, this.bonuses, (_p, b) => this.onBonus(b as Phaser.Physics.Arcade.Sprite))

    // ---------- HUD (topo) ----------
    this.scoreText = this.add.text(16, 10, '🍌 Pontos: 0', { fontSize: '20px', color: '#ffffff', fontStyle: 'bold' })
      .setShadow(2, 2, '#000000', 2)
    this.livesText = this.add.text(784, 10, '❤️❤️❤️', { fontSize: '20px' }).setOrigin(1, 0)
    this.roundText = this.add.text(16, 38, 'Rodada 1', { fontSize: '15px', color: '#e8f5ff' })
    this.timerText = this.add.text(784, 38, '⏱ 10.0s', { fontSize: '16px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(1, 0)
    this.questionText = this.add.text(400, 38, '7 + ? = 11', {
      fontSize: '30px', color: '#ffe66d', fontStyle: 'bold',
      backgroundColor: '#16281f', padding: { x: 16, y: 6 },
    }).setOrigin(0.5, 0)
    this.feedbackText = this.add.text(400, 118, '', { fontSize: '22px', color: '#ffffff', fontStyle: 'bold' })
      .setOrigin(0.5).setShadow(2, 2, '#000000', 3)

    // ---------- barra de tempo: rodapé, não tapa o HUD ----------
    this.add.text(16, 572, 'TEMPO', { fontSize: '11px', color: '#ffffff' }).setAlpha(0.8)
    this.add.rectangle(10, 592, 780, 10, 0x16281f, 0.85).setOrigin(0, 0.5)
    this.timeBar = this.add.rectangle(10, 592, 780, 10, 0x3fae4a).setOrigin(0, 0.5)

    // ---------- controles de toque ----------
    this.makeTouchButton(70, 530, '◀', () => { this.leftHeld = true }, () => { this.leftHeld = false })
    this.makeTouchButton(150, 530, '▶', () => { this.rightHeld = true }, () => { this.rightHeld = false })
    this.makeTouchButton(730, 530, '⤒', () => { this.jumpQueued = true }, () => { /* soltar não importa */ }, 'PULAR')

    // ---------- teclado ----------
    this.cursors = this.input.keyboard!.createCursorKeys()
    this.wasd = this.input.keyboard!.addKeys('W,A,S,D') as Record<string, Phaser.Input.Keyboard.Key>
    this.jumpKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE)
    this.input.keyboard!.on('keydown-SPACE', () => { if (this.state === 'menu') this.startGame(); else if (this.state === 'over') this.startGame() })
    this.input.keyboard!.on('keydown-ENTER', () => { if (this.state === 'menu' || this.state === 'over') this.startGame() })
    this.input.keyboard!.on('keydown-R', () => { if (this.state === 'over') this.startGame() })

    // ---------- telas de menu / fim ----------
    this.menuOverlay = this.makeOverlay(
      '🐒 MACACO PULADOR', 'Desafio de Matemática',
      ['Pule nas plataformas e pegue o número certo.', 'Ex.: 7 + ? = 11  →  pegue o 4', 'Você tem 10 segundos por conta.', '🍌 +4s dá mais tempo  •  ⭐ 50/50 apaga metade', 'das respostas erradas. Errar tira 2s. 3 vidas.', 'Setas / WASD + Espaço — ou toque na tela.'],
      'Toque ou aperte ESPAÇO para começar',
    )
    this.overOverlay = this.makeOverlay('FIM DE JOGO 🐒', '', [''], 'Toque ou aperte R para jogar de novo')
    this.overScoreText = this.add.text(400, 268, '', { fontSize: '22px', color: '#ffe66d', fontStyle: 'bold' }).setOrigin(0.5)
    this.overOverlay.add(this.overScoreText)
    this.overOverlay.setVisible(false)

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.state === 'menu' && pointer.y < 480) this.startGame()
      else if (this.state === 'over' && pointer.y < 480) this.startGame()
    })

    this.showMenuRound()
  }

  // ---------- telas ----------
  private makeOverlay(title: string, sub: string, lines: string[], cta: string): Phaser.GameObjects.Container {
    const c = this.add.container(0, 0)
    c.add(this.add.rectangle(400, 300, 800, 600, 0x10231a, 0.78))
    c.add(this.add.text(400, 150, title, { fontSize: '36px', color: '#ffe66d', fontStyle: 'bold' }).setOrigin(0.5))
    if (sub) c.add(this.add.text(400, 195, sub, { fontSize: '22px', color: '#ffffff' }).setOrigin(0.5))
    lines.forEach((line, i) => {
      c.add(this.add.text(400, 250 + i * 26, line, { fontSize: '17px', color: '#e8f5ff' }).setOrigin(0.5))
    })
    c.add(this.add.text(400, 250 + lines.length * 26 + 30, cta, { fontSize: '18px', color: '#3fae4a', fontStyle: 'bold' }).setOrigin(0.5))
    return c
  }

  private makeTouchButton(x: number, y: number, label: string, down: () => void, up: () => void, sub?: string): void {
    const circle = this.add.circle(x, y, 30, 0xffffff, 0.22).setStrokeStyle(2, 0xffffff, 0.5).setInteractive()
    this.add.text(x, y - (sub ? 6 : 0), label, { fontSize: '26px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5)
    if (sub) this.add.text(x, y + 14, sub, { fontSize: '9px', color: '#ffffff' }).setOrigin(0.5)
    circle.on('pointerdown', down)
    circle.on('pointerup', up)
    circle.on('pointerout', up)
  }

  private showMenuRound(): void {
    this.state = 'menu'
    this.questionText.setText('7 + ? = 11')
    // mostra uma rodada de exemplo atrás do menu
    this.clearRoundObjects()
    this.spawnTokensForAnswer(4, [2, 3, 5, 6, 7, 8, 9])
  }

  private startGame(): void {
    this.score = 0
    this.lives = 3
    this.round = 1
    this.correctCount = 0
    this.wrongCount = 0
    this.menuOverlay.setVisible(false)
    this.overOverlay.setVisible(false)
    this.scoreText.setText('🍌 Pontos: 0')
    this.livesText.setText('❤️❤️❤️')
    this.state = 'playing'
    this.newRound()
  }

  // ---------- rodada ----------
  private newRound(): void {
    this.clearRoundObjects()
    this.roundText.setText(`Rodada ${this.round}  •  Acertos: ${this.correctCount}`)
    this.timeLeft = TIME_LIMIT
    this.feedbackText.setText('')
    this.player.setPosition(400, 500).setVelocity(0, 0)
    this.canDoubleJump = false
    this.state = 'playing'

    const { text, answer } = this.generateQuestion()
    this.answer = answer
    this.questionText.setText(text)

    // 1 certa + 7 erradas, embaralhadas nas 8 plataformas
    const wrongs = new Set<number>()
    while (wrongs.size < 7) {
      const d = Phaser.Math.Between(-3, 4)
      if (d === 0) continue
      const v = answer + d
      if (v >= 1 && v <= 15) wrongs.add(v)
    }
    const values = Phaser.Utils.Array.Shuffle([...wrongs, answer])
    this.spawnTokensForAnswer(answer, values.filter((v) => v !== answer), values)
    this.spawnBonuses()
  }

  private generateQuestion(): { text: string; answer: number } {
    const kind = Phaser.Math.Between(0, 3)
    if (kind === 0) {
      const a = Phaser.Math.Between(2, 9)
      const b = Phaser.Math.Between(2, 9)
      return { text: `${a} + ? = ${a + b}`, answer: b }
    }
    if (kind === 1) {
      const a = Phaser.Math.Between(2, 9)
      const b = Phaser.Math.Between(2, 9)
      return { text: `? + ${a} = ${a + b}`, answer: b }
    }
    if (kind === 2) {
      const a = Phaser.Math.Between(3, 12)
      const b = Phaser.Math.Between(2, a - 1)
      return { text: `${a} - ? = ${a - b}`, answer: b }
    }
    const a = Phaser.Math.Between(2, 9)
    const b = Phaser.Math.Between(2, 9)
    return { text: `${a} + ${b} = ?`, answer: a + b }
  }

  private spawnTokensForAnswer(answer: number, _wrongs: number[], allValues?: number[]): void {
    const values = allValues ?? Phaser.Utils.Array.Shuffle([answer, ..._wrongs])
    values.forEach((value, i) => {
      const p = PLATFORMS[i]
      const sprite = this.tokens.create(p.x, p.y - 38, 'numToken') as Phaser.Physics.Arcade.Sprite
      sprite.setData('value', value)
      sprite.setData('isCorrect', value === answer)
      const body = sprite.body as Phaser.Physics.Arcade.Body
      body.setAllowGravity(false)
      body.setCircle(20)
      sprite.setImmovable(true)
      const label = this.add.text(p.x, p.y - 38, String(value), { fontSize: '20px', color: '#5a3a00', fontStyle: 'bold' }).setOrigin(0.5)
      this.tokenLabels.set(sprite, label)
      this.tweens.add({ targets: sprite, y: p.y - 44, duration: 900 + i * 90, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
    })
  }

  private spawnBonuses(): void {
    const kinds: Array<{ key: string; kind: string; label: string }> = [
      { key: 'bonusTime', kind: 'time', label: '+4s' },
      { key: 'bonusFifty', kind: 'fifty', label: '50/50' },
    ]
    for (const b of kinds) {
      const x = Phaser.Math.Between(90, 710)
      const y = Phaser.Math.Between(200, 420)
      const sprite = this.bonuses.create(x, y, b.key) as Phaser.Physics.Arcade.Sprite
      sprite.setData('kind', b.kind)
      const body = sprite.body as Phaser.Physics.Arcade.Body
      body.setAllowGravity(false)
      body.setCircle(18)
      sprite.setImmovable(true)
      const label = this.add.text(x, y + 28, b.label, { fontSize: '13px', color: '#ffffff', fontStyle: 'bold' })
        .setOrigin(0.5).setShadow(1, 1, '#000000', 2)
      this.bonusLabels.set(sprite, label)
      this.tweens.add({ targets: sprite, y: y - 10, duration: 1000, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
    }
  }

  private clearRoundObjects(): void {
    this.tokens.getChildren().forEach((c) => {
      const s = c as Phaser.Physics.Arcade.Sprite
      this.tokenLabels.get(s)?.destroy()
      this.tokenLabels.delete(s)
      s.destroy()
    })
    this.bonuses.getChildren().forEach((c) => {
      const s = c as Phaser.Physics.Arcade.Sprite
      this.bonusLabels.get(s)?.destroy()
      this.bonusLabels.delete(s)
      s.destroy()
    })
    this.tokens.clear(false, true)
    this.bonuses.clear(false, true)
  }

  // ---------- colisões ----------
  private onToken(sprite: Phaser.Physics.Arcade.Sprite): void {
    if (this.state !== 'playing') return
    const value = sprite.getData('value') as number
    const isCorrect = sprite.getData('isCorrect') as boolean
    this.tokenLabels.get(sprite)?.destroy()
    this.tokenLabels.delete(sprite)
    sprite.destroy()

    if (isCorrect) {
      const gained = 100 + Math.ceil(this.timeLeft) * 10
      this.score += gained
      this.correctCount++
      this.scoreText.setText(`🍌 Pontos: ${this.score}`)
      this.feedbackText.setColor('#7CFC9A').setText(`Correto! +${gained} 🍌`)
      this.beep(880, 0.12)
      this.time.delayedCall(120, () => this.beep(1174, 0.15))
      this.state = 'transition'
      this.time.delayedCall(750, () => {
        this.round++
        this.newRound()
      })
    } else {
      this.wrongCount++
      this.timeLeft = Math.max(0, this.timeLeft - 2)
      this.feedbackText.setColor('#ff8a8a').setText(`Errado! O ${value} não é — −2s`)
      this.beep(180, 0.2, 'sawtooth')
      this.cameras.main.shake(120, 0.006)
    }
  }

  private onBonus(sprite: Phaser.Physics.Arcade.Sprite): void {
    if (this.state !== 'playing') return
    const kind = sprite.getData('kind') as string
    this.bonusLabels.get(sprite)?.destroy()
    this.bonusLabels.delete(sprite)
    sprite.destroy()
    this.beep(660, 0.1)
    this.time.delayedCall(100, () => this.beep(990, 0.12))

    if (kind === 'time') {
      this.timeLeft = Math.min(15, this.timeLeft + 4)
      this.feedbackText.setColor('#8ac8ff').setText('Bônus! +4 segundos ⏰')
    } else {
      const wrongSprites = this.tokens.getChildren()
        .map((c) => c as Phaser.Physics.Arcade.Sprite)
        .filter((s) => !(s.getData('isCorrect') as boolean))
      const shuffled = Phaser.Utils.Array.Shuffle([...wrongSprites])
      const toRemove = shuffled.slice(0, Math.ceil(wrongSprites.length / 2))
      toRemove.forEach((s) => {
        this.tokenLabels.get(s)?.destroy()
        this.tokenLabels.delete(s)
        s.destroy()
      })
      this.feedbackText.setColor('#d9a7ff').setText(`Bônus 50/50! ${toRemove.length} erradas apagadas ⭐`)
    }
  }

  private timeout(): void {
    this.lives--
    this.livesText.setText('❤️'.repeat(Math.max(0, this.lives)))
    this.feedbackText.setColor('#ff8a8a').setText(`Tempo esgotado! Era ${this.answer}`)
    this.beep(220, 0.3, 'sawtooth')
    if (this.lives <= 0) {
      this.state = 'transition'
      this.time.delayedCall(1000, () => this.gameOver())
    } else {
      this.state = 'transition'
      this.time.delayedCall(1100, () => {
        this.round++
        this.newRound()
      })
    }
  }

  private gameOver(): void {
    this.state = 'over'
    this.overScoreText.setText(`Pontos: ${this.score}  •  Acertos: ${this.correctCount}  •  Rodada ${this.round}`)
    this.overOverlay.setVisible(true)
  }

  private beep(freq: number, duration = 0.12, type: OscillatorType = 'square'): void {
    try {
      if (!this.audioCtx) this.audioCtx = new AudioContext()
      const ctx = this.audioCtx
      if (ctx.state === 'suspended') void ctx.resume()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = type
      osc.frequency.value = freq
      gain.gain.value = 0.04
      osc.connect(gain).connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + duration)
    } catch {
      // sem áudio disponível — o jogo segue sem som
    }
  }

  // ---------- loop ----------
  update(_time: number, delta: number): void {
    // nuvens e folhas sempre se movem
    for (const c of this.clouds) {
      c.x += (c.getData('speed') as number) * (delta / 1000)
      if (c.x > 860) c.x = -60
    }
    for (const leaf of this.leaves) {
      leaf.y += (leaf.getData('fall') as number) * (delta / 1000)
      leaf.x += Math.sin(leaf.y / 40) * 0.4
      if (leaf.y > 610) { leaf.y = -10; leaf.x = Phaser.Math.Between(0, 800) }
    }
    // rótulos acompanham as fichas e os bônus
    this.tokenLabels.forEach((label, sprite) => { if (sprite.active) label.setPosition(sprite.x, sprite.y) })
    this.bonusLabels.forEach((label, sprite) => { if (sprite.active) label.setPosition(sprite.x, sprite.y + 28) })

    if (this.state !== 'playing') {
      if (this.state === 'transition') this.player.setVelocityX(0)
      return
    }

    // --- tempo ---
    this.timeLeft -= delta / 1000
    if (this.timeLeft <= 0) {
      this.timeLeft = 0
      this.updateTimerUI()
      this.timeout()
      return
    }
    this.updateTimerUI()

    // --- movimento ---
    const speed = 280
    const left = this.cursors.left.isDown || this.wasd.A.isDown || this.leftHeld
    const right = this.cursors.right.isDown || this.wasd.D.isDown || this.rightHeld
    this.player.setVelocityX((right ? speed : 0) - (left ? speed : 0))
    if (left) this.player.setFlipX(true)
    if (right) this.player.setFlipX(false)

    const onGround = (this.player.body as Phaser.Physics.Arcade.Body).touching.down
    if (onGround) this.canDoubleJump = true

    const jumpPressed =
      Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
      Phaser.Input.Keyboard.JustDown(this.wasd.W) ||
      Phaser.Input.Keyboard.JustDown(this.jumpKey) ||
      this.jumpQueued
    this.jumpQueued = false

    if (jumpPressed) {
      if (onGround) {
        this.player.setVelocityY(-540)
        this.beep(320, 0.08)
      } else if (this.canDoubleJump) {
        this.player.setVelocityY(-470)
        this.canDoubleJump = false
        this.beep(480, 0.08)
      }
    }
  }

  private updateTimerUI(): void {
    const frac = Phaser.Math.Clamp(this.timeLeft / TIME_LIMIT, 0, 1)
    this.timeBar.displayWidth = 780 * frac
    this.timeBar.setFillStyle(frac > 0.5 ? 0x3fae4a : frac > 0.25 ? 0xffc93d : 0xff5a5a, 1)
    this.timerText.setText(`⏱ ${this.timeLeft.toFixed(1)}s`)
    this.timerText.setColor(frac > 0.25 ? '#ffffff' : '#ff8a8a')
  }
}
