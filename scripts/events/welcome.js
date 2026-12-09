const { drive, getPrefix } = global.utils;
const { nickNameBot } = global.GoatBot.config;
const { createCanvas, loadImage, registerFont } = require("canvas");
const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");

/* ──────────────────────────────────────────────────────────────
 * CONFIG
 * ────────────────────────────────────────────────────────────── */
const BRAND = "By eryxenx & Habib";
const SCALE = 2;                     // 2 = crisp 2400×1260 output. Use 1 for smaller files.
const W = 1200, H = 630;

const ACCESS_TOKEN =
  process.env.FB_GRAPH_TOKEN ||
  global.GoatBot.config.fbGraphToken ||
  "6628568379%7Cc1e620fa708a1d5696fb991c1bde5662";

(function loadFonts() {
  const dir = path.join(__dirname, "assets", "fonts");
  const files = [
    ["Inter-Regular.ttf", "Inter", "400"],
    ["Inter-SemiBold.ttf", "Inter", "600"],
    ["Inter-Bold.ttf", "Inter", "700"],
    ["NotoSansBengali-Regular.ttf", "Noto Sans Bengali", "400"],
    ["NotoSansBengali-Bold.ttf", "Noto Sans Bengali", "700"]
  ];
  for (const [file, family, weight] of files) {
    const p = path.join(dir, file);
    try {
      if (fs.existsSync(p)) registerFont(p, { family, weight });
      else if (file.startsWith("NotoSansBengali")) {
        console.warn(`[welcome] Bengali font missing: ${p}`);
      }
    } catch (err) {
      console.warn(`[welcome] Could not register font ${file}:`, err.message);
    }
  }
})();

const FONT = '"Inter","Noto Sans Bengali","Segoe UI","Noto Sans","DejaVu Sans",Arial,sans-serif';

// Upgraded Cyber-Luxury Design Tokens
const T = {
  bg:        "#05070E",
  surface:   "#0B0F1D",
  text:      "#F8FAFC",
  muted:     "rgba(248, 250, 252, 0.68)",
  faint:     "rgba(255, 255, 255, 0.09)",
  glass:     "rgba(15, 23, 42, 0.55)",
  glassHi:   "rgba(30, 41, 59, 0.55)",
  emerald:   "#10B981",
  mint:      "#34D399",
  cyan:      "#38BDF8",
  violet:    "#8B5CF6",
  pink:      "#EC4899",
  gold:      "#F59E0B"
};

