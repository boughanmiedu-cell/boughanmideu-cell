const CHOPIZZ_OFFICIAL_QR = "CHOPIZZ-ACHAT:RESTAURANT-2026";
let authMode = "login";
let chopizzQrScanner = null;
let isHandlingScan = false;

const MOON_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
const SUN_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';

function getStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
}

function setStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (e) {}
}

function removeStorage(key) {
  try {
    localStorage.removeItem(key);
  } catch (e) {}
}

function safeParseJSON(raw, fallback) {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch (e) {
    return fallback;
  }
}

function escapeHTML(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* MOBILE & SECURE CONTEXT HELPERS */
function isMobileDevice() {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "") || window.innerWidth <= 768;
}

function isCameraContextAllowed() {
  return Boolean(
    window.isSecureContext ||
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1"
  );
}

/* THEME DARK / LIGHT (ICON ONLY) */
function initTheme() {
  const savedTheme = getStorage("chopizz_theme") === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", savedTheme);
  updateThemeButton(savedTheme);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "light";
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  setStorage("chopizz_theme", next);
  updateThemeButton(next);
}

function updateThemeButton(theme) {
  const btn = document.getElementById("themeToggle");
  if (!btn) return;
  const isDark = theme === "dark";
  btn.innerHTML = isDark ? SUN_ICON_SVG : MOON_ICON_SVG;
  btn.setAttribute("aria-label", isDark ? "Activer le mode clair" : "Activer le mode sombre");
  btn.setAttribute("title", isDark ? "Mode clair" : "Mode sombre");
}

/* MOBILE LEFT NAVIGATION DRAWER */
function toggleMobileNav(forceState) {
  const nav = document.getElementById("mainNav");
  const backdrop = document.getElementById("navBackdrop");
  const toggleBtn = document.getElementById("navToggle");
  if (!nav) return;

  const shouldOpen = typeof forceState === "boolean"
    ? forceState
    : !nav.classList.contains("open");

  nav.classList.toggle("open", shouldOpen);
  if (backdrop) backdrop.classList.toggle("open", shouldOpen);
  if (toggleBtn) toggleBtn.setAttribute("aria-expanded", String(shouldOpen));
}

function closeMobileNav() {
  toggleMobileNav(false);
}

function highlightActiveNav() {
  const path = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".main-nav a").forEach(link => {
    const href = link.getAttribute("href");
    link.classList.toggle("active", href === path);
    link.addEventListener("click", closeMobileNav);
  });
}

/* AUTHENTICATION (GOOGLE & GMAIL) */
function getCurrentUser() {
  const user = safeParseJSON(getStorage("chopizz_current_user"), null);
  if (!user || typeof user.email !== "string" || typeof user.name !== "string") {
    return null;
  }
  return user;
}

function getStampsStorageKey() {
  const user = getCurrentUser();
  return user ? "chopizz_tampons_" + user.email : "chopizz_tampons_guest";
}

function getTicketStorageKey() {
  const user = getCurrentUser();
  return user ? "chopizz_ticket_" + user.email : "chopizz_ticket_guest";
}

function getStampCount() {
  const raw = parseInt(getStorage(getStampsStorageKey()) || "0", 10);
  if (Number.isNaN(raw) || raw < 0) return 0;
  return Math.min(raw, 10);
}

function switchAuthTab(mode) {
  authMode = mode === "signup" ? "signup" : "login";
  const tabLogin = document.getElementById("tabLogin");
  const tabSignup = document.getElementById("tabSignup");
  const nameGroup = document.getElementById("nameFieldGroup");
  const submitBtn = document.getElementById("authSubmitBtn");
  const subtitle = document.getElementById("authSubtitle");
  const err = document.getElementById("authError");
  if (!tabLogin || !tabSignup || !nameGroup || !submitBtn || !subtitle) return;

  if (err) err.textContent = "";
  if (authMode === "signup") {
    tabSignup.classList.add("active");
    tabLogin.classList.remove("active");
    nameGroup.style.display = "block";
    submitBtn.textContent = "Créer mon compte Gmail";
    subtitle.textContent = "Inscrivez-vous avec votre adresse Gmail pour cumuler vos tampons.";
  } else {
    tabLogin.classList.add("active");
    tabSignup.classList.remove("active");
    nameGroup.style.display = "none";
    submitBtn.textContent = "Se connecter avec Gmail";
    subtitle.textContent = "Connectez-vous pour sauvegarder vos tampons et vos tickets promo.";
  }
}

