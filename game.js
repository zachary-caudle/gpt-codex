const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const GRAVITY = 0.55;
const GROUND_Y = canvas.height - 78;

const keys = new Set();
let score = 0;

class Actor {
  constructor({ x, y, color, name }) {
    this.name = name;
    this.x = x;
    this.y = y;
    this.w = 44;
    this.h = 62;
    this.vx = 0;
    this.vy = 0;
    this.accel = 0.9;
    this.maxSpeed = 5;
    this.traction = 0.84;
    this.healthMax = 100;
    this.health = this.healthMax;
    this.color = color;
    this.dead = false;
    this.attackCooldown = 0;
    this.facing = 1;
    this.onFire = false;
    this.fireTimer = 0;
  }

  move(direction) {
    if (this.dead) return;
    this.vx += this.accel * direction;
    this.vx = Math.max(-this.maxSpeed, Math.min(this.maxSpeed, this.vx));
    if (direction !== 0) this.facing = direction;
  }

  jump() {
    if (this.dead) return;
    if (Math.abs(this.y + this.h - GROUND_Y) < 2.5) this.vy = -11.5;
  }

  ignite() {
    this.onFire = true;
    this.fireTimer = 180;
  }

  attack(target) {
    if (this.attackCooldown > 0 || this.dead) return false;

    const range = 70;
    const inX = Math.abs((this.x + this.w / 2) - (target.x + target.w / 2)) < range;
    const inY = Math.abs((this.y + this.h / 2) - (target.y + target.h / 2)) < 46;

    this.attackCooldown = 22;
    if (inX && inY) {
      const knockX = (target.x > this.x ? 1 : -1) * 6;
      target.takeDamage(14, knockX, -4.6);
      if (Math.random() < 0.2) target.ignite();
      return true;
    }
    return false;
  }

  takeDamage(amount, knockX = 0, knockY = 0) {
    if (this.dead) return;
    this.health = Math.max(0, this.health - amount);
    this.vx += knockX;
    this.vy += knockY;
    if (this.health <= 0) this.dead = true;
  }

  update() {
    if (this.attackCooldown > 0) this.attackCooldown--;

    if (this.onFire) {
      if (this.fireTimer % 30 === 0) this.takeDamage(1);
      this.fireTimer--;
      if (this.fireTimer <= 0) this.onFire = false;
    }

    this.vy += GRAVITY;
    this.x += this.vx;
    this.y += this.vy;

    this.vx *= this.traction;

    if (this.y + this.h >= GROUND_Y) {
      this.y = GROUND_Y - this.h;
      this.vy = 0;
    }

    this.x = Math.max(0, Math.min(canvas.width - this.w, this.x));
  }

  draw() {
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x, this.y, this.w, this.h);

    if (this.onFire && !this.dead) {
      ctx.fillStyle = '#ffad41';
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(this.x + 5 + i * 7, this.y - 8 - Math.random() * 10, 5, 7);
      }
    }

    if (this.dead) {
      ctx.fillStyle = '#111';
      ctx.fillRect(this.x, this.y + this.h - 10, this.w, 10);
    }

    ctx.fillStyle = '#fff';
    ctx.font = '12px sans-serif';
    ctx.fillText(this.name, this.x - 4, this.y - 8);
  }
}

class Abby extends Actor {
  constructor(config) {
    super({ ...config, name: 'Abby', color: '#ff688d' });
    this.aiTimer = 0;
    this.targetX = this.x;
  }

  runToRandomDestination() {
    this.targetX = Math.random() * (canvas.width - this.w);
  }

  updateAI(player) {
    if (this.dead) return;
    this.aiTimer--;

    const playerIsDangerClose = Math.abs(player.x - this.x) < 110;
    if (playerIsDangerClose || this.aiTimer <= 0) {
      this.runToRandomDestination();
      this.aiTimer = 70 + Math.floor(Math.random() * 110);
    }

    const dir = Math.sign(this.targetX - this.x);
    this.move(dir);

    if (Math.abs(player.x - this.x) < 70 && Math.random() < 0.08) {
      this.attack(player);
    }

    if (Math.random() < 0.012) this.jump();
  }
}

