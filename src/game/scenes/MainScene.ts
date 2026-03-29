import * as Phaser from 'phaser';

// ── Types ──────────────────────────────────────────────────

interface StarLayer {
  stars: { x: number; y: number; size: number; alpha: number }[];
  speed: number;
  graphics: Phaser.GameObjects.Graphics;
}

type AlienPattern = 'sine' | 'zigzag' | 'tracking';

interface AlienData {
  pattern: AlienPattern;
  baseY: number;
  elapsed: number;
  amplitude: number;
  frequency: number;
  zigzagDir: number;
  zigzagTimer: number;
}

// ── Constants ──────────────────────────────────────────────

const BASE_SCROLL_SPEED = 3;
const MAX_SCROLL_SPEED = 8;
const PLAYER_VERTICAL_SPEED = 350;
const RECOVERY_DURATION = 1000;        // 1s pause after collision
const RECOVERY_ACCEL_TIME = 2000;      // 2s to get back to full speed
const BOOST_MULTIPLIER = 1.5;
const BOOST_DURATION = 3000;
const INVULNERABILITY_DURATION = 2000;
const ASTEROID_SPAWN_MIN = 600;
const ASTEROID_SPAWN_MAX = 1800;
const ALIEN_SPAWN_MIN = 2000;
const ALIEN_SPAWN_MAX = 4500;
const BOOST_SPAWN_MIN = 6000;
const BOOST_SPAWN_MAX = 12000;
const PLANET_SPAWN_MIN = 8000;
const PLANET_SPAWN_MAX = 18000;

// ── Scene ──────────────────────────────────────────────────

export class MainScene extends Phaser.Scene {
  // Star layers
  private starLayers: StarLayer[] = [];

  // Player
  private player!: Phaser.GameObjects.Container;
  private playerBody!: Phaser.Physics.Arcade.Body;
  private flameGraphics!: Phaser.GameObjects.Graphics;
  private flameFlicker = 0;

  // Groups
  private asteroids!: Phaser.GameObjects.Group;
  private aliens!: Phaser.GameObjects.Group;
  private boosts!: Phaser.GameObjects.Group;
  private planets!: Phaser.GameObjects.Group;

  // Input
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: { W: Phaser.Input.Keyboard.Key; A: Phaser.Input.Keyboard.Key; S: Phaser.Input.Keyboard.Key; D: Phaser.Input.Keyboard.Key };

  // State
  private scrollSpeed = BASE_SCROLL_SPEED;
  private targetSpeed = BASE_SCROLL_SPEED;
  private lives = 3;
  private score = 0;
  private isInvulnerable = false;
  private isRecovering = false;
  private recoveryStart = 0;
  private isBoosted = false;
  private boostEnd = 0;
  private preBoostSpeed = BASE_SCROLL_SPEED;
  private gameActive = true;
  private distanceTraveled = 0;

  // Spawn timers
  private asteroidTimer!: Phaser.Time.TimerEvent;
  private alienTimer!: Phaser.Time.TimerEvent;
  private boostTimer!: Phaser.Time.TimerEvent;
  private planetTimer!: Phaser.Time.TimerEvent;

  // HUD
  private hudBg!: Phaser.GameObjects.Graphics;
  private scoreText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private speedText!: Phaser.GameObjects.Text;
  private boostIndicator!: Phaser.GameObjects.Text;

  // Difficulty scaling
  private difficultyMultiplier = 1;

  constructor() {
    super({ key: 'MainScene' });
  }