function loginWithGoogle() {
  const email = prompt("Entrez votre compte Google (ex: prenom.nom@gmail.com) :", "client.chopizz@gmail.com");
  if (!email) return;
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    alert("Adresse e-mail invalide.");
    return;
  }
  const rawName = cleanEmail.split("@")[0].replace(/[._-]+/g, " ");
  const formattedName = rawName.replace(/\b\w/g, c => c.toUpperCase()) || "Client cho'pizz";

  const user = {
    name: formattedName,
    email: cleanEmail,
    provider: "Google"
  };
  setStorage("chopizz_current_user", JSON.stringify(user));
  renderAuthPage();
  renderStamps();
}

function handleGmailAuth(event) {
  event.preventDefault();
  const emailInput = document.getElementById("userEmail");
  const passInput = document.getElementById("userPassword");
  const nameInput = document.getElementById("userName");
  const err = document.getElementById("authError");
  if (!emailInput || !passInput) return;

  const email = emailInput.value.trim().toLowerCase();
  const password = passInput.value;

  if (!email.endsWith("@gmail.com") && !email.endsWith("@googlemail.com")) {
    if (err) err.textContent = "Veuillez utiliser une adresse @gmail.com valide.";
    return;
  }

  const usersDB = safeParseJSON(getStorage("chopizz_users_db"), {});

  if (authMode === "signup") {
    const fullName = (nameInput && nameInput.value.trim()) || email.split("@")[0];
    if (usersDB[email]) {
      if (err) err.textContent = "Ce compte Gmail existe déjà. Connectez-vous.";
      return;
    }
    usersDB[email] = { name: fullName, email, password, provider: "Gmail" };
    setStorage("chopizz_users_db", JSON.stringify(usersDB));
    setStorage("chopizz_current_user", JSON.stringify({ name: fullName, email, provider: "Gmail" }));
  } else if (usersDB[email]) {
    if (usersDB[email].password !== password) {
      if (err) err.textContent = "Mot de passe incorrect.";
      return;
    }
    setStorage("chopizz_current_user", JSON.stringify({ name: usersDB[email].name, email, provider: "Gmail" }));
  } else {
    const fallbackName = email.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
    usersDB[email] = { name: fallbackName, email, password, provider: "Gmail" };
    setStorage("chopizz_users_db", JSON.stringify(usersDB));
    setStorage("chopizz_current_user", JSON.stringify({ name: fallbackName, email, provider: "Gmail" }));
  }

  if (err) err.textContent = "";
  renderAuthPage();
  renderStamps();
}

function logoutUser() {
  removeStorage("chopizz_current_user");
  renderAuthPage();
  renderStamps();
}

function renderAuthPage() {
  const authBox = document.getElementById("authBox");
  const profileBox = document.getElementById("profileBox");
  if (!authBox || !profileBox) return;

  const user = getCurrentUser();
  if (user) {
    authBox.style.display = "none";
    profileBox.style.display = "block";
    const avatar = document.getElementById("profileAvatar");
    const nameEl = document.getElementById("profileName");
    const emailEl = document.getElementById("profileEmail");
    const stampsEl = document.getElementById("profileStamps");
    if (avatar) avatar.textContent = user.name.charAt(0).toUpperCase() || "C";
    if (nameEl) nameEl.textContent = `${user.name} (${user.provider})`;
    if (emailEl) emailEl.textContent = user.email;
    if (stampsEl) stampsEl.textContent = `${getStampCount()} / 10 tampons`;
  } else {
    authBox.style.display = "block";
    profileBox.style.display = "none";
  }
}

/* NOTIFICATIONS, STAMPS & 15% TICKET */
function notify(message) {
  if ("Notification" in window && Notification.permission === "granted") {
    try {
      new Notification("cho'pizz", { body: message });
    } catch (e) {}
  }
}

function ensureTicketCode() {
  let ticketCode = getStorage(getTicketStorageKey());
  if (!ticketCode) {
    ticketCode = "CHOPIZZ-15-" + Math.random().toString(36).substring(2, 6).toUpperCase();
    setStorage(getTicketStorageKey(), ticketCode);
  }
  return ticketCode;
}

