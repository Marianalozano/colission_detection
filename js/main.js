const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

// Tamaño del canvas
const CANVAS_W = 800;
const CANVAS_H = 500;
canvas.width  = CANVAS_W;
canvas.height = CANVAS_H;

// Fondo beige claro
canvas.style.background = "#f5f5dc";

/* ====================== TOAST (indicador de colisión) ====================== */
let toastVisible = false;
let toastStart = 0;
const TOAST_DURATION = 800; 
const TOAST_W = 160;  
const TOAST_H = 30;   
const TOAST_COOLDOWN = 220;
let lastToastAt = 0;

function easeOutQuad(t){ return 1-(1-t)*(1-t); }

function showCollisionToast() {
  const now = performance.now();
  if (now - lastToastAt < TOAST_COOLDOWN) return;
  toastVisible = true;
  toastStart = now;
  lastToastAt = now;
}

function drawRoundedRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function drawCollisionToast(c) {
  if (!toastVisible) return;
  const now = performance.now();
  const elapsed = now - toastStart;
  if (elapsed >= TOAST_DURATION) { toastVisible = false; return; }

  let alpha = 1;
  if (elapsed < 200) alpha = easeOutQuad(elapsed / 200);
  else if (elapsed > TOAST_DURATION - 160) alpha = (TOAST_DURATION - elapsed) / 160;

  c.save();
  c.globalAlpha = Math.max(0, Math.min(1, alpha));

  const x = (CANVAS_W - TOAST_W) / 2;
  const y = 10;

  c.shadowColor = "rgba(0,0,0,0.25)";
  c.shadowBlur = 8;
  c.shadowOffsetY = 3;

  const grad = c.createLinearGradient(0, y, 0, y + TOAST_H);
  grad.addColorStop(0, "#2b2b2b");
  grad.addColorStop(1, "#1f1f1f");

  drawRoundedRect(c, x, y, TOAST_W, TOAST_H, 8);
  c.fillStyle = grad;
  c.fill();

  c.shadowColor = "transparent";
  c.lineWidth = 1;
  c.strokeStyle = "rgba(255,255,255,0.15)";
  c.stroke();

  c.font = "bold 10px Arial";
  c.fillStyle = "#fff";
  c.textBaseline = "middle";
  c.textAlign = "center";
  c.fillText("Colisión detectada", x + TOAST_W / 2, y + TOAST_H / 2);
  c.restore();
}

/* ====================== CÍRCULOS Y FÍSICA ====================== */
class Circle {
  constructor(x, y, radius, label, speed) {
    this.posX = x;
    this.posY = y;
    this.radius = radius;

    this.baseColor = "#246BFD"; // azul por defecto
    this.label = label;
    this.speed = speed;

    const dir = Math.random() * Math.PI * 2;
    this.dx = Math.cos(dir) * this.speed;
    this.dy = Math.sin(dir) * this.speed;

    this.colliding = false;
  }

  move() {
    if (this.posX + this.radius >= CANVAS_W || this.posX - this.radius <= 0) {
      this.dx = -this.dx;
      this.posX = Math.max(this.radius, Math.min(CANVAS_W - this.radius, this.posX));
    }
    if (this.posY + this.radius >= CANVAS_H || this.posY - this.radius <= 0) {
      this.dy = -this.dy;
      this.posY = Math.max(this.radius, Math.min(CANVAS_H - this.radius, this.posY));
    }
    this.posX += this.dx;
    this.posY += this.dy;
  }

  draw(c) {
    c.beginPath();
    c.arc(this.posX, this.posY, this.radius, 0, Math.PI * 2, false);

    if (this.colliding) {
      c.fillStyle = "red";   // relleno rojo
      c.strokeStyle = "red"; // borde rojo
    } else {
      c.fillStyle = this.baseColor;   // relleno azul
      c.strokeStyle = this.baseColor; // borde azul
    }

    c.lineWidth = this.colliding ? 5 : 3;
    c.fill();
    c.stroke();
    c.closePath();

    // etiqueta
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "13px Arial";
    c.fillStyle = "#111";
    c.fillText(this.label, this.posX, this.posY);
  }
}

function dist(a, b) {
  return Math.hypot(b.posX - a.posX, b.posY - a.posY);
}
function circlesCollide(a, b) {
  return dist(a, b) <= (a.radius + b.radius);
}

function resolveCollision(a, b) {
  const dx = b.posX - a.posX, dy = b.posY - a.posY;
  const d = Math.hypot(dx, dy) || 1;

  const overlap = a.radius + b.radius - d;
  if (overlap > 0) {
    const nx = dx / d, ny = dy / d;
    a.posX -= (overlap / 2) * nx;
    a.posY -= (overlap / 2) * ny;
    b.posX += (overlap / 2) * nx;
    b.posY += (overlap / 2) * ny;
  }

  const ndx = b.posX - a.posX, ndy = b.posY - a.posY;
  const nd = Math.hypot(ndx, ndy) || 1;
  const nx = ndx / nd, ny = ndy / nd;
  const tx = -ny, ty = nx;

  const vAn = a.dx * nx + a.dy * ny;
  const vAt = a.dx * tx + a.dy * ty;
  const vBn = b.dx * nx + b.dy * ny;
  const vBt = b.dx * tx + b.dy * ty;

  const vAnAfter = vBn;
  const vBnAfter = vAn;

  a.dx = vAnAfter * nx + vAt * tx;
  a.dy = vAnAfter * ny + vAt * ty;
  b.dx = vBnAfter * nx + vBt * tx;
  b.dy = vBnAfter * ny + vBt * ty;
}

/* ====================== ESCENA: 10 círculos ====================== */
const circles = [];
circles.push(new Circle(200, 250, 46, "1", 2.8));
circles.push(new Circle(520, 200, 70, "2", 2.2));

function createRandomCircle(index, triesMax = 240) {
  const radius = Math.floor(Math.random() * 31) + 25;
  let x, y, tries = 0, ok = false;
  while (tries < triesMax && !ok) {
    x = Math.random() * (CANVAS_W - 2 * radius) + radius;
    y = Math.random() * (CANVAS_H - 2 * radius) + radius;
    ok = circles.every(c => Math.hypot(c.posX - x, c.posY - y) > (c.radius + radius + 6));
    tries++;
  }
  const speed = (Math.random() * 1.5) + 1.2;
  return new Circle(x, y, radius, String(index + 1), speed);
}
for (let i = 2; i < 10; i++) circles.push(createRandomCircle(i));

/* ====================== LOOP ====================== */
function loop() {
  requestAnimationFrame(loop);
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  for (const c of circles) { c.colliding = false; c.move(); }

  let huboColisionEsteFrame = false;
  for (let i = 0; i < circles.length; i++) {
    for (let j = i + 1; j < circles.length; j++) {
      const a = circles[i], b = circles[j];
      if (circlesCollide(a, b)) {
        resolveCollision(a, b);
        a.colliding = true;
        b.colliding = true;
        huboColisionEsteFrame = true;
      }
    }
  }
  if (huboColisionEsteFrame) showCollisionToast();

  for (const c of circles) c.draw(ctx);

  drawCollisionToast(ctx);
}
loop();