module.exports = {
  config: {
    name: "welcome",
    version: "9.2",
    author: "EryXenX & Habib (Style Upgraded)",
    category: "events"
  },

  langs: {
    en: {
      defaultWelcomeMessage: "𝗪𝗲𝗹𝗰𝗼𝗺𝗲 𝗡𝗲𝘄 𝗠𝗲𝗺𝗯𝗲𝗿 {userName} 🎉\n┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄\n✦ তোমাকে আমাদের মাঝে পেয়ে আমরা আনন্দিত! ❤️ আশা করি, এখানে তোমার সময়টা আনন্দে কাটবে এবং সুন্দর সুন্দর স্মৃতি তৈরি হবে। 🌸 🌸",
      botAddedMessage:
        "━━━━━━━━━━━━━━━━━━━\n🤖 ᴛʜᴀɴᴋ ʏᴏᴜ ғᴏʀ ᴀᴅᴅɪɴɢ ᴍᴇ ᴛᴏ ᴛʜᴇ ɢʀᴏᴜᴘ! 💖\n\n⚙️ ʙᴏᴛ ᴘʀᴇꜰɪx : /\n📜 ᴛʏᴘᴇ /help ᴛᴏ sᴇᴇ ᴀʟʟ ᴄᴏᴍᴍᴀɴᴅs\n\n✨ ʟᴇᴛ's ᴍᴀᴋᴇ ᴛʜɪs ɢʀᴏᴜᴘ ᴇᴠᴇɴ ᴍᴏʀᴇ ꜰᴜɴ ᴛᴏɢᴇᴛʜᴇʀ! 😄\n━━━━━━━━━━━━━━━━━━━"
    }
  },

  onStart: async ({ threadsData, message, event, api, usersData, getLang }) => {
    if (event.logMessageType !== "log:subscribe") return;

    const { threadID } = event;
    const threadData = await threadsData.get(threadID);
    if (!threadData.settings.sendWelcomeMessage) return;

    const added      = event.logMessageData.addedParticipants || [];
    const botID      = api.getCurrentUserID();
    const prefix     = getPrefix(threadID);
    const threadName = threadData.threadName || "our group";
    const inviterID  = event.author;
    const data       = threadData.data || {};

    if (added.some(u => u.userFbId == botID)) {
      if (nickNameBot) await api.changeNickname(nickNameBot, threadID, botID).catch(() => {});
      await message.send(getLang("botAddedMessage", prefix));
    }

    const members = added.filter(u => u.userFbId != botID);
    if (!members.length) return;

    const totalMembers = event.participantIDs.length;
    const inviterName  = await usersData.getName(inviterID);
    const [inviterImg, groupImg] = await Promise.all([
      loadProfile(inviterID, api),
      getGroupImage(threadID, api)
    ]);

    const template = data.welcomeMessage || getLang("defaultWelcomeMessage");

    for (let i = 0; i < members.length; i++) {
      const user     = members[i];
      const userID   = user.userFbId;
      const userName = user.fullName;
      const memberCount = totalMembers - (members.length - 1 - i);

      const vars = { userName, userTag: userName, threadName, memberCount, inviterName };
      const welcomeMessage = template.replace(
        /\{(userName|userTag|threadName|memberCount|inviterName)\}/g,
        (_, k) => String(vars[k] ?? "")
      );

      let imagePath = null;
      try {
        const newUserImg = await loadProfile(userID, api);
        imagePath = await createWelcomeCard({
          userName, threadName, memberCount, inviterName,
          newUserImg, inviterImg, groupImg
        });
      } catch (err) {
        console.error("[welcome] card creation failed:", err);
      }

      const form = { body: welcomeMessage, mentions: [{ tag: userName, id: userID }] };

      if (imagePath && fs.existsSync(imagePath)) {
        form.attachment = fs.createReadStream(imagePath);
      } else if (data.welcomeAttachment) {
        const files = data.welcomeAttachment.map(f => drive.getFile(f, "stream"));
        form.attachment = (await Promise.allSettled(files))
          .filter(({ status }) => status === "fulfilled")
          .map(({ value }) => value);
      }

      try {
        await message.send(form);
      } finally {
        if (imagePath) fs.remove(imagePath).catch(() => {});
      }
    }
  }
};

/* ──────────────────────────────────────────────────────────────
 * NETWORK
 * ────────────────────────────────────────────────────────────── */
async function fetchBuffer(url) {
  try {
    const res = await axios.get(url, { responseType: "arraybuffer", timeout: 10000 });
    return Buffer.from(res.data);
  } catch { return null; }
}

async function loadProfile(uid, api) {
  const hq = await fetchBuffer(
    `https://graph.facebook.com/${uid}/picture?width=512&height=512&access_token=${ACCESS_TOKEN}`
  );
  if (hq) { const img = await loadImage(hq).catch(() => null); if (img) return img; }
  try {
    const info = await api.getUserInfo([uid]);
    const src  = info[uid]?.thumbSrc;
    if (src) { const b = await fetchBuffer(src); if (b) return await loadImage(b).catch(() => null); }
  } catch {}
  return null;
}

async function getGroupImage(threadID, api) {
  try {
    const info = await api.getThreadInfo(threadID);
    if (info.imageSrc) {
      const b = await fetchBuffer(info.imageSrc);
      if (b) return await loadImage(b).catch(() => null);
    }
  } catch {}
  return null;
}

/* ──────────────────────────────────────────────────────────────
 * TEXT HELPERS
 * ────────────────────────────────────────────────────────────── */
function fixMojibake(str) {
  if (!str) return "";
  if (!/[\u00C2-\u00F4][\u0080-\u00BF]/.test(str)) return str;
  try {
    const fixed = Buffer.from(str, "latin1").toString("utf8");
    return fixed.includes("\uFFFD") ? str : fixed;
  } catch { return str; }
}

