import Phaser from 'phaser'
import { MainScene } from './scenes/MainScene'

// Tudo aqui é texto: a IA edita estes arquivos, roda `npm run build`
// e vê o erro no terminal — sem .tscn, sem UID de recurso, sem editor.
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: 800,
  height: 600,
  backgroundColor: '#7ec8e3',
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 900 }, debug: false },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [MainScene],
}

new Phaser.Game(config)
