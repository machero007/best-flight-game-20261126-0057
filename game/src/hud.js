// Ridge Runner — the heads-up display.
// DOM instruments: altitude, speed, heading and a compass strip, throttle,
// fuel and damage bars, ring count, score and messages, plus a small
// artificial-horizon canvas. All numbers are read from the flight state.

import { compassHeading } from './physics.js';

const COMPASS_POINTS = [
  ['N', 0], ['030', 30], ['060', 60], ['E', 90], ['120', 120], ['150', 150],
  ['S', 180], ['210', 210], ['240', 240], ['W', 270], ['300', 300], ['330', 330],
];

export function createHud() {
  const el = (id) => document.getElementById(id);
  return {
    alt: el('hud-alt'),
    spd: el('hud-spd'),
    hdg: el('hud-hdg'),
    compass: el('hud-compass'),
    thr: el('hud-thr-fill'),
    fuel: el('hud-fuel-fill'),
    dmg: el('hud-dmg-fill'),
    rings: el('hud-rings'),
    score: el('hud-score'),
    time: el('hud-time'),
    msg: el('hud-msg'),
    warn: el('hud-warn'),
    banner: el('hud-banner'),
    menu: el('hud-menu'),
    help: el('hud-help'),
    view: el('hud-view'),
    attitude: el('hud-attitude'),
  };
}

// Draw the artificial horizon: sky above, ground below, rolled by the bank.
export function drawAttitude(canvas, pitch, bank) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, w / 2 - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-bank);
  const pitchPx = Math.max(-h, Math.min(h, pitch * (h / 1.2)));
  ctx.fillStyle = '#3a7bd5';
  ctx.fillRect(-w, -h + pitchPx, w * 2, h);
  ctx.fillStyle = '#8a6a3f';
  ctx.fillRect(-w, pitchPx, w * 2, h);
  ctx.strokeStyle = '#f5f5f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-w, pitchPx);
  ctx.lineTo(w, pitchPx);
  ctx.stroke();
  ctx.restore();
  // Fixed wings marker and bezel.
  ctx.strokeStyle = '#f5f5f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy);
  ctx.lineTo(cx - 12, cy);
  ctx.moveTo(cx + 12, cy);
  ctx.lineTo(cx + 34, cy);
  ctx.moveTo(cx, cy - 8);
  ctx.lineTo(cx, cy + 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, w / 2 - 2, 0, Math.PI * 2);
  ctx.stroke();
  // Soft golden glow ring around the bezel.
  ctx.strokeStyle = 'rgba(255, 215, 106, 0.35)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, w / 2 - 5, 0, Math.PI * 2);
  ctx.stroke();
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function updateHud(hud, state, mission, viewMode, now) {
  const knots = Math.round(state.speed * 1.944);
  const feet = Math.round((state.pos.y - 25) * 3.281);
  hud.alt.textContent = `${Math.max(0, feet)} FT`;
  hud.spd.textContent = `${knots} KT`;
  const hdg = Math.round(compassHeading(state));
  hud.hdg.textContent = `${String(hdg).padStart(3, '0')}°`;
  // Compass strip: labels slide so the current heading stays centred.
  const pxPerDeg = 50 / 80; // % of strip width per degree — ±75° fits the strip
  let strip = '';
  for (const [label, deg] of COMPASS_POINTS) {
    let d = deg - hdg;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    if (Math.abs(d) > 75) continue;
    const x = 50 + d * pxPerDeg;
    const major = label.length <= 1;
    strip += `<span style="left:${x}%;${major ? 'font-weight:700;color:#fff;' : ''}">${label}</span>`;
  }
  hud.compass.innerHTML = strip;
  hud.thr.style.width = `${Math.round(state.throttle * 100)}%`;
  hud.fuel.style.width = `${Math.round(state.fuel)}%`;
  hud.fuel.className = state.fuel < 25 ? 'bar-fill low' : 'bar-fill';
  hud.dmg.style.width = `${Math.round(state.damage)}%`;
  hud.rings.textContent = `RINGS ${mission.ringIndex} / 6`;
  hud.score.textContent = `${mission.score} PTS`;
  hud.time.textContent =
    mission.phase === 'flying' ? formatTime(now - mission.startTime) : '--:--';
  hud.view.textContent = viewMode === 'cockpit' ? 'COCKPIT' : 'CHASE';
  if (mission.message && now < mission.messageUntil) {
    hud.msg.textContent = mission.message;
    hud.msg.style.opacity = '1';
  } else {
    hud.msg.style.opacity = '0';
  }
  // Warnings, highest priority first.
  let warn = '';
  if (state.fuel <= 0) warn = 'ENGINE OUT — GLIDE AND LAND';
  else if (state.fuel < 25) warn = 'LOW FUEL';
  else if (state.outOfBounds) warn = 'TURN BACK — LEAVING THE VALLEY';
  hud.warn.textContent = warn;
  hud.warn.style.opacity = warn ? '1' : '0';
  // Big centre banner for the end of a sortie.
  const bannerText =
    mission.phase === 'crashed'
      ? 'CRASHED'
      : mission.phase === 'complete'
        ? 'SORTIE COMPLETE'
        : mission.phase === 'landed'
          ? 'LANDED'
          : '';
  hud.banner.textContent = bannerText;
  hud.banner.className = bannerText ? `banner ${mission.phase}` : 'banner';
  if (hud.attitude) drawAttitude(hud.attitude, state.pitch, state.bank);
}

export function showMenu(hud, show) {
  hud.menu.style.display = show ? 'flex' : 'none';
  hud.help.style.display = show ? 'none' : 'block';
}
