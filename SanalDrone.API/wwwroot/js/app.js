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
  const voiceoverText = document.getElementById("voiceover-text");
  const voiceSelect = document.getElementById("voice-select");
  const sampleTextBtn = document.getElementById("sample-text-btn");

  function setRunning(running) {
    submitBtn.disabled = running;
    resetBtn.disabled = running;

    ilSelect.disabled = running;
    ilceSelect.disabled = running || !ilSelect.value;
    mahalleSelect.disabled = running || !ilceSelect.value;

    if (renderModeSelect) {
      renderModeSelect.disabled = running;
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

    panel.classList.toggle("running", running);

    statusLine.textContent = running
      ? "TKGM → Harita render → FFmpeg → AI seslendirme… Bu işlem birkaç dakika sürebilir."
      : "Hazır.";
  }

  function setBadge(kind, text) {
    badge.hidden = !text;
    badge.textContent = text;
    badge.className = "badge " + (kind === "ok" ? "ok" : kind === "err" ? "err" : "");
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
      voiceoverText.focus();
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
      voiceoverText: voiceoverText ? voiceoverText.value.trim() : "",
      voice: voiceSelect ? voiceSelect.value : "nova"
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
    statusLine.textContent = "Hazır.";

    ilceSelect.disabled = true;
    mahalleSelect.disabled = true;

    optPlaceholder(ilceSelect, "Önce il seçin", true);
    optPlaceholder(mahalleSelect, "Önce ilçe seçin", true);

    if (renderModeSelect) {
      renderModeSelect.value = "ParcelShorts";
    }

    if (voiceoverText) {
      voiceoverText.value = "";
    }

    if (voiceSelect) {
      voiceSelect.value = "nova";
    }

    try {
      await loadIller();
    } catch {
      // ignore
    }
  });
})();