// Run with Node.js + canvas package to generate icons:
// npm install canvas && node create_icons.js
// OR use the generate_icons.html file in a browser (recommended)

const { createCanvas } = require('canvas');
const fs = require('fs');

function drawIcon(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const s = size / 24;

  // Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, size, size);
  bgGrad.addColorStop(0, '#0c1428');
  bgGrad.addColorStop(1, '#1a0a2e');
  ctx.fillStyle = bgGrad;
  
  // Rounded background
  const r = size * 0.2;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(size - r, 0);
  ctx.quadraticCurveTo(size, 0, size, r);
  ctx.lineTo(size, size - r);
  ctx.quadraticCurveTo(size, size, size - r, size);
  ctx.lineTo(r, size);
  ctx.quadraticCurveTo(0, size, 0, size - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath();
  ctx.fill();

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#6ee7f7');
  grad.addColorStop(1, '#a78bfa');
  
  ctx.strokeStyle = grad;
  ctx.fillStyle = grad;
  ctx.lineWidth = s * 1.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Camera body
  ctx.beginPath();
  ctx.roundRect(3*s, 7*s, 18*s, 10*s, s);
  ctx.stroke();

  // Lens
  ctx.beginPath();
  ctx.arc(12*s, 12*s, 4*s, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(12*s, 12*s, 1.5*s, 0, Math.PI * 2);
  ctx.fill();

  // Top notch
  ctx.beginPath();
  ctx.moveTo(9*s, 7*s); ctx.lineTo(8*s, 4*s);
  ctx.lineTo(16*s, 4*s); ctx.lineTo(15*s, 7*s);
  ctx.stroke();

  // Flash dot
  ctx.beginPath();
  ctx.arc(18*s, 9*s, s, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

[16, 32, 48, 128].forEach(size => {
  const canvas = drawIcon(size);
  const buffer = canvas.toBuffer('image/png');
  fs.writeFileSync(`icon${size}.png`, buffer);
  console.log(`✓ icon${size}.png`);
});
