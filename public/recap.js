// סיכום הערב: תמונה לשיתוף (וואטסאפ / סטורי) שמצוירת בטלפון
(function () {
  const W = 1080, H = 1350;
  const FONT = () => getComputedStyle(document.body).fontFamily || 'sans-serif';

  const loadSvg = svg => new Promise(res => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });

  function wrap(ctx, text, maxW) {
    const words = text.split(/\s+/), lines = [];
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  async function draw(night, games) {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const f = FONT();
    // רקע
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#2a0f5c'); bg.addColorStop(0.55, '#5b1d8f'); bg.addColorStop(1, '#ff3d6e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const colors = ['#ffd84a', '#3ee0c8', '#ff9ed8', '#5aa9ff', '#ff9f1c'];
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = colors[i % colors.length]; ctx.globalAlpha = 0.25 + Math.random() * 0.35;
      ctx.beginPath(); ctx.arc(Math.random() * W, Math.random() * H, 4 + Math.random() * 9, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = '#fff';
    ctx.font = `800 84px ${f}`;
    ctx.fillText('🔥 ערב קומזיץ', W / 2, 120);
    ctx.font = `500 36px ${f}`;
    ctx.fillStyle = '#e6dcff';
    const d = new Date(night.startedAt || Date.now());
    ctx.fillText(`${d.toLocaleDateString('he-IL')} · ${night.games.length} משחקים · ${night.board.length} שחקנים`, W / 2, 175);

    // אלוף הערב
    let y = 215;
    if (night.champion) {
      const img = await loadSvg(avatarSvg(night.champion.avatar, 260));
      if (img) ctx.drawImage(img, W / 2 - 130, y, 260, 276);
      y += 320;
      ctx.fillStyle = '#ffd84a';
      ctx.font = `800 62px ${f}`;
      ctx.fillText(`👑 ${night.champion.name}`, W / 2, y);
      ctx.fillStyle = '#fff';
      ctx.font = `500 34px ${f}`;
      y += 52;
      const w = night.champion.wins === 1 ? 'ניצחון אחד' : `${night.champion.wins} ניצחונות`;
      ctx.fillText(`אלוף/ת הערב · ${w} · ${night.champion.points.toLocaleString('he-IL')} נקודות`, W / 2, y);
    }

    // 🤖 הערב במשפט (סיכום של ה-AI)
    if (night.summary) {
      y += 40;
      ctx.font = `600 31px ${f}`;
      const lines = wrap(ctx, night.summary, W - 250).slice(0, 4);
      const bh = lines.length * 42 + 78;
      ctx.fillStyle = 'rgba(20,8,45,.55)';
      roundRect(ctx, 90, y, W - 180, bh, 28); ctx.fill();
      ctx.fillStyle = '#ffd84a'; ctx.font = `800 30px ${f}`;
      ctx.fillText('🤖 הערב במשפט', W / 2, y + 44);
      ctx.fillStyle = '#fff'; ctx.font = `600 31px ${f}`;
      lines.forEach((ln, i) => ctx.fillText(ln, W / 2, y + 90 + i * 42));
      y += bh + 10;
    }

    // המשחקים
    y += 70;
    ctx.textAlign = 'right';
    const list = night.games.slice(night.summary ? -3 : -5);
    for (const gm of list) {
      const meta = games.find(x => x.id === gm.gameId) || { emoji: '🎲', name: '' };
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      roundRect(ctx, 90, y - 46, W - 180, 64, 22); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `700 36px ${f}`;
      ctx.fillText(`${meta.emoji} ${meta.name}`, W - 120, y);
      if (gm.winner) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffd84a'; ctx.font = `700 34px ${f}`;
        const names = gm.winners && gm.winners.length > 1 ? gm.winners.join(' + ') : gm.winner.name;
        ctx.fillText(`🏆 ${names.length > 22 ? names.slice(0, 21) + '…' : names}`, 170, y);
        const a = await loadSvg(avatarSvg(gm.winner.avatar, 50));
        if (a) ctx.drawImage(a, 108, y - 42, 50, 54);
        ctx.textAlign = 'right';
      }
      y += 78;
    }

    // הרגעים של הערב
    if (night.highlights.length) {
      y += 20;
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = `800 44px ${f}`;
      ctx.fillText('😂 הרגעים של הערב', W / 2, y);
      y += 30;
      ctx.font = `600 32px ${f}`;
      for (const h of night.highlights.slice(0, night.summary ? 2 : 3)) {
        const lines = wrap(ctx, h.text, W - 260).slice(0, 3);
        const bh = lines.length * 42 + 34;
        if (y + bh > H - 90) break;
        ctx.fillStyle = '#fff';
        roundRect(ctx, 100, y, W - 200, bh, 26); ctx.fill();
        ctx.fillStyle = '#1b1035';
        lines.forEach((ln, i) => ctx.fillText(ln, W / 2, y + 52 + i * 42));
        y += bh + 18;
      }
    }

    // תחתית
    ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = `600 30px ${f}`;
    ctx.fillText(`🎉 קומזיץ · משחקי מסיבה בעברית · ${location.host}`, W / 2, H - 40);
    return cv;
  }

  window.openRecap = async function () {
    const sheet = document.getElementById('recapSheet');
    const card = document.getElementById('recapCard');
    const s = window.state || (typeof state !== 'undefined' ? state : null);
    if (!s || !s.night) return;
    sheet.hidden = false;
    card.innerHTML = '<div class="big">📸 מכינים את הסיכום…</div>';
    sheet.onclick = e => { if (e.target === sheet) sheet.hidden = true; };
    const cv = await draw(s.night, s.games);
    const url = cv.toDataURL('image/png');
    card.innerHTML = `<div class="big">📸 סיכום הערב</div><img class="recap-img" src="${url}" alt="סיכום הערב">
      ${s.night.summary ? `<div class="muted" style="font-size:.9rem">🤖 ${s.night.summary.replace(/[<>&]/g, '')}</div>` : ''}
      <button id="recapShare">שיתוף 📤</button>
      <a id="recapDl" class="secondary" download="kumzitz-night.png" href="${url}" style="text-align:center;text-decoration:none;padding:12px;border-radius:16px;background:var(--card);color:#fff">שמירה לטלפון</a>
      <button class="secondary" id="recapClose">סגירה</button>`;
    document.getElementById('recapClose').onclick = () => { sheet.hidden = true; };
    document.getElementById('recapShare').onclick = () => cv.toBlob(async blob => {
      const file = new File([blob], 'kumzitz-night.png', { type: 'image/png' });
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: 'ערב קומזיץ 🔥' });
        else document.getElementById('recapDl').click();
      } catch {}
    }, 'image/png');
  };
})();