  create() {
    const { width, height } = this.scale;

    // Reset state
    this.scrollSpeed = BASE_SCROLL_SPEED;
    this.targetSpeed = BASE_SCROLL_SPEED;
    this.lives = 3;
    this.score = 0;
    this.isInvulnerable = false;
    this.isRecovering = false;
    this.isBoosted = false;
    this.gameActive = true;
    this.distanceTraveled = 0;
    this.difficultyMultiplier = 1;

    // ── Star layers ──
    this.starLayers = [];
    const layerConfigs = [
      { count: 80, speed: 0.5, sizeMin: 0.3, sizeMax: 1.0, alphaMin: 0.15, alphaMax: 0.35 },
      { count: 60, speed: 1.2, sizeMin: 0.5, sizeMax: 1.5, alphaMin: 0.3, alphaMax: 0.6 },
      { count: 40, speed: 2.5, sizeMin: 1.0, sizeMax: 2.5, alphaMin: 0.5, alphaMax: 0.9 },
    ];

    for (const cfg of layerConfigs) {
      const graphics = this.add.graphics();
      graphics.setDepth(-10);
      const stars: { x: number; y: number; size: number; alpha: number }[] = [];
      for (let i = 0; i < cfg.count; i++) {
        stars.push({
          x: Math.random() * width,
          y: Math.random() * height,
          size: cfg.sizeMin + Math.random() * (cfg.sizeMax - cfg.sizeMin),
          alpha: cfg.alphaMin + Math.random() * (cfg.alphaMax - cfg.alphaMin),
        });
      }
      this.starLayers.push({ stars, speed: cfg.speed, graphics });
    }

    // ── Groups ──
    this.planets = this.add.group();
    this.asteroids = this.add.group();
    this.aliens = this.add.group();
    this.boosts = this.add.group();

    // ── Player ──
    this.createPlayer(width, height);

    // ── Input ──
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = {
      W: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      A: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      S: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      D: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D),
    };

    // ── Spawn timers ──
    this.asteroidTimer = this.time.addEvent({
      delay: Phaser.Math.Between(ASTEROID_SPAWN_MIN, ASTEROID_SPAWN_MAX),
      callback: () => this.spawnAsteroid(),
      loop: true,
    });

    this.alienTimer = this.time.addEvent({
      delay: Phaser.Math.Between(ALIEN_SPAWN_MIN, ALIEN_SPAWN_MAX),
      callback: () => this.spawnAlien(),
      loop: true,
    });

    this.boostTimer = this.time.addEvent({
      delay: Phaser.Math.Between(BOOST_SPAWN_MIN, BOOST_SPAWN_MAX),
      callback: () => this.spawnBoost(),
      loop: true,
    });

    this.planetTimer = this.time.addEvent({
      delay: Phaser.Math.Between(PLANET_SPAWN_MIN, PLANET_SPAWN_MAX),
      callback: () => this.spawnPlanet(),
      loop: true,
    });

    // Spawn initial planet
    this.time.delayedCall(1000, () => this.spawnPlanet());

    // ── HUD ──
    this.createHUD(width);