function readableText(str) {
  return fixMojibake(str).normalize("NFKC").replace(/\s+/g, " ").trim();
}

function ordinal(n) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function initials(name) {
  const parts = Array.from(name).length ? name.split(" ").filter(Boolean) : [];
  const take  = parts.slice(0, 2).map(p => Array.from(p)[0]).join("");
  return (take || "?").toUpperCase();
}

function fitText(ctx, text, maxPx, maxSize, minSize, weight = 700) {
  let size = maxSize, t = text;
  ctx.font = `${weight} ${size}px ${FONT}`;
  while (ctx.measureText(t).width > maxPx && size > minSize) {
    size--; ctx.font = `${weight} ${size}px ${FONT}`;
  }
  if (ctx.measureText(t).width > maxPx) {
    while (t.length > 1 && ctx.measureText(t + "…").width > maxPx) t = t.slice(0, -1);
    t += "…";
  }
  return { text: t, size };
}

function wrapLines(ctx, text, maxW, maxLines) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = []; let cur = "";
  for (const w of words) {
    const test = cur ? cur + " " + w : w;
    if (ctx.measureText(test).width <= maxW) cur = test;
    else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);

  const out = [];
  for (let line of lines) {
    while (line.length > 1 && ctx.measureText(line).width > maxW) {
      let i = line.length;
      while (i > 1 && ctx.measureText(line.slice(0, i)).width > maxW) i--;
      out.push(line.slice(0, i)); line = line.slice(i);
    }
    out.push(line);
  }
  if (out.length > maxLines) {
    const kept = out.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last.length > 1 && ctx.measureText(last + "…").width > maxW) last = last.slice(0, -1);
    kept[maxLines - 1] = last + "…";
    return kept;
  }
  return out.length ? out : [""];
}

function fitBlock(ctx, text, maxW, maxLines, maxSize, minSize, weight = 700) {
  for (let size = maxSize; size >= minSize; size--) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    const lines = wrapLines(ctx, text, maxW, 99);
    if (lines.length <= maxLines) return { lines, size };
  }
  ctx.font = `${weight} ${minSize}px ${FONT}`;
  return { lines: wrapLines(ctx, text, maxW, maxLines), size: minSize };
}

function spacedWidth(ctx, text, gap) {
  const chars = Array.from(text);
  return chars.reduce((a, c) => a + ctx.measureText(c).width, 0) + gap * (chars.length - 1);
}

function drawSpaced(ctx, text, x, y, gap, align = "left") {
  const chars = Array.from(text);
  const total = spacedWidth(ctx, text, gap);
  let cx = align === "center" ? x - total / 2 : align === "right" ? x - total : x;
  ctx.save(); ctx.textAlign = "left";
  for (const c of chars) { ctx.fillText(c, cx, y); cx += ctx.measureText(c).width + gap; }
  ctx.restore();
  return total;
}

/* ──────────────────────────────────────────────────────────────
 * SHAPE & STYLE HELPERS
 * ────────────────────────────────────────────────────────────── */
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function sparkle(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx, cy, cx + r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + r);
  ctx.quadraticCurveTo(cx, cy, cx - r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - r);
  ctx.fill();
  ctx.restore();
}