const player = new Actor({ x: 180, y: GROUND_Y - 62, color: '#63d8ff', name: 'Player' });
const abby = new Abby({ x: 760, y: GROUND_Y - 62 });

const pickups = [];

function spawnPickup() {
  pickups.push({
    x: 90 + Math.random() * (canvas.width - 160),
    y: GROUND_Y - 22,
    type: Math.random() < 0.65 ? 'health' : 'fire',
  });
}

for (let i = 0; i < 4; i++) spawnPickup();

function updateHUD() {
  const pPct = (player.health / player.healthMax) * 100;
  const aPct = (abby.health / abby.healthMax) * 100;

  document.getElementById('playerHealthBar').style.width = `${pPct}%`;
  document.getElementById('abbyHealthBar').style.width = `${aPct}%`;
  document.getElementById('playerHealthText').textContent = `${Math.ceil(player.health)} / ${player.healthMax}`;
  document.getElementById('abbyHealthText').textContent = `${Math.ceil(abby.health)} / ${abby.healthMax}`;
  document.getElementById('scoreText').textContent = String(score);
}

function handleInput() {
  let move = 0;
  if (keys.has('arrowleft') || keys.has('a')) move -= 1;
  if (keys.has('arrowright') || keys.has('d')) move += 1;
  player.move(move);
}

function pickupAt(actor) {
  return pickups.find((p) => Math.abs((actor.x + actor.w / 2) - p.x) < 30);
}

function update() {
  handleInput();

  abby.updateAI(player);
  player.update();
  abby.update();

  if (!player.dead && !abby.dead && Math.abs(player.x - abby.x) < 56 && Math.random() < 0.006) {
    player.takeDamage(1, 0, 0);
    abby.takeDamage(1, 0, 0);
  }

  if (player.dead || abby.dead) {
    if (!update.roundEnded) {
      score += player.dead ? 0 : 100;
      update.roundEnded = true;
      setTimeout(() => {
        player.health = player.healthMax;
        player.dead = false;
        player.x = 180;
        abby.health = abby.healthMax;
        abby.dead = false;
        abby.x = 760;
        update.roundEnded = false;
      }, 1400);
    }
  }

  updateHUD();
}

function drawBackground() {
  ctx.fillStyle = '#39507f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#7d95bf';
  for (let i = 0; i < 7; i++) {
    ctx.fillRect(20 + i * 155, 90 + (i % 2) * 14, 90, 24);
  }

  ctx.fillStyle = '#3d7a37';
  ctx.fillRect(0, GROUND_Y, canvas.width, canvas.height - GROUND_Y);
}

function drawPickups() {
  for (const p of pickups) {
    ctx.fillStyle = p.type === 'health' ? '#7aff9b' : '#ffac4f';
    ctx.fillRect(p.x - 10, p.y - 10, 20, 20);
    ctx.fillStyle = '#18212f';
    ctx.font = '12px sans-serif';
    ctx.fillText(p.type === 'health' ? '+' : '🔥', p.x - 5, p.y + 4);
  }
}

function draw() {
  drawBackground();
  drawPickups();
  player.draw();
  abby.draw();

  if (player.dead || abby.dead) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(player.dead ? 'ABBY WINS' : 'PLAYER WINS', canvas.width / 2 - 135, canvas.height / 2);
  }
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  keys.add(key);

  if ((key === 'arrowup' || key === 'w') && !e.repeat) {
    player.jump();
  }

  if (key === ' ' && !e.repeat) {
    if (player.attack(abby)) score += 10;
  }

  if (key === 'e' && !e.repeat) {
    const pickup = pickupAt(player);
    if (!pickup) return;

    if (pickup.type === 'health') {
      player.health = Math.min(player.healthMax, player.health + 28);
      score += 3;
    } else {
      player.ignite();
      abby.ignite();
      score += 8;
    }
    pickups.splice(pickups.indexOf(pickup), 1);
    setTimeout(spawnPickup, 1400);
  }
});

window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

updateHUD();
loop();