    // ── Collision setup ──
    // We handle collisions manually in update via overlap checks on containers
  }

  shutdown() {
    this.asteroidTimer?.remove();
    this.alienTimer?.remove();
    this.boostTimer?.remove();
    this.planetTimer?.remove();
    this.time.removeAllEvents();
    this.scale.removeAllListeners('resize');
  }

  // ── Player Creation ──

  private createPlayer(width: number, height: number) {
    this.player = this.add.container(width * 0.15, height / 2);
    this.player.setDepth(10);

    // Ship body
    const ship = this.add.graphics();
    // Main body - sleek triangle
    ship.fillStyle(0xccccdd, 1);
    ship.beginPath();
    ship.moveTo(24, 0);     // nose
    ship.lineTo(-16, -14);  // top-back
    ship.lineTo(-10, 0);    // indent
    ship.lineTo(-16, 14);   // bottom-back
    ship.closePath();
    ship.fillPath();

    // Cockpit window
    ship.fillStyle(0x44aaff, 0.8);
    ship.fillCircle(8, 0, 5);

    // Wing accents
    ship.fillStyle(0xff6644, 0.9);
    ship.fillTriangle(-12, -12, -6, -8, -14, -6);
    ship.fillTriangle(-12, 12, -6, 8, -14, 6);

    this.player.add(ship);

    // Flame (drawn separately so we can animate it)
    this.flameGraphics = this.add.graphics();
    this.player.add(this.flameGraphics);

    // Physics
    this.physics.world.enable(this.player);
    this.playerBody = this.player.body as Phaser.Physics.Arcade.Body;
    this.playerBody.setSize(40, 28);
    this.playerBody.setOffset(-20, -14);
    this.playerBody.setCollideWorldBounds(true);
  }

  private drawFlame() {
    this.flameGraphics.clear();
    this.flameFlicker += 0.15;

    const flicker = Math.sin(this.flameFlicker) * 4;
    const baseLen = this.isBoosted ? 28 : 16;
    const len = baseLen + flicker;

    // Outer flame (orange/red)
    this.flameGraphics.fillStyle(0xff6622, 0.8);
    this.flameGraphics.beginPath();
    this.flameGraphics.moveTo(-14, -6);
    this.flameGraphics.lineTo(-14 - len, 0);
    this.flameGraphics.lineTo(-14, 6);
    this.flameGraphics.closePath();
    this.flameGraphics.fillPath();

    // Inner flame (yellow)
    this.flameGraphics.fillStyle(0xffcc00, 0.9);
    this.flameGraphics.beginPath();
    this.flameGraphics.moveTo(-14, -3);
    this.flameGraphics.lineTo(-14 - len * 0.6, 0);
    this.flameGraphics.lineTo(-14, 3);
    this.flameGraphics.closePath();
    this.flameGraphics.fillPath();

    // Boost: extra white-hot core
    if (this.isBoosted) {
      this.flameGraphics.fillStyle(0xffffff, 0.7);
      this.flameGraphics.beginPath();
      this.flameGraphics.moveTo(-14, -2);
      this.flameGraphics.lineTo(-14 - len * 0.35, 0);
      this.flameGraphics.lineTo(-14, 2);
      this.flameGraphics.closePath();
      this.flameGraphics.fillPath();
    }
  }

  // ── HUD ──

  private createHUD(width: number) {
    this.hudBg = this.add.graphics();
    this.hudBg.setDepth(100);
    this.hudBg.fillStyle(0x000000, 0.5);
    this.hudBg.fillRect(0, 0, width, 40);

    const textStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontSize: '16px',
      fontFamily: 'monospace',
      color: '#ffffff',
    };

    this.scoreText = this.add.text(16, 10, 'DIST: 0', textStyle).setDepth(101);
    this.livesText = this.add.text(width / 2, 10, 'LIVES: 3', { ...textStyle, color: '#ff6666' }).setDepth(101).setOrigin(0.5, 0);
    this.speedText = this.add.text(width - 16, 10, 'SPEED: |||', { ...textStyle, color: '#44ff44' }).setDepth(101).setOrigin(1, 0);
    this.boostIndicator = this.add.text(width / 2, 10, '', { ...textStyle, color: '#ffcc00', fontStyle: 'bold' }).setDepth(102).setOrigin(0.5, 0).setVisible(false);

    this.scale.on('resize', (gameSize: Phaser.Structs.Size) => {
      const w = gameSize.width;
      this.hudBg.clear();
      this.hudBg.fillStyle(0x000000, 0.5);
      this.hudBg.fillRect(0, 0, w, 40);
      this.scoreText.setPosition(16, 10);
      this.livesText.setPosition(w / 2, 10);
      this.speedText.setPosition(w - 16, 10);
      this.boostIndicator.setPosition(w / 2, 10);
    });
  }

  private updateHUD() {
    this.scoreText.setText(`DIST: ${this.score.toLocaleString()}`);
    this.livesText.setText(`LIVES: ${'<3 '.repeat(this.lives).trim()}`);

    const speedPct = this.scrollSpeed / MAX_SCROLL_SPEED;
    const bars = Math.round(speedPct * 10);
    const speedBar = '|'.repeat(bars) + '.'.repeat(10 - bars);
    this.speedText.setText(`SPEED: [${speedBar}]`);

    if (this.isBoosted) {
      this.boostIndicator.setText('>>> BOOST <<<');
      this.boostIndicator.setVisible(true);
      this.livesText.setVisible(false);
    } else {
      this.boostIndicator.setVisible(false);
      this.livesText.setVisible(true);
    }
  }

  // ── Spawners ──

  private spawnAsteroid() {
    if (!this.gameActive) return;
    const { width, height } = this.scale;

    const size = 12 + Math.random() * 28;
    const asteroid = this.add.container(width + size + 20, 50 + Math.random() * (height - 100));
    asteroid.setDepth(5);

    const g = this.add.graphics();
    // Irregular polygon
    const points: number[] = [];
    const numVertices = 6 + Math.floor(Math.random() * 4);
    for (let i = 0; i < numVertices; i++) {
      const angle = (i / numVertices) * Math.PI * 2;
      const r = size * (0.6 + Math.random() * 0.4);
      points.push(Math.cos(angle) * r, Math.sin(angle) * r);
    }

    g.fillStyle(0x8B7355, 1);
    g.beginPath();
    g.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) {
      g.lineTo(points[i], points[i + 1]);
    }
    g.closePath();
    g.fillPath();

    // Surface detail
    g.fillStyle(0x6B5335, 0.6);
    g.fillCircle(size * 0.2, -size * 0.1, size * 0.2);
    g.fillCircle(-size * 0.15, size * 0.2, size * 0.15);

    asteroid.add(g);
    asteroid.setData('radius', size);
    asteroid.setData('speed', (1.5 + Math.random() * 2) * this.difficultyMultiplier);
    asteroid.setData('rotationSpeed', (Math.random() - 0.5) * 0.03);

    this.physics.world.enable(asteroid);
    const body = asteroid.body as Phaser.Physics.Arcade.Body;
    body.setSize(size * 1.6, size * 1.6);
    body.setOffset(-size * 0.8, -size * 0.8);

    this.asteroids.add(asteroid);

    // Reschedule next spawn based on difficulty
    this.asteroidTimer.remove();
    const minDelay = Math.max(300, ASTEROID_SPAWN_MIN / this.difficultyMultiplier);
    const maxDelay = Math.max(800, ASTEROID_SPAWN_MAX / this.difficultyMultiplier);
    this.asteroidTimer = this.time.addEvent({
      delay: Phaser.Math.Between(minDelay, maxDelay),
      callback: () => this.spawnAsteroid(),
      loop: true,
    });
  }

  private spawnAlien() {
    if (!this.gameActive) return;
    const { width, height } = this.scale;

    const patterns: AlienPattern[] = ['sine', 'zigzag', 'tracking'];
    const pattern = patterns[Math.floor(Math.random() * patterns.length)];

    const alien = this.add.container(width + 30, 60 + Math.random() * (height - 120));
    alien.setDepth(5);

    const g = this.add.graphics();

    if (pattern === 'sine') {
      // Diamond shape - purple
      g.fillStyle(0xaa44ff, 1);
      g.fillTriangle(0, -14, 14, 0, 0, 14);
      g.fillTriangle(0, -14, -14, 0, 0, 14);
      g.fillStyle(0xdd88ff, 0.5);
      g.fillCircle(0, 0, 6);
    } else if (pattern === 'zigzag') {
      // Hexagon - green
      g.fillStyle(0x44ff66, 1);
      const hexR = 14;
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
        const px = Math.cos(a) * hexR;
        const py = Math.sin(a) * hexR;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fillPath();
      g.fillStyle(0x88ffaa, 0.5);
      g.fillCircle(0, 0, 5);
    } else {
      // Tracker - red triangle with glow
      g.fillStyle(0xff4466, 1);
      g.fillTriangle(-14, -10, 14, 0, -14, 10);
      g.fillStyle(0xff8899, 0.4);
      g.fillCircle(0, 0, 16);
    }

    // "Eyes" / lights
    g.fillStyle(0xffffff, 0.9);
    g.fillCircle(-3, -3, 2);
    g.fillCircle(-3, 3, 2);

    alien.add(g);
    alien.setData('pattern', pattern);
    alien.setData('baseY', alien.y);
    alien.setData('elapsed', 0);
    alien.setData('amplitude', 40 + Math.random() * 60);
    alien.setData('frequency', 0.002 + Math.random() * 0.003);
    alien.setData('zigzagDir', Math.random() > 0.5 ? 1 : -1);
    alien.setData('zigzagTimer', 0);
    alien.setData('speed', (1.8 + Math.random() * 1.5) * this.difficultyMultiplier);
    alien.setData('radius', 14);

    this.physics.world.enable(alien);
    const body = alien.body as Phaser.Physics.Arcade.Body;
    body.setSize(28, 28);
    body.setOffset(-14, -14);

    this.aliens.add(alien);

    this.alienTimer.remove();
    const alienMinDelay = Math.max(1200, ALIEN_SPAWN_MIN / this.difficultyMultiplier);
    const alienMaxDelay = Math.max(2500, ALIEN_SPAWN_MAX / this.difficultyMultiplier);
    this.alienTimer = this.time.addEvent({
      delay: Phaser.Math.Between(alienMinDelay, alienMaxDelay),
      callback: () => this.spawnAlien(),
      loop: true,
    });
  }

  private spawnBoost() {
    if (!this.gameActive) return;
    const { width, height } = this.scale;

    const boost = this.add.container(width + 20, 60 + Math.random() * (height - 120));
    boost.setDepth(5);

    const g = this.add.graphics();

    // Lightning bolt shape
    g.fillStyle(0xffdd00, 1);
    g.beginPath();
    g.moveTo(4, -14);
    g.lineTo(-6, -2);
    g.lineTo(0, -2);
    g.lineTo(-4, 14);
    g.lineTo(6, 2);
    g.lineTo(0, 2);
    g.closePath();
    g.fillPath();

    // Glow
    g.fillStyle(0xffee44, 0.25);
    g.fillCircle(0, 0, 18);

    boost.add(g);
    boost.setData('speed', 2);
    boost.setData('radius', 14);
    boost.setData('pulseTime', 0);

    this.physics.world.enable(boost);
    const body = boost.body as Phaser.Physics.Arcade.Body;
    body.setSize(28, 28);
    body.setOffset(-14, -14);

    this.boosts.add(boost);
  }

  private spawnPlanet() {
    if (!this.gameActive) return;
    const { width, height } = this.scale;

    const planet = this.add.container(width + 100, 80 + Math.random() * (height - 160));
    planet.setDepth(-5);

    const g = this.add.graphics();
    const radius = 30 + Math.random() * 50;

    // Planet colors
    const colors = [
      [0xcc4444, 0x882222],  // red
      [0x4488cc, 0x224488],  // blue
      [0x44cc66, 0x228844],  // green
      [0xcc8844, 0x885522],  // orange
      [0x8844cc, 0x552288],  // purple
    ];
    const [mainColor, shadowColor] = colors[Math.floor(Math.random() * colors.length)];

    // Body
    g.fillStyle(mainColor, 0.6);
    g.fillCircle(0, 0, radius);

    // Shadow crescent
    g.fillStyle(shadowColor, 0.4);
    g.fillCircle(radius * 0.2, radius * 0.1, radius * 0.85);

    // Atmosphere ring
    g.lineStyle(2, mainColor, 0.3);
    g.strokeCircle(0, 0, radius + 4);

    // Optional ring (30% chance)
    if (Math.random() < 0.3) {
      g.lineStyle(3, 0xffffff, 0.15);
      g.strokeEllipse(0, 0, radius * 3, radius * 0.5);
    }

    planet.add(g);
    planet.setData('speed', 0.3 + Math.random() * 0.4);
    planet.setAlpha(0.5 + Math.random() * 0.3);

    this.planets.add(planet);
  }

  // ── Collision Handling ──

  private handleCollision() {
    if (this.isInvulnerable || !this.gameActive) return;

    this.lives--;
    this.isInvulnerable = true;
    this.isRecovering = true;
    this.recoveryStart = this.time.now;

    // Slow to near-zero
    this.scrollSpeed = 0.3;
    this.targetSpeed = 0.3;

    // Screen shake
    this.cameras.main.shake(200, 0.01);

    // Flash red
    this.cameras.main.flash(200, 255, 50, 50);

    if (this.lives <= 0) {
      this.gameActive = false;
      this.time.delayedCall(800, () => {
        this.scene.start('GameOverScene', { score: this.score });
      });
      return;
    }

    // After 1 second, begin re-acceleration
    this.time.delayedCall(RECOVERY_DURATION, () => {
      this.isRecovering = false;
      this.targetSpeed = this.isBoosted ? BASE_SCROLL_SPEED * BOOST_MULTIPLIER : BASE_SCROLL_SPEED;
    });

    // Invulnerability with flashing
    const flashEvent = this.time.addEvent({
      delay: 100,
      callback: () => {
        this.player.setAlpha(this.player.alpha === 1 ? 0.3 : 1);
      },
      repeat: Math.floor(INVULNERABILITY_DURATION / 100),
    });

    this.time.delayedCall(INVULNERABILITY_DURATION, () => {
      this.isInvulnerable = false;
      this.player.setAlpha(1);
      flashEvent.remove();
    });
  }

  private handleBoostPickup(boost: Phaser.GameObjects.Container) {
    boost.destroy();

    if (!this.isBoosted) {
      this.preBoostSpeed = this.targetSpeed;
    }

    this.isBoosted = true;
    this.boostEnd = this.time.now + BOOST_DURATION;
    this.targetSpeed = Math.min(this.preBoostSpeed * BOOST_MULTIPLIER, MAX_SCROLL_SPEED);

    // Visual feedback
    this.cameras.main.flash(100, 255, 220, 0);
  }

  // ── Overlap check (manual AABB) ──

  private checkOverlap(a: Phaser.GameObjects.Container, b: Phaser.GameObjects.Container, radiusA: number, radiusB: number): boolean {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    return dist < (radiusA + radiusB) * 0.75; // slightly forgiving hitbox
  }

  // ── Update ──

  update(_time: number, delta: number) {
    if (!this.gameActive) return;
    const { width, height } = this.scale;

    // ── Difficulty scaling ──
    this.difficultyMultiplier = 1 + this.distanceTraveled / 30000;

    // ── Scroll speed management ──
    if (!this.isRecovering) {
      // Smoothly approach target speed
      const lerpFactor = 0.02;
      this.scrollSpeed += (this.targetSpeed - this.scrollSpeed) * lerpFactor;
    } else {
      // During recovery, stay slow
      this.scrollSpeed = 0.3;
    }

    // Gradual base speed increase over time
    if (!this.isRecovering && !this.isBoosted) {
      this.targetSpeed = Math.min(BASE_SCROLL_SPEED + this.distanceTraveled / 15000, MAX_SCROLL_SPEED * 0.8);
    }

    // Boost expiry
    if (this.isBoosted && this.time.now > this.boostEnd) {
      this.isBoosted = false;
      this.targetSpeed = Math.min(BASE_SCROLL_SPEED + this.distanceTraveled / 15000, MAX_SCROLL_SPEED * 0.8);
    }

    // ── Score ──
    this.distanceTraveled += this.scrollSpeed * (delta / 16);
    this.score = Math.floor(this.distanceTraveled / 10);

    // ── Stars ──
    for (const layer of this.starLayers) {
      layer.graphics.clear();
      for (const star of layer.stars) {
        star.x -= layer.speed * this.scrollSpeed * (delta / 16);
        if (star.x < 0) {
          star.x = width;
          star.y = Math.random() * height;
        }
        layer.graphics.fillStyle(0xffffff, star.alpha);
        layer.graphics.fillCircle(star.x, star.y, star.size);
      }
    }

    // ── Player input ──
    const upPressed = this.cursors.up.isDown || this.wasd.W.isDown;
    const downPressed = this.cursors.down.isDown || this.wasd.S.isDown;

    if (upPressed) {
      this.playerBody.setVelocityY(-PLAYER_VERTICAL_SPEED);
    } else if (downPressed) {
      this.playerBody.setVelocityY(PLAYER_VERTICAL_SPEED);
    } else {
      this.playerBody.setVelocityY(0);
    }

    // Clamp player
    this.player.y = Phaser.Math.Clamp(this.player.y, 30, height - 30);

    // ── Flame ──
    this.drawFlame();

    // ── Asteroids ──
    const asteroidChildren = this.asteroids.getChildren() as Phaser.GameObjects.Container[];
    for (let i = asteroidChildren.length - 1; i >= 0; i--) {
      const a = asteroidChildren[i];
      if (!a.active) continue;
      const speed = a.getData('speed') as number;
      const rotSpeed = a.getData('rotationSpeed') as number;
      a.x -= (speed + this.scrollSpeed) * (delta / 16);
      a.rotation += rotSpeed;
      if (a.x < -60) {
        a.destroy();
        continue;
      }
      // Collision check
      const radius = a.getData('radius') as number;
      if (this.checkOverlap(this.player, a, 14, radius)) {
        this.handleCollision();
        a.destroy();
      }
    }

    // ── Aliens ──
    const alienChildren = this.aliens.getChildren() as Phaser.GameObjects.Container[];
    for (let i = alienChildren.length - 1; i >= 0; i--) {
      const a = alienChildren[i];
      if (!a.active) continue;
      const pattern = a.getData('pattern') as AlienPattern;
      const speed = a.getData('speed') as number;
      const elapsed = (a.getData('elapsed') as number) + delta;
      a.setData('elapsed', elapsed);

      a.x -= (speed + this.scrollSpeed * 0.5) * (delta / 16);

      if (pattern === 'sine') {
        const baseY = a.getData('baseY') as number;
        const amp = a.getData('amplitude') as number;
        const freq = a.getData('frequency') as number;
        a.y = baseY + Math.sin(elapsed * freq) * amp;
      } else if (pattern === 'zigzag') {
        let zigTimer = a.getData('zigzagTimer') as number;
        let zigDir = a.getData('zigzagDir') as number;
        zigTimer += delta;
        if (zigTimer > 400 + Math.random() * 200) {
          zigDir *= -1;
          zigTimer = 0;
          a.setData('zigzagDir', zigDir);
        }
        a.setData('zigzagTimer', zigTimer);
        a.y += zigDir * 2.5 * (delta / 16);
      } else if (pattern === 'tracking') {
        const dy = this.player.y - a.y;
        a.y += Math.sign(dy) * Math.min(Math.abs(dy) * 0.01, 1.5) * (delta / 16) * 60;
      }

      // Keep in bounds
      a.y = Phaser.Math.Clamp(a.y, 30, height - 30);

      if (a.x < -40) {
        a.destroy();
        continue;
      }

      // Collision
      const radius = a.getData('radius') as number;
      if (this.checkOverlap(this.player, a, 14, radius)) {
        this.handleCollision();
        a.destroy();
      }
    }

    // ── Boosts ──
    const boostChildren = this.boosts.getChildren() as Phaser.GameObjects.Container[];
    for (let i = boostChildren.length - 1; i >= 0; i--) {
      const b = boostChildren[i];
      if (!b.active) continue;
      b.x -= (2 + this.scrollSpeed) * (delta / 16);

      // Pulsing glow effect
      const pulseTime = (b.getData('pulseTime') as number) + delta;
      b.setData('pulseTime', pulseTime);
      const pulseFactor = 0.8 + Math.sin(pulseTime * 0.005) * 0.2;
      b.setScale(pulseFactor);

      if (b.x < -30) {
        b.destroy();
        continue;
      }

      const radius = b.getData('radius') as number;
      if (this.checkOverlap(this.player, b, 14, radius)) {
        this.handleBoostPickup(b);
      }
    }

    // ── Planets ──
    const planetChildren = this.planets.getChildren() as Phaser.GameObjects.Container[];
    for (let i = planetChildren.length - 1; i >= 0; i--) {
      const p = planetChildren[i];
      if (!p.active) continue;
      const speed = p.getData('speed') as number;
      p.x -= speed * this.scrollSpeed * (delta / 16);
      if (p.x < -200) {
        p.destroy();
      }
    }

    // ── HUD ──
    this.updateHUD();
  }
}
