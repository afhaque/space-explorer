import * as Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  private blinkTimer: Phaser.Time.TimerEvent | null = null;
  private promptText: Phaser.GameObjects.Text | null = null;
  private stars: { x: number; y: number; speed: number; size: number; alpha: number }[] = [];
  private starGraphics: Phaser.GameObjects.Graphics | null = null;

  constructor() {
    super({ key: 'BootScene' });
  }

  create() {
    const { width, height } = this.scale;

    // Create background stars
    this.starGraphics = this.add.graphics();
    this.stars = [];
    for (let i = 0; i < 200; i++) {
      this.stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        speed: 0.2 + Math.random() * 0.8,
        size: 0.5 + Math.random() * 2,
        alpha: 0.3 + Math.random() * 0.7,
      });
    }

    // Title text
    const title = this.add.text(width / 2, height * 0.3, 'SPACE EXPLORER', {
      fontSize: Math.max(48, Math.floor(width / 16)) + 'px',
      fontFamily: 'monospace',
      color: '#ffffff',
      fontStyle: 'bold',
    });
    title.setOrigin(0.5);

    // Subtitle
    const subtitle = this.add.text(width / 2, height * 0.3 + 60, 'Navigate the cosmos. Survive the void.', {
      fontSize: Math.max(16, Math.floor(width / 50)) + 'px',
      fontFamily: 'monospace',
      color: '#8888cc',
    });
    subtitle.setOrigin(0.5);

    // Controls info
    const controls = this.add.text(width / 2, height * 0.55, [
      'CONTROLS',
      '',
      'Arrow Keys / WASD - Move Up & Down',
      'Dodge asteroids and aliens',
      'Collect speed boosts',
      '',
      '3 lives - Collisions slow you down!',
    ], {
      fontSize: Math.max(14, Math.floor(width / 60)) + 'px',
      fontFamily: 'monospace',
      color: '#6666aa',
      align: 'center',
      lineSpacing: 6,
    });
    controls.setOrigin(0.5);

    // Blinking prompt
    this.promptText = this.add.text(width / 2, height * 0.8, 'PRESS SPACE TO START', {
      fontSize: Math.max(20, Math.floor(width / 40)) + 'px',
      fontFamily: 'monospace',
      color: '#ffcc00',
      fontStyle: 'bold',
    });
    this.promptText.setOrigin(0.5);

    this.blinkTimer = this.time.addEvent({
      delay: 500,
      callback: () => {
        if (this.promptText) {
          this.promptText.setVisible(!this.promptText.visible);
        }
      },
      loop: true,
    });

    // Listen for SPACE
    this.input.keyboard?.on('keydown-SPACE', () => {
      this.scene.start('MainScene');
    });

    // Handle resize
    this.scale.on('resize', (gameSize: Phaser.Structs.Size) => {
      const w = gameSize.width;
      const h = gameSize.height;
      title.setPosition(w / 2, h * 0.3);
      title.setFontSize(Math.max(48, Math.floor(w / 16)));
      subtitle.setPosition(w / 2, h * 0.3 + 60);
      controls.setPosition(w / 2, h * 0.55);
      if (this.promptText) {
        this.promptText.setPosition(w / 2, h * 0.8);
      }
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