function ajouterTampon() {
  const key = getStampsStorageKey();
  let count = getStampCount();
  const wasIncomplete = count < 10;
  if (count < 10) {
    count += 1;
    setStorage(key, String(count));
  }
  if (count === 10 && wasIncomplete) {
    ensureTicketCode();
    notify("Bravo ! Votre carte est complète : Ticket -15 % débloqué !");
  }
  renderStamps();
}

function utiliserTicketPromo() {
  if (!confirm("Confirmez-vous l'utilisation de votre ticket -15 % en caisse ? Votre carte repartira à 0 tampon.")) {
    return;
  }
  setStorage(getStampsStorageKey(), "0");
  removeStorage(getTicketStorageKey());
  renderStamps();
  setScanStatus("Ticket -15 % validé en caisse. Votre nouvelle carte fidélité commence.");
}

function renderStamps() {
  const zone = document.getElementById("tampons");
  if (!zone) return;

  const user = getCurrentUser();
  const userNotice = document.getElementById("loyaltyUserNotice");
  if (userNotice) {
    userNotice.innerHTML = user
      ? `Connecté en tant que <strong>${escapeHTML(user.name)}</strong> (${escapeHTML(user.email)})`
      : `<a href="login.html" style="font-weight: 700; text-decoration: underline; color: inherit;">Connectez-vous avec Google / Gmail</a> pour sauvegarder vos tampons sur votre compte.`;
  }

  const count = getStampCount();
  zone.innerHTML = "";
  for (let i = 0; i < 10; i++) {
    const el = document.createElement("div");
    el.className = "stamp" + (i < count ? " used" : "");
    el.style.animationDelay = (i * 0.04) + "s";
    el.textContent = i < count ? "OK" : String(i + 1);
    zone.appendChild(el);
  }

  const compteur = document.getElementById("compteur");
  if (compteur) {
    compteur.textContent = `${count} / 10 tampons`;
  }

  const ticketBox = document.getElementById("promoTicketBox");
  if (ticketBox) {
    if (count >= 10) {
      const ticketCode = ensureTicketCode();
      const ownerEl = document.getElementById("ticketOwner");
      const codeEl = document.getElementById("ticketCode");
      if (ownerEl) ownerEl.textContent = user ? user.name : "Client cho'pizz";
      if (codeEl) codeEl.textContent = ticketCode;
      ticketBox.style.display = "block";
    } else {
      ticketBox.style.display = "none";
    }
  }
}

/* ANNIVERSAIRE */
function enregistrerAnniv() {
  const input = document.getElementById("dateAnniv");
  if (!input || !input.value) {
    alert("Veuillez entrer votre date de naissance.");
    return;
  }
  setStorage("chopizz_anniv", input.value);
  verifierAnniv();
}

function verifierAnniv() {
  const input = document.getElementById("dateAnniv");
  const box = document.getElementById("promoAnniv");
  if (!box) return;
  const saved = getStorage("chopizz_anniv");
  if (input && saved) input.value = saved;
  if (!saved) {
    box.style.display = "none";
    return;
  }
  const parts = saved.split("-");
  if (parts.length !== 3) {
    box.style.display = "none";
    return;
  }
  const now = new Date();
  const isBirthday = Number(parts[1]) === now.getMonth() + 1 && Number(parts[2]) === now.getDate();
  box.style.display = isBirthday ? "block" : "none";
  if (isBirthday) {
    notify("Joyeux anniversaire ! Votre offre -20 % est disponible aujourd'hui !");
  }
}

/* HORAIRES : TOUS LES JOURS 11h00 - 23h30 */
function majHoraires() {
  const table = document.getElementById("tableHoraires");
  if (!table) return;
  const today = new Date().getDay();
  const rows = table.querySelectorAll("[data-day]");
  const status = document.getElementById("statut");

  rows.forEach(td => {
    const original = td.dataset.original || td.textContent;
    td.dataset.original = original;
    td.textContent = original;
    td.classList.remove("today");
    if (Number(td.dataset.day) === today) {
      td.classList.add("today");
      td.textContent = `${original} — Aujourd'hui`;
    }
  });

  if (!status) return;
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const open = mins >= (11 * 60) && mins < (23 * 60 + 30);
  status.innerHTML = open
    ? '<span class="today">Ouvert actuellement (11h00 – 23h30). Bon appétit.</span>'
    : '<span class="closed">Fermé actuellement. Ouvert tous les jours de 11h00 à 23h30.</span>';
}

