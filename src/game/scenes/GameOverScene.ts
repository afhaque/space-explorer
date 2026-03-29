import * as Phaser from 'phaser';

export class GameOverScene extends Phaser.Scene {
  private stars: { x: number; y: number; speed: number; size: number; alpha: number }[] = [];
  private starGraphics: Phaser.GameObjects.Graphics | null = null;

  constructor() {
    super({ key: 'GameOverScene' });
  }

  create(data?: { score: number }) {
    const { width, height } = this.scale;
    const score = data?.score || 0;

    // Background stars
    this.starGraphics = this.add.graphics();
    this.stars = [];
    for (let i = 0; i < 150; i++) {
      this.stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        speed: 0.1 + Math.random() * 0.4,
        size: 0.5 + Math.random() * 2,
        alpha: 0.2 + Math.random() * 0.5,
      });
    }

    // Game Over title
    const gameOverText = this.add.text(width / 2, height * 0.3, 'GAME OVER', {
      fontSize: Math.max(56, Math.floor(width / 14)) + 'px',
      fontFamily: 'monospace',
      color: '#ff4444',
      fontStyle: 'bold',
    });
    gameOverText.setOrigin(0.5);

    // Score
    const scoreText = this.add.text(width / 2, height * 0.45, `DISTANCE: ${score.toLocaleString()}`, {
      fontSize: Math.max(28, Math.floor(width / 28)) + 'px',
      fontFamily: 'monospace',
      color: '#ffcc00',
      fontStyle: 'bold',
    });
    scoreText.setOrigin(0.5);

    // Rating text
    let rating = 'ROOKIE PILOT';
    if (score > 5000) rating = 'SPACE CADET';
    if (score > 15000) rating = 'STAR NAVIGATOR';
    if (score > 30000) rating = 'VOID RUNNER';
    if (score > 50000) rating = 'GALAXY LEGEND';

    const ratingText = this.add.text(width / 2, height * 0.55, rating, {
      fontSize: Math.max(20, Math.floor(width / 40)) + 'px',
      fontFamily: 'monospace',
      color: '#8888ff',
    });
    ratingText.setOrigin(0.5);

    // Restart prompt
    const promptText = this.add.text(width / 2, height * 0.75, 'PRESS SPACE TO RESTART', {
      fontSize: Math.max(20, Math.floor(width / 40)) + 'px',
      fontFamily: 'monospace',
      color: '#ffcc00',
      fontStyle: 'bold',
    });
    promptText.setOrigin(0.5);

    this.time.addEvent({
      delay: 500,
      callback: () => {
        promptText.setVisible(!promptText.visible);
      },
      loop: true,
    });

    // Delay input to prevent accidental restart
    this.time.delayedCall(500, () => {
      this.input.keyboard?.on('keydown-SPACE', () => {
        this.scene.start('MainScene');
      });
    });

    this.scale.on('resize', (gameSize: Phaser.Structs.Size) => {
      const w = gameSize.width;
      const h = gameSize.height;
      gameOverText.setPosition(w / 2, h * 0.3);
      scoreText.setPosition(w / 2, h * 0.45);
      ratingText.setPosition(w / 2, h * 0.55);
      promptText.setPosition(w / 2, h * 0.75);
    });
  }

  update() {
    if (!this.starGraphics) return;
    const { width, height } = this.scale;
    this.starGraphics.clear();
    for (const star of this.stars) {
      star.x -= star.speed;
      if (star.x < 0) {
        star.x = width;
        star.y = Math.random() * height;
      }
      this.starGraphics.fillStyle(0xffffff, star.alpha);
      this.starGraphics.fillCircle(star.x, star.y, star.size);
    }
  }
}