function blob(ctx, x, y, r, rgb, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function cover(ctx, img, x, y, w, h) {
  const ir = img.width / img.height, r = w / h;
  let sx = 0, sy = 0, sw = img.width, sh = img.height;
  if (ir > r) { sw = img.height * r; sx = (img.width - sw) / 2; }
  else        { sh = img.width / r;  sy = (img.height - sh) / 2; }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function glass(ctx, x, y, w, h, r, fill = T.glass, border = T.faint) {
  ctx.save();
  ctx.fillStyle = fill;
  rrect(ctx, x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = border; ctx.lineWidth = 1.2;
  rrect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r); ctx.stroke();
  ctx.restore();
}

// Tech corner accents for cyber aesthetic
function drawCornerBrackets(ctx, x, y, w, h, len, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  // Top-Left
  ctx.beginPath(); ctx.moveTo(x, y + len); ctx.lineTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
  // Top-Right
  ctx.beginPath(); ctx.moveTo(x + w - len, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + len); ctx.stroke();
  // Bottom-Left
  ctx.beginPath(); ctx.moveTo(x, y + h - len); ctx.lineTo(x, y + h); ctx.lineTo(x + len, y + h); ctx.stroke();
  // Bottom-Right
  ctx.beginPath(); ctx.moveTo(x + w - len, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - len); ctx.stroke();
  ctx.restore();
}

function avatar(ctx, img, cx, cy, r, name, c1 = T.mint, c2 = T.cyan) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  if (img) {
    cover(ctx, img, cx - r, cy - r, r * 2, r * 2);
  } else {
    const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = "#05070E";
    ctx.font = `700 ${Math.round(r * 0.78)}px ${FONT}`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(initials(name), cx, cy + r * 0.04);
  }
  ctx.restore();
}

/* ──────────────────────────────────────────────────────────────
 * CARD RENDERER (UPGRADED STYLE)
 * ────────────────────────────────────────────────────────────── */
async function createWelcomeCard({ userName, threadName, memberCount, inviterName, newUserImg, inviterImg, groupImg }) {
  const canvas = createCanvas(W * SCALE, H * SCALE);
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);
  ctx.textBaseline = "alphabetic";

  const safeUser    = readableText(userName)    || "New Member";
  const safeInviter = readableText(inviterName) || "Someone";
  const safeGroup   = readableText(threadName)  || "Our Group";

  /* 1. Deep Space Background + Multi-Tone Aurora */
  ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, H);
  blob(ctx, 180, 140, 580, "16, 185, 129", 0.22);   // Emerald Glow
  blob(ctx, 1050, 520, 620, "139, 92, 246", 0.25);  // Violet Glow
  blob(ctx, 860, 60, 460, "56, 189, 248", 0.18);    // Cyan Glow
  blob(ctx, 450, 580, 380, "236, 72, 153", 0.10);   // Subtle Pink Accent

  // Subtle Cyber Grid Lines + Dots
  ctx.strokeStyle = "rgba(255, 255, 255, 0.025)";
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  /* 2. Main Glass Card Frame */
  const CX = 28, CY = 28, CW = W - 56, CH = H - 56;
  glass(ctx, CX, CY, CW, CH, 30, "rgba(11, 15, 29, 0.72)", "rgba(255, 255, 255, 0.08)");

  // Gradient Outer Border
  ctx.save();
  const frameGrad = ctx.createLinearGradient(CX, CY, CX + CW, CY + CH);
  frameGrad.addColorStop(0, "rgba(52, 211, 153, 0.65)");
  frameGrad.addColorStop(0.5, "rgba(56, 189, 248, 0.25)");
  frameGrad.addColorStop(1, "rgba(139, 92, 246, 0.65)");
  ctx.strokeStyle = frameGrad;
  ctx.lineWidth = 2;
  rrect(ctx, CX, CY, CW, CH, 30);
  ctx.stroke();
  ctx.restore();

  // Corner Tech Accents
  drawCornerBrackets(ctx, CX + 14, CY + 14, CW - 28, CH - 28, 22, "rgba(56, 189, 248, 0.45)");

  /* 3. Left Panel (Profile Spotlight) */
  const splitX = 435;
  const leftCX = CX + (splitX - CX) / 2;

  ctx.save();
  rrect(ctx, CX, CY, CW, CH, 30); ctx.clip();
  // Subtle spotlight gradient on left panel
  const leftGrad = ctx.createLinearGradient(CX, CY, splitX, CY + CH);
  leftGrad.addColorStop(0, "rgba(52, 211, 153, 0.06)");
  leftGrad.addColorStop(1, "rgba(56, 189, 248, 0.02)");
  ctx.fillStyle = leftGrad;
  ctx.fillRect(CX, CY, splitX - CX, CH);

  // Glowing Vertical Divider
  const div = ctx.createLinearGradient(0, CY + 20, 0, CY + CH - 20);
  div.addColorStop(0, "rgba(56, 189, 248, 0)");
  div.addColorStop(0.5, "rgba(56, 189, 248, 0.35)");
  div.addColorStop(1, "rgba(139, 92, 246, 0)");
  ctx.fillStyle = div;
  ctx.fillRect(splitX, CY + 20, 1.5, CH - 40);
  ctx.restore();

  // "NEW MEMBER" Neon Pill
  {
    ctx.font = `700 13px ${FONT}`;
    const label = "NEW MEMBER", gap = 2.8;
    const tw = spacedWidth(ctx, label, gap);
    const cw = tw + 54, ch = 34, cx = leftCX - cw / 2, cy = 62;
    glass(ctx, cx, cy, cw, ch, ch / 2, "rgba(16, 185, 129, 0.14)", "rgba(52, 211, 153, 0.45)");

    ctx.save();
    ctx.fillStyle = T.mint;
    ctx.shadowColor = T.mint; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(cx + 20, cy + ch / 2, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.fillStyle = T.mint;
    drawSpaced(ctx, label, cx + 34, cy + 22, gap);
  }

  // Avatar with Multi-Layer Neon Ring
  const avR = 114, avY = 266;
  ctx.save();
  ctx.shadowColor = "rgba(56, 189, 248, 0.55)";
  ctx.shadowBlur = 45;
  const ring = ctx.createLinearGradient(leftCX - avR, avY - avR, leftCX + avR, avY + avR);
  ring.addColorStop(0, T.mint);
  ring.addColorStop(0.5, T.cyan);
  ring.addColorStop(1, T.violet);
  ctx.strokeStyle = ring;
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(leftCX, avY, avR + 11, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  // Dashed Outer Orbit Ring
  ctx.save();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 8]);
  ctx.beginPath(); ctx.arc(leftCX, avY, avR + 25, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  avatar(ctx, newUserImg, leftCX, avY, avR, safeUser);

  // Active Online Status Dot on Avatar
  {
    const dotX = leftCX + avR * 0.72, dotY = avY + avR * 0.72;
    ctx.save();
    ctx.fillStyle = T.surface;
    ctx.beginPath(); ctx.arc(dotX, dotY, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = T.mint;
    ctx.shadowColor = T.mint; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(dotX, dotY, 10, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // User Name
  {
    const { text, size } = fitText(ctx, safeUser, splitX - CX - 52, 34, 18);
    ctx.font = `700 ${size}px ${FONT}`;
    ctx.fillStyle = T.text; ctx.textAlign = "center";
    ctx.fillText(text, leftCX, avY + avR + 62);
  }

  // Ordinal Member Badge
  {
    const label = `${ordinal(memberCount)} Member`;
    ctx.font = `700 16px ${FONT}`;
    const tw = ctx.measureText(label).width;
    const bw = tw + 74, bh = 38, bx = leftCX - bw / 2, by = avY + avR + 84;
    glass(ctx, bx, by, bw, bh, bh / 2, "rgba(56, 189, 248, 0.12)", "rgba(56, 189, 248, 0.40)");
    sparkle(ctx, bx + 22, by + bh / 2, 6.5, T.cyan);
    sparkle(ctx, bx + bw - 22, by + bh / 2, 6.5, T.cyan);
    ctx.fillStyle = T.cyan; ctx.textAlign = "center";
    ctx.fillText(label, leftCX, by + 25);
  }

  /* 4. Right Panel (Details & Cards) */
  const rX = splitX + 52, rRight = CX + CW - 48, rW = rRight - rX;

  // Eyebrow Tag
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = T.cyan;
  ctx.beginPath(); ctx.arc(rX + 5, 80, 4, 0, Math.PI * 2); ctx.fill();
  drawSpaced(ctx, "WELCOME ABOARD", rX + 20, 85, 2.8);

  // Main Gradient Headline
  ctx.save();
  ctx.font = `700 66px ${FONT}`; ctx.textAlign = "left";
  const hg = ctx.createLinearGradient(rX, 0, rX + 380, 0);
  hg.addColorStop(0, "#FFFFFF");
  hg.addColorStop(0.5, "#7DD3FC");
  hg.addColorStop(1, "#C4B5FD");
  ctx.fillStyle = hg;
  ctx.fillText("Welcome!", rX, 154);
  ctx.restore();

  ctx.font = `400 22px ${FONT}`; ctx.fillStyle = T.muted; ctx.textAlign = "left";
  ctx.fillText("You've officially joined the community", rX, 192);

  // Group Info Card
  {
    const y = 224, h = 132;
    glass(ctx, rX, y, rW, h, 22, T.glassHi, "rgba(56, 189, 248, 0.25)");

    const gs = 88, gx = rX + 22, gy = y + 22;
    ctx.save();
    rrect(ctx, gx, gy, gs, gs, 20); ctx.clip();
    if (groupImg) cover(ctx, groupImg, gx, gy, gs, gs);
    else {
      const g = ctx.createLinearGradient(gx, gy, gx + gs, gy + gs);
      g.addColorStop(0, T.cyan); g.addColorStop(1, T.violet);
      ctx.fillStyle = g; ctx.fillRect(gx, gy, gs, gs);
      ctx.fillStyle = "#05070E"; ctx.font = `700 ${Math.round(gs * 0.45)}px ${FONT}`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(initials(safeGroup), gx + gs / 2, gy + gs / 2 + 2);
    }
    ctx.restore();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.65)"; ctx.lineWidth = 2;
    rrect(ctx, gx, gy, gs, gs, 20); ctx.stroke();

    const tx = gx + gs + 22, tw = rRight - 22 - tx;
    ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
    ctx.font = `700 12px ${FONT}`; ctx.fillStyle = T.cyan;
    drawSpaced(ctx, `COMMUNITY · ${memberCount} MEMBERS`, tx, y + 38, 2);

    const { lines, size } = fitBlock(ctx, safeGroup, tw, 2, 31, 19);
    ctx.font = `700 ${size}px ${FONT}`; ctx.fillStyle = T.text; ctx.textAlign = "left";
    const lh = Math.round(size * 1.15);
    const base = lines.length === 1 ? y + 88 : y + 74;
    lines.forEach((ln, i) => ctx.fillText(ln, tx, base + i * lh));
  }

  // Inviter / Added-by Card
  {
    const y = 376, h = 92;
    glass(ctx, rX, y, rW, h, 22, T.glass, "rgba(245, 158, 11, 0.25)");
    const r = 30, cx = rX + 22 + r, cy = y + h / 2;
    ctx.save();
    ctx.strokeStyle = "rgba(245, 158, 11, 0.8)"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    avatar(ctx, inviterImg, cx, cy, r, safeInviter, T.gold, T.pink);

    const tx = cx + r + 22, tw = rRight - 22 - tx;
    ctx.textAlign = "left";
    ctx.font = `700 12px ${FONT}`; ctx.fillStyle = T.gold;
    drawSpaced(ctx, "INVITED BY", tx, y + 38, 2);
    const { text, size } = fitText(ctx, safeInviter, tw, 25, 15);
    ctx.font = `700 ${size}px ${FONT}`; ctx.fillStyle = T.text;
    ctx.fillText(text, tx, y + 69);
  }

  /* 5. Footer */
  {
    const y = 514;
    const g = ctx.createLinearGradient(rX, 0, rRight, 0);
    g.addColorStop(0, "rgba(56, 189, 248, 0.35)");
    g.addColorStop(1, "rgba(139, 92, 246, 0.05)");
    ctx.fillStyle = g; ctx.fillRect(rX, y, rW, 1.5);

    sparkle(ctx, rX + 8, 554, 7.5, T.mint);
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = T.muted;
    ctx.textAlign = "left";
    ctx.fillText("Glad to have you here — enjoy your stay!", rX + 26, 559);

    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = "rgba(248, 250, 252, 0.42)";
    ctx.textAlign = "right";
    ctx.fillText(BRAND, rRight, 559);
  }

  // Save image to cache folder and return path
  const tmpDir = path.join(__dirname, "cache");
  await fs.ensureDir(tmpDir);
  const outPath = path.join(tmpDir, `welcome_${Date.now()}_${Math.floor(Math.random() * 10000)}.png`);
  await fs.writeFile(outPath, canvas.toBuffer("image/png"));
  return outPath;
}
