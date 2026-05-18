(() => {
  const form = document.getElementById("drone-form");
  const out = document.getElementById("output");
  const statusLine = document.getElementById("status-line");
  const badge = document.getElementById("badge");
  const submitBtn = document.getElementById("submit-btn");
  const resetBtn = document.getElementById("reset-btn");
  const panel = document.getElementById("result-panel");

  const ilSelect = document.getElementById("il-select");
  const ilceSelect = document.getElementById("ilce-select");
  const mahalleSelect = document.getElementById("mahalle-select");

  const renderModeSelect = document.getElementById("render-mode");
  const droneDistanceSelect = document.getElementById("drone-distance");
  const cameraScenarioSelect = document.getElementById("camera-scenario");
  const durationSelect = document.getElementById("duration-seconds");
  const durationHint = document.getElementById("duration-hint");
  const voiceoverText = document.getElementById("voiceover-text");
  const voiceSelect = document.getElementById("voice-select");
  const sampleTextBtn = document.getElementById("sample-text-btn");
  const videoTitle = document.getElementById("video-title");
  const videoAdaParsel = document.getElementById("video-ada-parsel");
  const videoLocation = document.getElementById("video-location");
  const videoTags = document.getElementById("video-tags");
  const outputFolder  = document.getElementById("output-folder");
  const browseBtn     = document.getElementById("browse-btn");
  const logoInput     = document.getElementById("logo-input");
  const logoPickLabel = document.getElementById("logo-pick-label");
  const logoClearBtn  = document.getElementById("logo-clear-btn");
  const logoFilename  = document.getElementById("logo-filename");
  const logoSizeSelect = document.getElementById("logo-size");
  const parcelSummary = document.getElementById("parcel-summary");
  const parcelSummaryText = document.getElementById("parcel-summary-text");
  const voiceoverCount = document.getElementById("voiceover-count");
  const premiumHint = document.getElementById("premium-hint");
  const submitBtnLabel = submitBtn?.querySelector(".btn-label");

  const previewCanvas = document.getElementById("preview-canvas");
  const previewCtx = previewCanvas ? previewCanvas.getContext("2d") : null;

  // ── Preview canvas ──────────────────────────────────────────────────────────
  const PW = 540;   // canvas internal width  (= 1080 / 2)
  const PH = 960;   // canvas internal height (= 1920 / 2)
  const PS = 0.5;   // scale from 1080×1920 space

  // Sürükleme state'i
  let overlayOffsets  = { badge: {x:0,y:0}, tags: {x:0,y:0}, card: {x:0,y:0} };
  let overlayHitBoxes = {};
  let dragState       = null;   // { key, startMouse, startOffset }
  let hoverTarget     = null;

  // Logo state
  let logoDataUrl = null;
  let logoImg     = null;
  const LOGO_CANVAS_SIZES = { small: 60, medium: 100, large: 150 };
  const LOGO_DEFAULT_POS  = { x: PW - 100 - 26, y: 30 };  // top-right varsayılan
  let logoAbsPos = { ...LOGO_DEFAULT_POS };

  // Toolbar / previewElements state
  let previewElements   = [];
  let selectedElementId = null;
  let previewDragState  = null;
  let nextElementId     = 1;

  function previewClearShadow(ctx) {
    ctx.shadowColor = "transparent";
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.shadowBlur = 0;
  }

  function previewDrawBackground(ctx) {
    const g = ctx.createLinearGradient(0, 0, PW, PH);
    g.addColorStop(0.00, "#2d3a28");
    g.addColorStop(0.35, "#1e2c1a");
    g.addColorStop(0.70, "#182218");
    g.addColorStop(1.00, "#0f1a0f");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PW, PH);

    const fields = [
      { x: 160, y: 380, rx: 140, ry: 80,  r: 0.3,  a: 0.20 },
      { x: 380, y: 620, rx: 110, ry: 65,  r: -0.2, a: 0.15 },
      { x: 90,  y: 700, rx: 160, ry: 90,  r: 0.5,  a: 0.12 },
      { x: 420, y: 350, rx: 90,  ry: 120, r: 0.8,  a: 0.18 },
    ];
    for (const f of fields) {
      ctx.fillStyle = `rgba(110,130,80,${f.a})`;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y, f.rx, f.ry, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.strokeStyle = "rgba(190,170,130,0.25)";
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(0, 590); ctx.lineTo(PW, 548); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(130, 0); ctx.lineTo(190, PH); ctx.stroke();
    ctx.restore();

    // Parsel vurgulama
    ctx.fillStyle = "rgba(255,50,50,0.28)";
    ctx.strokeStyle = "rgba(255,215,0,0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(210, 430, 120, 85);
    ctx.fill();
    ctx.stroke();
  }

  function updateParcelSummary() {
    if (!parcelSummary || !parcelSummaryText) return;

    const il = getSelectedText(ilSelect);
    const ilce = getSelectedText(ilceSelect);
    const mahalle = getSelectedText(mahalleSelect);
    const ada = document.getElementById("ada")?.value?.trim() || "";
    const parsel = document.getElementById("parsel")?.value?.trim() || "";

    const locParts = [il, ilce, mahalle].filter(Boolean);
    const hasParcel = locParts.length >= 3 && ada && parsel;

    if (!hasParcel) {
      parcelSummary.hidden = true;
      return;
    }

    parcelSummaryText.textContent = `${locParts.join(" / ")} · Ada ${ada} / Parsel ${parsel}`;
    parcelSummary.hidden = false;
  }

  function updateVoiceoverCount() {
    if (!voiceoverCount || !voiceoverText) return;
    const len = voiceoverText.value.length;
    const max = voiceoverText.maxLength || 700;
    voiceoverCount.textContent = `${len} / ${max}`;
    voiceoverCount.classList.toggle("near-limit", len > max * 0.9);
  }

  function updatePremiumHint() {
    if (!premiumHint || !renderModeSelect) return;
    const isPremium = renderModeSelect.value === "Premium3D";
    premiumHint.hidden = !isPremium;
  }

  function getPreviewValues() {
    const title = videoTitle?.value?.trim() || "";
    const plotLine = videoAdaParsel?.value?.trim() || "";
    const locRaw = videoLocation?.value?.trim() || "";
    const locationLine = locRaw ? "📍 " + locRaw : "";

    const tagsRaw = videoTags?.value?.trim() || "";
    const tags = tagsRaw
      ? tagsRaw.split(",").map(t => t.trim()).filter(Boolean).slice(0, 4)
      : [];

    return { title, plotLine, locationLine, locRaw, tags };
  }

  function previewRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function drawHighlight(ctx, x, y, w, h, r) {
    ctx.strokeStyle = "rgba(61,214,198,0.90)";
    ctx.lineWidth = 2;
    previewRoundRect(ctx, x - 4, y - 4, w + 8, h + 8, r + 4);
    ctx.stroke();
  }

  function renderPreview() {
    if (!previewCtx) return;
    const ctx = previewCtx;
    const { title, plotLine, locationLine, locRaw, tags } = getPreviewValues();
    const off    = overlayOffsets;
    const active = dragState ? dragState.key : hoverTarget;

    previewDrawBackground(ctx);

    // ── Konum rozeti (üst orta) — yalnızca kullanıcı konum girdiyse ──
    if (locRaw) {
      const badgeFontSz = Math.round(36 * PS);
      ctx.font = `700 ${badgeFontSz}px Arial, sans-serif`;
      const badgeLabel = "📍  " + locRaw;
      const badgeTxtW  = ctx.measureText(badgeLabel).width;
      const bPadH = Math.round(44 * PS);
      const bPadV = Math.round(18 * PS);
      const bW = badgeTxtW + bPadH * 2;
      const bH = badgeFontSz + bPadV * 2;
      const bX = (PW - bW) / 2 + off.badge.x;
      const bY = Math.round(60 * PS) + off.badge.y;

      ctx.fillStyle = "rgba(255,255,255,0.93)";
      previewRoundRect(ctx, bX, bY, bW, bH, bH / 2);
      ctx.fill();
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#111827";
      previewClearShadow(ctx);
      ctx.fillText(badgeLabel, bX + bPadH, bY + bH / 2);

      overlayHitBoxes.badge = { x: bX, y: bY, w: bW, h: bH };
      if (active === "badge") drawHighlight(ctx, bX, bY, bW, bH, bH / 2);
    } else {
      delete overlayHitBoxes.badge;
    }

    // ── Özellik etiketleri (sol dikey) ──
    if (tags.length > 0) {
      const tagFontSz = Math.round(32 * PS);
      const tPadH    = Math.round(40 * PS);
      const tPadV    = Math.round(18 * PS);
      const tH       = tagFontSz + tPadV * 2;
      const tGap     = Math.round(22 * PS);
      const tX       = Math.round(52 * PS) + off.tags.x;
      const tagColors = [
        "rgba(124,58,237,0.90)", "rgba(219,39,119,0.90)",
        "rgba(234,88,12,0.90)",  "rgba(5,150,105,0.90)",
      ];
      ctx.font = `600 ${tagFontSz}px Arial, sans-serif`;
      const totalH   = tags.length * tH + (tags.length - 1) * tGap;
      const tagsTopY = (PH - totalH) / 2 + off.tags.y;
      let tY = tagsTopY;
      let maxTW = 0;

      for (let i = 0; i < tags.length; i++) {
        const tW = ctx.measureText(tags[i]).width + tPadH * 2;
        if (tW > maxTW) maxTW = tW;
        ctx.fillStyle = tagColors[i % 4];
        previewRoundRect(ctx, tX, tY, tW, tH, tH / 2);
        ctx.fill();
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "white";
        ctx.fillText(tags[i], tX + tPadH, tY + tH / 2);
        tY += tH + tGap;
      }

      overlayHitBoxes.tags = { x: tX, y: tagsTopY, w: maxTW, h: totalH };
      if (active === "tags") drawHighlight(ctx, tX, tagsTopY, maxTW, totalH, tH / 2);
    } else {
      delete overlayHitBoxes.tags;
    }

    // ── Alt kart — yalnızca başlık / ada-parsel / konum girildiyse ──
    const hasCard = !!(title || plotLine || locationLine);
    if (hasCard) {
      const cPadH   = Math.round(52 * PS);
      const cPadB   = Math.round(64 * PS);
      const cIPadH  = Math.round(48 * PS);
      const cIPadV  = Math.round(38 * PS);
      const lineH   = Math.round(4 * PS);
      const lineBot = Math.round(26 * PS);
      const itemGap = Math.round(14 * PS);
      const tSzTitle = Math.round(56 * PS);
      const tSzPlot  = Math.round(46 * PS);
      const tSzLoc   = Math.round(32 * PS);

      let contentH = lineH + lineBot;
      if (title) contentH += tSzTitle * 1.15 + itemGap;
      if (plotLine) contentH += tSzPlot * 1.15 + itemGap;
      if (locationLine) contentH += tSzLoc * 1.3;

      const cH = contentH + cIPadV * 2;
      const cW = PW - cPadH * 2;
      const cX = cPadH + off.card.x;
      const cY = PH - cPadB - cH + off.card.y;

      ctx.fillStyle = "rgba(7,11,20,0.74)";
      previewRoundRect(ctx, cX, cY, cW, cH, Math.round(26 * PS));
      ctx.fill();
      ctx.strokeStyle = "rgba(255,215,0,0.22)";
      ctx.lineWidth = 1;
      ctx.stroke();

      const lineGrad = ctx.createLinearGradient(cX + cIPadH, 0, cX + cW - cIPadH, 0);
      lineGrad.addColorStop(0, "#FFD700");
      lineGrad.addColorStop(1, "#FF8C00");
      ctx.fillStyle = lineGrad;
      ctx.fillRect(cX + cIPadH, cY + cIPadV, cW - cIPadH * 2, lineH);

      let ty = cY + cIPadV + lineH + lineBot;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";

      if (title) {
        ctx.font = `700 ${tSzTitle}px Arial, sans-serif`;
        ctx.fillStyle = "white";
        ctx.shadowColor = "rgba(0,0,0,0.5)";
        ctx.shadowBlur = 4;
        ctx.fillText(title, cX + cIPadH, ty, cW - cIPadH * 2);
        ty += Math.round(tSzTitle * 1.15) + itemGap;
      }

      if (plotLine) {
        ctx.font = `600 ${tSzPlot}px Arial, sans-serif`;
        ctx.fillStyle = "#FFD700";
        ctx.shadowBlur = 3;
        ctx.fillText(plotLine, cX + cIPadH, ty, cW - cIPadH * 2);
        ty += Math.round(tSzPlot * 1.15) + itemGap;
      }

      if (locationLine) {
        ctx.font = `${tSzLoc}px Arial, sans-serif`;
        ctx.fillStyle = "rgba(255,255,255,0.82)";
        ctx.shadowBlur = 2;
        ctx.fillText(locationLine, cX + cIPadH, ty, cW - cIPadH * 2);
      }
      previewClearShadow(ctx);

      overlayHitBoxes.card = { x: cX, y: cY, w: cW, h: cH };
      if (active === "card") drawHighlight(ctx, cX, cY, cW, cH, Math.round(26 * PS));
    } else {
      delete overlayHitBoxes.card;
    }

    // ── Logo ──
    if (logoImg) {
      const lW = LOGO_CANVAS_SIZES[logoSizeSelect?.value || "medium"];
      const lH = Math.round(lW * (logoImg.naturalHeight / logoImg.naturalWidth));
      ctx.globalAlpha = 1;
      ctx.drawImage(logoImg, logoAbsPos.x, logoAbsPos.y, lW, lH);
      overlayHitBoxes.logo = { x: logoAbsPos.x, y: logoAbsPos.y, w: lW, h: lH };
      if (active === "logo") drawHighlight(ctx, logoAbsPos.x, logoAbsPos.y, lW, lH, 8);
    } else {
      delete overlayHitBoxes.logo;
    }

    // ── Toolbar'dan eklenen öğeler ──
    drawPreviewElements(ctx);
  }

  // ── Canvas sürükleme ────────────────────────────────────────────────────────
  function getCanvasCoords(e) {
    const rect = previewCanvas.getBoundingClientRect();
    return {
      cx: (e.clientX - rect.left) * (PW / rect.width),
      cy: (e.clientY - rect.top)  * (PH / rect.height),
    };
  }

  function hitTest(cx, cy) {
    for (const [key, box] of Object.entries(overlayHitBoxes)) {
      if (box && cx >= box.x && cx <= box.x + box.w && cy >= box.y && cy <= box.y + box.h)
        return key;
    }
    return null;
  }

  // ── Toolbar öğeleri (previewElements) ──────────────────────────────────────

  const ELEMENT_DEFAULTS = {
    'title':      { label: 'Başlık',          width: 420, height: 70,  fontSize: 28, fontWeight: '700', color: '#ffffff',               background: 'rgba(0,0,0,0.55)' },
    'ada-parsel': { label: 'Ada/Parsel',       width: 380, height: 60,  fontSize: 23, fontWeight: '600', color: '#FFD700',               background: 'rgba(0,0,0,0.55)' },
    'location':   { label: 'Konum',            width: 380, height: 50,  fontSize: 18, fontWeight: '400', color: 'rgba(255,255,255,0.85)', background: 'rgba(0,0,0,0.45)' },
    'tag':        { label: 'Özellik Etiketi',  width: 180, height: 44,  fontSize: 16, fontWeight: '600', color: 'white',                 background: 'rgba(124,58,237,0.90)' },
    'logo':       { label: 'Logo',             width: 200, height: 200 },
    'cta':        { label: 'CTA/İletişim',     width: 440, height: 54,  fontSize: 18, fontWeight: '600', color: 'white',                 background: 'rgba(61,214,198,0.85)' },
    'freetext':   { label: 'Boş Metin',        width: 300, height: 50,  fontSize: 20, fontWeight: '400', color: 'white',                 background: 'rgba(0,0,0,0.50)' },
  };

  function getDefaultText(type) {
    switch (type) {
      case 'title': return videoTitle?.value?.trim() || 'Başlık';
      case 'ada-parsel': return videoAdaParsel?.value?.trim() || 'ADA / PARSEL';
      case 'location': {
        const raw = videoLocation?.value?.trim() || '';
        return raw ? '📍 ' + raw : 'Konum';
      }
      case 'tag':      return 'Yeni Etiket';
      case 'cta':      return '📞 Bilgi için ara';
      case 'freetext': return 'Metin yazın…';
      default:         return type;
    }
  }

  function createElement(type, videoX, videoY) {
    const def = ELEMENT_DEFAULTS[type] || { label: type, width: 200, height: 50, fontSize: 20, fontWeight: '400', color: 'white', background: 'rgba(0,0,0,0.5)' };
    const id  = 'el_' + (nextElementId++);
    if (type === 'logo') {
      return { id, type: 'logo', label: def.label, x: videoX, y: videoY, width: def.width, height: def.height, visible: true };
    }
    return {
      id, type: 'text', label: def.label,
      text: getDefaultText(type),
      x: videoX, y: videoY,
      width: def.width, height: def.height,
      fontSize: def.fontSize, fontWeight: def.fontWeight,
      color: def.color, background: def.background,
      visible: true,
    };
  }

  function resetPreviewElements() {
    previewElements   = [];
    selectedElementId = null;
    previewDragState  = null;
  }

  function drawPreviewElements(ctx) {
    for (const el of previewElements) {
      if (!el.visible) continue;
      const x = el.x * PS, y = el.y * PS;
      const w = el.width * PS, h = el.height * PS;
      const r = Math.max(6 * PS, 4);
      ctx.save();
      if (el.type === 'text') {
        const fs  = (el.fontSize || 20) * PS;
        const pad = 8 * PS;
        ctx.fillStyle = el.background || 'rgba(0,0,0,0.55)';
        previewRoundRect(ctx, x, y, w, h, r);
        ctx.fill();
        ctx.font         = `${el.fontWeight || '400'} ${fs}px Arial, sans-serif`;
        ctx.fillStyle    = el.color || 'white';
        ctx.textAlign    = 'left';
        ctx.textBaseline = 'middle';
        previewClearShadow(ctx);
        ctx.fillText(el.text || '', x + pad, y + h / 2, w - pad * 2);
      } else if (el.type === 'logo') {
        if (logoImg) {
          ctx.drawImage(logoImg, x, y, w, h);
        } else {
          ctx.fillStyle   = 'rgba(255,255,255,0.10)';
          previewRoundRect(ctx, x, y, w, h, r);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.30)';
          ctx.lineWidth   = 1;
          ctx.stroke();
          ctx.font         = `${12 * PS}px Arial, sans-serif`;
          ctx.fillStyle    = 'rgba(255,255,255,0.45)';
          ctx.textAlign    = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('LOGO', x + w / 2, y + h / 2);
        }
      }
      if (el.id === selectedElementId) drawHighlight(ctx, x, y, w, h, r);
      ctx.restore();
    }
  }

  // ── Canvas olayları: overlay sürükleme + toolbar drop ─────────────────────

  if (previewCanvas) {
    previewCanvas.style.userSelect = "none";

    // Toolbar tool-item dragstart
    document.querySelectorAll('.tool-item').forEach(function(btn) {
      btn.addEventListener('dragstart', function(e) {
        e.dataTransfer.setData('text/plain', btn.dataset.tool);
        e.dataTransfer.effectAllowed = 'copy';
      });
    });

    // Canvas dragover / drop
    previewCanvas.addEventListener('dragover', function(e) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    });

    previewCanvas.addEventListener('drop', function(e) {
      e.preventDefault();
      const tool = e.dataTransfer.getData('text/plain');
      if (!tool) return;
      const { cx, cy } = getCanvasCoords(e);
      const el = createElement(tool, Math.round(cx / PS), Math.round(cy / PS));
      previewElements.push(el);
      selectedElementId = el.id;
      renderPreview();
    });

    previewCanvas.addEventListener("mousedown", (e) => {
      e.preventDefault();
      const { cx, cy } = getCanvasCoords(e);

      // previewElements üzerinde hit testi (son eklenen öğe önce)
      let hitEl = null;
      for (let i = previewElements.length - 1; i >= 0; i--) {
        const el = previewElements[i];
        if (!el.visible) continue;
        const ex = el.x * PS, ey = el.y * PS;
        const ew = el.width * PS, eh = el.height * PS;
        if (cx >= ex && cx <= ex + ew && cy >= ey && cy <= ey + eh) { hitEl = el; break; }
      }

      if (hitEl) {
        selectedElementId = hitEl.id;
        previewDragState  = { id: hitEl.id, startMouse: { x: cx, y: cy }, startPos: { x: hitEl.x, y: hitEl.y } };
        previewCanvas.style.cursor = "grabbing";
        renderPreview();
        return;
      }

      // Seçimi kaldır, mevcut overlay hitbox sistemine düş
      const wasSelected = !!selectedElementId;
      selectedElementId = null;

      const hit = hitTest(cx, cy);
      if (hit) {
        const startOffset = hit === "logo"
          ? { ...logoAbsPos }
          : { ...overlayOffsets[hit] };
        dragState = { key: hit, startMouse: { x: cx, y: cy }, startOffset };
        previewCanvas.style.cursor = "grabbing";
      }
      if (wasSelected || hit) renderPreview();
    });

    previewCanvas.addEventListener("mousemove", (e) => {
      const { cx, cy } = getCanvasCoords(e);

      if (previewDragState) {
        const dx = (cx - previewDragState.startMouse.x) / PS;
        const dy = (cy - previewDragState.startMouse.y) / PS;
        const el = previewElements.find(el => el.id === previewDragState.id);
        if (el) { el.x = Math.round(previewDragState.startPos.x + dx); el.y = Math.round(previewDragState.startPos.y + dy); }
        renderPreview();
        return;
      }

      if (dragState) {
        const dx = cx - dragState.startMouse.x;
        const dy = cy - dragState.startMouse.y;
        if (dragState.key === "logo") {
          logoAbsPos = { x: dragState.startOffset.x + dx, y: dragState.startOffset.y + dy };
        } else {
          overlayOffsets[dragState.key] = { x: dragState.startOffset.x + dx, y: dragState.startOffset.y + dy };
        }
        renderPreview();
        return;
      }

      // Hover tespiti
      let inEl = false;
      for (let i = previewElements.length - 1; i >= 0; i--) {
        const el = previewElements[i];
        if (!el.visible) continue;
        if (cx >= el.x * PS && cx <= (el.x + el.width) * PS &&
            cy >= el.y * PS && cy <= (el.y + el.height) * PS) { inEl = true; break; }
      }
      if (inEl) {
        previewCanvas.style.cursor = "grab";
      } else {
        const prev = hoverTarget;
        hoverTarget = hitTest(cx, cy);
        previewCanvas.style.cursor = hoverTarget ? "grab" : "default";
        if (hoverTarget !== prev) renderPreview();
      }
    });

    previewCanvas.addEventListener("mouseup", () => {
      previewDragState = null;
      dragState = null;
      previewCanvas.style.cursor = hoverTarget ? "grab" : "default";
    });

    previewCanvas.addEventListener("mouseleave", () => {
      previewDragState = null;
      if (dragState) dragState = null;
      hoverTarget = null;
      previewCanvas.style.cursor = "default";
      renderPreview();
    });
  }

  const resetPositionsBtn = document.getElementById("reset-positions-btn");
  if (resetPositionsBtn) {
    resetPositionsBtn.addEventListener("click", () => {
      overlayOffsets  = { badge: {x:0,y:0}, tags: {x:0,y:0}, card: {x:0,y:0} };
      logoAbsPos = { ...LOGO_DEFAULT_POS };
      overlayHitBoxes = {};
      dragState = null;
      hoverTarget = null;
      resetPreviewElements();
      renderPreview();
    });
  }

  // Klavye: Delete / Backspace ile seçili previewElement sil
  document.addEventListener('keydown', function(e) {
    if (e.key !== 'Delete' && e.key !== 'Backspace') return;
    if (!selectedElementId) return;
    const tag = document.activeElement ? document.activeElement.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const idx = previewElements.findIndex(el => el.id === selectedElementId);
    if (idx !== -1) { previewElements.splice(idx, 1); selectedElementId = null; renderPreview(); }
  });

  // ── Logo dosya seçimi ──────────────────────────────────────────────────────
  function clearLogo() {
    logoDataUrl = null;
    logoImg     = null;
    if (logoInput)     logoInput.value = "";
    if (logoClearBtn)  logoClearBtn.hidden = true;
    if (logoFilename)  logoFilename.textContent = "Henüz seçilmedi";
    delete overlayHitBoxes.logo;
    renderPreview();
  }

  if (logoInput) {
    logoInput.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          logoDataUrl = ev.target.result;
          logoImg     = img;
          if (logoClearBtn)  logoClearBtn.hidden = false;
          if (logoFilename)  logoFilename.textContent = file.name;
          renderPreview();
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  if (logoClearBtn)  logoClearBtn.addEventListener("click", clearLogo);
  if (logoSizeSelect) logoSizeSelect.addEventListener("change", renderPreview);
  // ───────────────────────────────────────────────────────────────────────────
  // ───────────────────────────────────────────────────────────────────────────

  // Preview'u tetikleyen alanlar
  const previewTriggers = [
    videoTitle, videoAdaParsel, videoLocation, videoTags,
    ilSelect, ilceSelect, mahalleSelect,
    document.getElementById("ada"), document.getElementById("parsel"),
  ];
  for (const el of previewTriggers) {
    if (el) {
      el.addEventListener("input", () => { renderPreview(); updateParcelSummary(); });
      el.addEventListener("change", () => { renderPreview(); updateParcelSummary(); });
    }
  }

  if (voiceoverText) {
    voiceoverText.addEventListener("input", updateVoiceoverCount);
    updateVoiceoverCount();
  }

  if (renderModeSelect) {
    renderModeSelect.addEventListener("change", updatePremiumHint);
    updatePremiumHint();
  }

  renderPreview();
  updateParcelSummary();
  // ───────────────────────────────────────────────────────────────────────────

  function setRunning(running) {
    submitBtn.disabled = running;
    resetBtn.disabled = running;

    ilSelect.disabled = running;
    ilceSelect.disabled = running || !ilSelect.value;
    mahalleSelect.disabled = running || !ilceSelect.value;

    if (renderModeSelect) {
      renderModeSelect.disabled = running;
    }

    if (droneDistanceSelect) {
      droneDistanceSelect.disabled = running;
    }

    if (cameraScenarioSelect) {
      cameraScenarioSelect.disabled = running;
    }

    if (durationSelect) {
      durationSelect.disabled = running;
    }

    if (voiceoverText) {
      voiceoverText.disabled = running;
    }

    if (voiceSelect) {
      voiceSelect.disabled = running;
    }

    if (sampleTextBtn) {
      sampleTextBtn.disabled = running;
    }

    if (videoTitle) videoTitle.disabled = running;
    if (videoAdaParsel) videoAdaParsel.disabled = running;
    if (videoLocation) videoLocation.disabled = running;
    if (videoTags) videoTags.disabled = running;
    if (outputFolder) outputFolder.disabled = running;
    if (browseBtn) browseBtn.disabled = running;
    if (logoInput)      logoInput.disabled      = running;
    if (logoClearBtn)   logoClearBtn.disabled   = running;
    if (logoSizeSelect) logoSizeSelect.disabled  = running;
    document.querySelectorAll('.tool-item').forEach(function(btn) { btn.disabled = running; });

    panel.classList.toggle("running", running);

    if (submitBtnLabel) {
      submitBtnLabel.textContent = running ? "Üretiliyor…" : "Videoyu üret";
    }

    statusLine.textContent = running
      ? "Parsel verisi alınıyor, harita render ediliyor ve video birleştiriliyor. Bu işlem birkaç dakika sürebilir."
      : "Hazır — parsel bilgilerini girip videoyu üretebilirsiniz.";
  }

  function setBadge(kind, text) {
    if (!badge) return;
    badge.hidden = !text;
    badge.textContent = text;
    badge.className = "status-badge" + (kind === "ok" ? " ok" : kind === "err" ? " err" : "");
  }

  function optPlaceholder(select, text, disabled) {
    select.innerHTML = "";

    const o = document.createElement("option");
    o.value = "";
    o.textContent = text;

    if (disabled) {
      o.disabled = true;
    }

    select.appendChild(o);
  }

  function fillSelect(select, items, placeholder) {
    select.innerHTML = "";

    const ph = document.createElement("option");
    ph.value = "";
    ph.textContent = placeholder;
    select.appendChild(ph);

    for (const it of items) {
      const o = document.createElement("option");
      o.value = it.id;
      o.textContent = it.text || it.id;
      select.appendChild(o);
    }
  }

  async function loadIller() {
    ilSelect.disabled = true;
    optPlaceholder(ilSelect, "İller yükleniyor…", true);

    const res = await fetch("/api/tkgm/iller");

    if (!res.ok) {
      throw new Error("İl listesi alınamadı: " + res.status);
    }

    const data = await res.json();

    fillSelect(ilSelect, data, "İl seçin…");
    ilSelect.disabled = false;
  }

  async function loadIlceler(ilId) {
    ilceSelect.disabled = true;
    optPlaceholder(ilceSelect, "İlçeler yükleniyor…", true);

    mahalleSelect.disabled = true;
    optPlaceholder(mahalleSelect, "Önce ilçe seçin", true);

    const res = await fetch("/api/tkgm/ilceler/" + encodeURIComponent(ilId));

    if (!res.ok) {
      throw new Error("İlçe listesi alınamadı: " + res.status);
    }

    const data = await res.json();

    fillSelect(ilceSelect, data, "İlçe seçin…");
    ilceSelect.disabled = false;
  }

  async function loadMahalleler(ilceId) {
    mahalleSelect.disabled = true;
    optPlaceholder(mahalleSelect, "Mahalleler yükleniyor…", true);

    const res = await fetch("/api/tkgm/mahalleler/" + encodeURIComponent(ilceId));

    if (!res.ok) {
      throw new Error("Mahalle listesi alınamadı: " + res.status);
    }

    const data = await res.json();

    fillSelect(mahalleSelect, data, "Mahalle seçin…");
    mahalleSelect.disabled = false;
  }

  function getSelectedText(select) {
    return select.selectedOptions[0]?.textContent?.trim() || "";
  }

  function buildDefaultVoiceoverText() {
    const il = getSelectedText(ilSelect) || "Balıkesir";
    const ilce = getSelectedText(ilceSelect) || "İvrindi";
    const mahalle = getSelectedText(mahalleSelect) || "Çukuroba";
    const ada = form.ada?.value?.trim() || "247";
    const parsel = form.parsel?.value?.trim() || "1";

    return `${il} ${ilce} ilçesi, ${mahalle} Mahallesi’nde yer alan ${ada} ada ${parsel} parsel. Yol kenarındaki konumuyla ulaşımı kolay, yatırım amaçlı değerlendirmeye uygun bir fırsat. Detaylı bilgi ve yer gösterimi için bizimle iletişime geçebilirsiniz.`;
  }

  ilSelect.addEventListener("change", async () => {
    const id = ilSelect.value;

    ilceSelect.disabled = true;
    mahalleSelect.disabled = true;

    optPlaceholder(ilceSelect, id ? "İlçe seçin…" : "Önce il seçin", !id);
    optPlaceholder(mahalleSelect, "Önce ilçe seçin", true);

    if (!id) {
      return;
    }

    try {
      await loadIlceler(id);
    } catch (e) {
      out.textContent = String(e);
      setBadge("err", "Liste");
    }
  });

  ilceSelect.addEventListener("change", async () => {
    const id = ilceSelect.value;

    mahalleSelect.disabled = true;
    optPlaceholder(mahalleSelect, id ? "Mahalle seçin…" : "Önce ilçe seçin", !id);

    if (!id) {
      return;
    }

    try {
      await loadMahalleler(id);
    } catch (e) {
      out.textContent = String(e);
      setBadge("err", "Liste");
    }
  });

  if (sampleTextBtn && voiceoverText) {
    sampleTextBtn.addEventListener("click", () => {
      voiceoverText.value = buildDefaultVoiceoverText();
      updateVoiceoverCount();
      voiceoverText.focus();
      const voiceSection = voiceoverText.closest(".form-section");
      if (voiceSection && !voiceSection.open) voiceSection.open = true;
    });
  }

  function updateDurationHint(seconds) {
    if (!durationHint) return;
    const words = Math.round(seconds * 1.8);
    durationHint.textContent = `${seconds} saniyelik video için ideal seslendirme yaklaşık ${words}–${words + 10} kelimedir.`;
  }

  if (durationSelect) {
    durationSelect.addEventListener("change", () => {
      updateDurationHint(parseInt(durationSelect.value, 10));
    });
    updateDurationHint(parseInt(durationSelect.value, 10));
  }

  if (browseBtn && outputFolder) {
    browseBtn.addEventListener("click", async () => {
      browseBtn.disabled = true;
      const prevLabel = browseBtn.textContent;
      browseBtn.textContent = "Seçiliyor…";

      const outputSection = outputFolder.closest(".form-section");
      if (outputSection && !outputSection.open) outputSection.open = true;

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10 * 60 * 1000);

        const res = await fetch("/api/util/pick-folder", { signal: controller.signal });
        clearTimeout(timeoutId);

        let data = {};
        try {
          data = await res.json();
        } catch {
          data = {};
        }

        if (res.ok && data.path) {
          outputFolder.value = data.path;
          if (statusLine) {
            statusLine.textContent = "Kayıt klasörü seçildi.";
          }
        } else if (!res.ok) {
          const msg = data.error || "Klasör seçici açılamadı.";
          if (statusLine) {
            statusLine.textContent = msg + " Yolu elle de yazabilirsiniz.";
          }
        }
        // İptal (boş path): sessizce geç
      } catch (err) {
        if (statusLine) {
          statusLine.textContent = err.name === "AbortError"
            ? "Klasör seçimi zaman aşımına uğradı. Yolu elle yazabilirsiniz."
            : "Klasör seçici açılamadı. Yolu elle yazabilirsiniz.";
        }
      } finally {
        browseBtn.disabled = false;
        browseBtn.textContent = prevLabel || "Göz at";
      }
    });
  }

  loadIller().catch((e) => {
    out.textContent = String(e);
    setBadge("err", "İl");
    fillSelect(ilSelect, [], "İl listesi yüklenemedi");
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    out.textContent = "";
    setBadge("", "");
    setRunning(true);

    const ilText = getSelectedText(ilSelect);
    const ilceText = getSelectedText(ilceSelect);
    const mahalleText = getSelectedText(mahalleSelect);
    const mahalleId = mahalleSelect.value.trim();

    const payload = {
      il: ilText,
      ilce: ilceText,
      mahalle: mahalleText,
      mahalleId,
      ada: form.ada.value.trim(),
      parsel: form.parsel.value.trim(),
      renderMode: renderModeSelect ? renderModeSelect.value : "ParcelShorts",
      droneDistance: droneDistanceSelect ? droneDistanceSelect.value : "normal",
      cameraScenario: cameraScenarioSelect ? cameraScenarioSelect.value : "default",
      durationSeconds: durationSelect ? parseInt(durationSelect.value, 10) : 20,
      voiceoverText: voiceoverText ? voiceoverText.value.trim() : "",
      voice: voiceSelect ? voiceSelect.value : "nova",
      videoTitle: videoTitle ? videoTitle.value.trim() : "",
      videoAdaParsel: videoAdaParsel ? videoAdaParsel.value.trim() : "",
      videoLocation: videoLocation ? videoLocation.value.trim() : "",
      videoTags: videoTags ? videoTags.value.trim() : "",
      outputFolder: outputFolder ? outputFolder.value.trim() : "",
      badgeOffsetX: Math.round(overlayOffsets.badge.x * 2),
      badgeOffsetY: Math.round(overlayOffsets.badge.y * 2),
      tagsOffsetX:  Math.round(overlayOffsets.tags.x  * 2),
      tagsOffsetY:  Math.round(overlayOffsets.tags.y  * 2),
      cardOffsetX:  Math.round(overlayOffsets.card.x  * 2),
      cardOffsetY:  Math.round(overlayOffsets.card.y  * 2),
      logoDataUrl: logoDataUrl || "",
      logoX: Math.round(logoAbsPos.x * 2),
      logoY: Math.round(logoAbsPos.y * 2),
      logoWidth: (logoSizeSelect?.value === 'small' ? 120 : logoSizeSelect?.value === 'large' ? 300 : 200),
      overlayElements: previewElements.map(el => ({ ...el })),
    };

    try {
      const res = await fetch("/api/drone/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const text = await res.text();

      let data;

      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text };
      }

      out.textContent = JSON.stringify(data, null, 2);

      if (res.ok) {
        setBadge("ok", "Başarılı");

        if (data.finalVideo || data.FinalVideo) {
          statusLine.textContent = "Video üretildi. Çıktı yolu sonuç alanında görünüyor.";
        } else {
          statusLine.textContent = "Video üretildi.";
        }
      } else {
        setBadge("err", "Hata " + res.status);
        statusLine.textContent = "Video üretilemedi.";
      }
    } catch (err) {
      out.textContent = String(err);
      setBadge("err", "Ağ");
      statusLine.textContent = "Ağ hatası oluştu.";
    } finally {
      setRunning(false);
    }
  });

  resetBtn.addEventListener("click", async () => {
    form.reset();

    out.textContent = "";
    setBadge("", "");
    statusLine.textContent = "Hazır — parsel bilgilerini girip videoyu üretebilirsiniz.";

    ilceSelect.disabled = true;
    mahalleSelect.disabled = true;

    optPlaceholder(ilceSelect, "Önce il seçin", true);
    optPlaceholder(mahalleSelect, "Önce ilçe seçin", true);

    if (renderModeSelect) {
      renderModeSelect.value = "ParcelShorts";
    }

    if (droneDistanceSelect) {
      droneDistanceSelect.value = "normal";
    }

    if (cameraScenarioSelect) {
      cameraScenarioSelect.value = "default";
    }

    if (durationSelect) {
      durationSelect.value = "20";
      updateDurationHint(20);
    }

    if (voiceoverText) {
      voiceoverText.value = "";
    }

    if (voiceSelect) {
      voiceSelect.value = "nova";
    }

    if (videoTitle) videoTitle.value = "";
    if (videoAdaParsel) videoAdaParsel.value = "";
    if (videoLocation) videoLocation.value = "";
    if (videoTags) videoTags.value = "";
    if (outputFolder) outputFolder.value = "";
    if (browseBtn) browseBtn.textContent = "Göz at";
    clearLogo();
    resetPreviewElements();
    overlayOffsets  = { badge: {x:0,y:0}, tags: {x:0,y:0}, card: {x:0,y:0} };
    overlayHitBoxes = {};
    dragState = null;
    hoverTarget = null;

    try {
      await loadIller();
    } catch {
      // ignore
    }

    renderPreview();
    updateParcelSummary();
    updateVoiceoverCount();
    updatePremiumHint();
  });
})();