/* RESTAURANT QR SCANNER (OFFICIAL QR ONLY) */
function isOfficialChopizzQr(decodedText) {
  return typeof decodedText === "string" && decodedText.trim() === CHOPIZZ_OFFICIAL_QR;
}

function setScanStatus(message) {
  const el = document.getElementById("scanStatus");
  if (el) el.textContent = message;
}

function toggleScanButtons(scanning) {
  const start = document.getElementById("startScan");
  const stop = document.getElementById("stopScan");
  if (start) start.style.display = scanning ? "none" : "inline-flex";
  if (stop) stop.style.display = scanning ? "inline-flex" : "none";
}

async function handleDecodedQr(decodedText) {
  if (isHandlingScan) return;

  if (!isOfficialChopizzQr(decodedText)) {
    setScanStatus("QR refusé : seul le QR code officiel cho'pizz est accepté.");
    return;
  }

  isHandlingScan = true;
  const cleanCode = decodedText.trim();
  const todayStamp = new Date().toISOString().slice(0, 10);
  const dailyKey = `${cleanCode}_${todayStamp}`;
  const used = safeParseJSON(getStorage("chopizz_used_purchase_codes"), []);

  if (Array.isArray(used) && used.includes(dailyKey)) {
    setScanStatus("Vous avez déjà validé votre tampon pour aujourd'hui.");
    await arreterScan();
    return;
  }

  const nextUsed = Array.isArray(used) ? [...used, dailyKey] : [dailyKey];
  setStorage("chopizz_used_purchase_codes", JSON.stringify(nextUsed));
  ajouterTampon();
  setScanStatus("Achat enregistré. Un tampon a été ajouté à votre carte.");
  await arreterScan();
}

async function demarrerScan() {
  if (typeof Html5Qrcode === "undefined") {
    setScanStatus("Le module de scan n'a pas pu être chargé. Vérifiez votre connexion Internet.");
    return;
  }
  if (!isCameraContextAllowed() || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setScanStatus("Sur téléphone, la caméra nécessite HTTPS (ou localhost). Ouvrez le site en HTTPS pour scanner.");
    return;
  }

  isHandlingScan = false;
  toggleScanButtons(true);
  setScanStatus("Ouverture de la caméra en cours...");

  try {
    await arreterScan();
    toggleScanButtons(true);

    chopizzQrScanner = new Html5Qrcode("reader", { verbose: false });

    const scanConfig = {
      fps: 10,
      qrbox: viewfinderWidth => {
        const edge = Math.max(170, Math.min(250, Math.floor(viewfinderWidth * 0.72)));
        return { width: edge, height: edge };
      }
    };

    try {
      await chopizzQrScanner.start(
        { facingMode: "environment" },
        scanConfig,
        handleDecodedQr,
        () => {}
      );
    } catch (primaryErr) {
      const cameras = await Html5Qrcode.getCameras();
      if (!cameras || !cameras.length) {
        throw primaryErr;
      }
      const rearCam = cameras.find(cam => /back|rear|environment/i.test(cam.label || "")) || cameras[cameras.length - 1];
      await chopizzQrScanner.start(
        rearCam.id,
        scanConfig,
        handleDecodedQr,
        () => {}
      );
    }

    setScanStatus(isMobileDevice()
      ? "Caméra arrière active : visez le QR code officiel cho'pizz."
      : "Caméra active : visez le QR code officiel cho'pizz.");
  } catch (error) {
    setScanStatus("Caméra bloquée ou indisponible. Autorisez la caméra dans votre navigateur (HTTPS requis sur téléphone).");
    toggleScanButtons(false);
  }
}

async function arreterScan() {
  if (chopizzQrScanner) {
    try {
      if (chopizzQrScanner.isScanning) {
        await chopizzQrScanner.stop();
      }
      await chopizzQrScanner.clear();
    } catch (e) {}
    chopizzQrScanner = null;
  }
  isHandlingScan = false;
  toggleScanButtons(false);
}

window.addEventListener("pagehide", () => {
  arreterScan();
});

window.addEventListener("resize", () => {
  if (window.innerWidth > 768) {
    closeMobileNav();
  }
});

document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    closeMobileNav();
  }
});

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  highlightActiveNav();
  renderAuthPage();
  renderStamps();
  verifierAnniv();
  majHoraires();
});