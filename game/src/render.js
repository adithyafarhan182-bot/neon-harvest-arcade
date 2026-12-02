// Everything the eye sees: the neon field, the ships, the shards, the HUD and the
// four screens. Drawing is pure canvas 2D, no images, no fonts to load — the look
// is vector shapes and glow on a dark field.
import { FIELD, PLAYER, SHARD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = '"Arial Black", "Segoe UI", system-ui, sans-serif';
const BODY_FONT = '"Segoe UI", system-ui, sans-serif';

// A fixed starfield, so the backdrop is the same every run.
const STARS = [];
{
  let a = 1234567;
  for (let i = 0; i < 210; i += 1) {
    a = (a * 1103515245 + 12345) & 0x7fffffff;
    const x = (a % 1280) / 1280 * FIELD.width;
    a = (a * 1103515245 + 12345) & 0x7fffffff;
    const y = (a % 720) / 720 * FIELD.height;
    a = (a * 1103515245 + 12345) & 0x7fffffff;
    STARS.push({ x, y, r: 0.7 + (a % 100) / 100 * 1.6, tw: (a % 100) / 100 * Math.PI * 2 });
  }
}

// Three soft nebulae, so the field has depth instead of flat black.
const NEBULAE = [
  { x: 260, y: 150, r: 420, color: '54,245,255' },
  { x: 1050, y: 560, r: 460, color: '199,125,255' },
  { x: 900, y: 120, r: 340, color: '255,157,226' },
];

// Decorative rocks drifting behind the title screen.
const TITLE_ROCKS = [];
{
  let a = 987654;
  for (let i = 0; i < 7; i += 1) {
    a = (a * 1103515245 + 12345) & 0x7fffffff;
    TITLE_ROCKS.push({
      x: (a % 1280), y: (a % 720), r: 24 + (a % 40),
      rot: (a % 628) / 100, spin: 0.2 + (a % 10) / 40,
      vx: 12 + (a % 20), vy: 8 + (a % 16),
    });
  }
}

function hexA(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawBackground(time) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, '#070818');
    grad.addColorStop(0.55, '#0a0620');
    grad.addColorStop(1, '#04050d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const neb of NEBULAE) {
      const rg = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.r);
      rg.addColorStop(0, `rgba(${neb.color},0.10)`);
      rg.addColorStop(1, `rgba(${neb.color},0)`);
      ctx.fillStyle = rg;
      ctx.fillRect(neb.x - neb.r, neb.y - neb.r, neb.r * 2, neb.r * 2);
    }
    for (const star of STARS) {
      const a = 0.5 + 0.4 * Math.sin(time * 1.5 + star.tw);
      ctx.fillStyle = `rgba(190,220,255,${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(90,120,255,0.09)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= FIELD.width; x += 80) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, FIELD.height); ctx.stroke();
    }
    for (let y = 0; y <= FIELD.height; y += 80) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(FIELD.width, y); ctx.stroke();
    }
  }

  function drawRock(rock) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    const n = rock.verts.length;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      const r = rock.radius * rock.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,157,92,0.22)';
    ctx.fill();
    ctx.strokeStyle = rock.size === 2 ? '#ff9d5c' : rock.size === 1 ? '#ffb347' : '#ffd166';
    ctx.lineWidth = rock.size === 2 ? 3.5 : 2.5;
    ctx.shadowColor = '#ff9d5c';
    ctx.shadowBlur = 16;
    ctx.stroke();
    // A glowing core, so even a small rock reads at a glance.
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,190,120,0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2.5, rock.radius * 0.14), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawShard(shard) {
    const blink = shard.life < SHARD.blinkAt ? (Math.sin(shard.life * 14) > 0 ? 1 : 0.25) : 1;
    ctx.save();
    ctx.translate(shard.x, shard.y);
    ctx.rotate(shard.rot);
    ctx.globalAlpha = blink;
    ctx.shadowColor = '#36f5ff';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#aef7ff';
    ctx.beginPath();
    ctx.moveTo(0, -12); ctx.lineTo(8, 0); ctx.lineTo(0, 12); ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -5); ctx.lineTo(4, 0); ctx.lineTo(0, 5); ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawDrone(d) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    ctx.shadowColor = '#ff5c7a';
    ctx.shadowBlur = 14;
    ctx.fillStyle = 'rgba(255,92,122,0.25)';
    ctx.strokeStyle = '#ff5c7a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(16, 0); ctx.lineTo(-11, -10); ctx.lineTo(-6, 0); ctx.lineTo(-11, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff8fa3';
    ctx.beginPath(); ctx.arc(2, 0, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawSpinner(sp) {
    const pulse = 1 + 0.25 * Math.sin(sp.pulse);
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.shadowColor = '#c77dff';
    ctx.shadowBlur = 16;
    ctx.strokeStyle = '#c77dff';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, sp.radius * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, sp.radius * 0.45, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + sp.pulse * 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * sp.radius * 0.55, Math.sin(a) * sp.radius * 0.55);
      ctx.lineTo(Math.cos(a) * sp.radius * 0.95, Math.sin(a) * sp.radius * 0.95);
      ctx.stroke();
    }
    ctx.fillStyle = '#e0aaff';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawPowerup(pu) {
    const colors = { shield: '#7df9ff', magnet: '#ff9de2', rapid: '#7dff9e' };
    const labels = { shield: 'S', magnet: 'M', rapid: 'R' };
    const color = colors[pu.kind];
    const bob = Math.sin(pu.life * 5) * 2;
    ctx.save();
    ctx.translate(pu.x, pu.y + bob);
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = 'rgba(4,8,20,0.9)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[pu.kind], 0, 1);
    ctx.restore();
  }

  function drawPlayer(p, time) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const blink = p.invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
    ctx.globalAlpha = blink ? 0.35 : 1;
    // Engine flame when thrusting.
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > 60) {
      ctx.rotate(p.angle);
      const flame = 14 + Math.sin(time * 30) * 5 + speed * 0.02;
      ctx.fillStyle = '#ff9d5c';
      ctx.shadowColor = '#ff9d5c';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(-12, -5); ctx.lineTo(-12 - flame, 0); ctx.lineTo(-12, 5);
      ctx.closePath(); ctx.fill();
      ctx.rotate(-p.angle);
    }
    ctx.rotate(p.angle);
    ctx.shadowColor = '#36f5ff';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#d9fbff';
    ctx.strokeStyle = '#36f5ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(-13, -12); ctx.lineTo(-7, 0); ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0a2a33';
    ctx.beginPath(); ctx.arc(4, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (p.shield > 0) {
      ctx.save();
      ctx.strokeStyle = hexA('#7df9ff', 0.7 + 0.3 * Math.sin(time * 6));
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#7df9ff';
      ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(p.x, p.y, 26, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (p.magnet > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,157,226,0.35)';
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, SHARD.magnetRadius, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  function drawHud(s) {
    // Top bar: wave left, score centre, lives right.
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#8f9bb3';
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('WAVE', 28, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(String(s.wave).padStart(2, '0'), 28, 62);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#8f9bb3';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText('SCORE', FIELD.width / 2, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 34px ${FONT}`;
    ctx.shadowColor = '#36f5ff';
    ctx.shadowBlur = 10;
    ctx.fillText(String(s.score).padStart(6, '0'), FIELD.width / 2, 66);
    ctx.shadowBlur = 0;

    // Chain meter under the score.
    if (s.chain > 0) {
      const w = 150;
      const x = FIELD.width / 2 - w / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x, 76, w, 6);
      ctx.fillStyle = s.chain >= 10 ? '#ffea00' : '#36f5ff';
      ctx.fillRect(x, 76, w * (s.chainTimer / SHARD.chainWindow), 6);
      ctx.fillStyle = s.chain >= 10 ? '#ffea00' : '#7df9ff';
      ctx.font = `700 15px ${FONT}`;
      ctx.fillText(`CHAIN x${s.chain}`, FIELD.width / 2, 104);
    }

    // Lives: little ships in the corner.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8f9bb3';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText('SHIPS', FIELD.width - 28, 34);
    for (let i = 0; i < s.lives; i += 1) {
      const x = FIELD.width - 40 - i * 30;
      ctx.save();
      ctx.translate(x, 56);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#36f5ff';
      ctx.beginPath();
      ctx.moveTo(11, 0); ctx.lineTo(-8, -7); ctx.lineTo(-4, 0); ctx.lineTo(-8, 7);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // Dash cooldown, bottom left; shards harvested, bottom right.
    const dashFrac = 1 - s.player.dashCooldown / PLAYER.dashCooldown;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8f9bb3';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText(s.player.dashCooldown <= 0 ? 'DASH READY  [SPACE]' : 'DASH', 28, FIELD.height - 44);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(28, FIELD.height - 36, 120, 6);
    ctx.fillStyle = '#36f5ff';
    ctx.fillRect(28, FIELD.height - 36, 120 * Math.max(0, dashFrac), 6);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8f9bb3';
    ctx.fillText(`SHARDS ${s.shardsCollected}`, FIELD.width - 28, FIELD.height - 44);
    ctx.fillStyle = '#7df9ff';
    ctx.font = `700 13px ${FONT}`;
    const active = [];
    if (s.player.shield > 0) active.push(`SHIELD ${Math.ceil(s.player.shield)}s`);
    if (s.player.magnet > 0) active.push(`MAGNET ${Math.ceil(s.player.magnet)}s`);
    if (s.player.rapid > 0) active.push(`RAPID ${Math.ceil(s.player.rapid)}s`);
    if (active.length > 0) ctx.fillText(active.join('   '), FIELD.width - 28, FIELD.height - 66);

    // Wave-clear banner.
    if (s.waveState === 'clear') {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffea00';
      ctx.font = `700 40px ${FONT}`;
      ctx.shadowColor = '#ffea00';
      ctx.shadowBlur = 18;
      ctx.fillText(`WAVE ${s.wave} CLEAR`, FIELD.width / 2, FIELD.height / 2 - 90);
      ctx.shadowBlur = 0;
    }
    // Hit flash.
    if (s.flash > 0) {
      ctx.fillStyle = `rgba(255,40,70,${(s.flash * 0.28).toFixed(3)})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  function drawTitle(time, best) {
    for (const rock of TITLE_ROCKS) {
      const x = ((rock.x + rock.vx * time) % (FIELD.width + 120) + FIELD.width + 120) % (FIELD.width + 120) - 60;
      const y = ((rock.y + rock.vy * time) % (FIELD.height + 120) + FIELD.height + 120) % (FIELD.height + 120) - 60;
      drawRock({ ...rock, x, y, rot: rock.rot + rock.spin * time, verts: [1, 0.85, 1.05, 0.8, 1, 0.9, 1.08, 0.82, 1] });
    }
    ctx.fillStyle = 'rgba(4,5,13,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#36f5ff';
    ctx.font = `700 84px ${FONT}`;
    ctx.shadowColor = '#36f5ff';
    ctx.shadowBlur = 28;
    ctx.fillText('NEON', FIELD.width / 2, 250);
    ctx.fillStyle = '#ff9de2';
    ctx.shadowColor = '#ff9de2';
    ctx.fillText('HARVEST', FIELD.width / 2, 340);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e8ecf5';
    ctx.font = `400 21px ${BODY_FONT}`;
    ctx.fillText('Shatter the rocks. Harvest the shards. Don’t let the chain die.', FIELD.width / 2, 392);
    ctx.fillStyle = '#8f9bb3';
    ctx.font = `400 18px ${BODY_FONT}`;
    ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      HOLD CLICK — fire      SPACE — dash', FIELD.width / 2, 448);
    ctx.fillText('Shards grabbed beside a hazard pay DOUBLE  ·  5 shards in 3 s pays GREED RUSH +250', FIELD.width / 2, 478);
    ctx.fillStyle = '#ffea00';
    ctx.font = `700 24px ${FONT}`;
    const pulse = 0.65 + 0.35 * Math.sin(time * 4);
    ctx.globalAlpha = pulse;
    ctx.fillText('CLICK OR PRESS ENTER TO FLY', FIELD.width / 2, 556);
    ctx.globalAlpha = 1;
    if (best > 0) {
      ctx.fillStyle = '#8f9bb3';
      ctx.font = `700 18px ${FONT}`;
      ctx.fillText(`BEST  ${String(best).padStart(6, '0')}`, FIELD.width / 2, 606);
    }
  }

  function drawOver(s, best) {
    ctx.fillStyle = 'rgba(4,5,13,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5c7a';
    ctx.font = `700 64px ${FONT}`;
    ctx.shadowColor = '#ff5c7a';
    ctx.shadowBlur = 24;
    ctx.fillText('GAME OVER', FIELD.width / 2, 218);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#8f9bb3';
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText('FINAL SCORE', FIELD.width / 2, 282);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 56px ${FONT}`;
    ctx.shadowColor = '#36f5ff';
    ctx.shadowBlur = 14;
    ctx.fillText(String(s.score).padStart(6, '0'), FIELD.width / 2, 344);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e8ecf5';
    ctx.font = `400 20px ${BODY_FONT}`;
    ctx.fillText(`Wave ${s.wave}   ·   Best chain x${s.bestChain}   ·   ${s.shardsCollected} shards harvested   ·   ${s.rocksBroken} rocks shattered`, FIELD.width / 2, 402);
    if (s.score >= best && s.score > 0) {
      ctx.fillStyle = '#ffea00';
      ctx.font = `700 22px ${FONT}`;
      ctx.fillText('NEW BEST!', FIELD.width / 2, 446);
    }
    ctx.fillStyle = '#8f9bb3';
    ctx.font = `400 18px ${BODY_FONT}`;
    ctx.fillText('PRESS R TO FLY AGAIN', FIELD.width / 2, 510);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4,5,13,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 48px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10);
    ctx.fillStyle = '#8f9bb3';
    ctx.font = `400 18px ${BODY_FONT}`;
    ctx.fillText('Press P to resume', FIELD.width / 2, FIELD.height / 2 + 32);
  }

  function draw(state, screen, best, time) {
    ctx.save();
    if (state.shake > 0) {
      const m = state.shake * 22;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }
    drawBackground(time);
    if (screen === SCREEN_TITLE) {
      drawTitle(time, best);
      ctx.restore();
      return;
    }
    for (const rock of state.rocks) drawRock(rock);
    for (const sp of state.spinners) drawSpinner(sp);
    for (const d of state.drones) drawDrone(d);
    for (const pu of state.powerups) drawPowerup(pu);
    for (const shard of state.shards) drawShard(shard);
    ctx.save();
    ctx.strokeStyle = '#d9fbff';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#36f5ff';
    ctx.shadowBlur = 8;
    for (const b of state.bullets) {
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
    if (state.player.alive) drawPlayer(state.player, time);
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const t of state.texts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life));
      ctx.fillStyle = t.color;
      ctx.font = `700 ${t.size}px ${FONT}`;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
    drawHud(state);
    if (screen === SCREEN_OVER) drawOver(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    ctx.restore();
  }

  return { draw };
}
