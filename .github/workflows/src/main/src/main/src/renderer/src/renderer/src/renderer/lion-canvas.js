(function () {
  function drawLionOnCanvas(canvas, phase) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const pulse = 1 + Math.sin(phase) * 0.04;

    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);

    // Mane
    ctx.fillStyle = '#9f1239';
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(w, h) * 0.36, 0, Math.PI * 2);
    ctx.fill();

    // Face
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(0, 2, Math.min(w, h) * 0.24, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-8, -3, 3.5, 0, Math.PI * 2);
    ctx.arc(8, -3, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Nose
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.moveTo(-4, 4);
    ctx.lineTo(4, 4);
    ctx.lineTo(0, 9);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  let tick = 0;
  function animateLions() {
    tick += 0.05;
    drawLionOnCanvas(document.getElementById('activationLionCanvas'), tick);
    drawLionOnCanvas(document.getElementById('sidebarLionCanvas'), tick);
    drawLionOnCanvas(document.getElementById('aboutLionCanvas'), tick);
    requestAnimationFrame(animateLions);
  }

  requestAnimationFrame(animateLions);
})();
