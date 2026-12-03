import { makeWASocket, useMultiFileAuthState, makeCacheableSignalKeyStore, DisconnectReason, fetchLatestBaileysVersion, extractMessageContent, getContentType } from "@whiskeysockets/baileys";

import readline from "readline";
import Pino from "pino";
import NodeCache from "node-cache";
import express from "express";
import cookieParser from "cookie-parser";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import countryCodes from "country-codes-list";

import { getUserId, isGroup, logger, reply } from "./src/utils/index.js";
import { sendChatMessageToApi } from "./src/services/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const msgRetryCounterCache = new NodeCache();

// App & Connection State
let currentSock = null;
let connectionStatus = "DISCONNECTED"; // "DISCONNECTED" | "CONNECTING" | "CONNECTED"
let activePhoneNumber = "";
let activePairingCode = "";
let manualStopRequested = false;

function sha256(str) {
  return crypto.createHash("sha256").update(str).digest("hex");
}

function parseCliArgs(argv) {
  const result = {
    port: null,
    password: null,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];

    if (arg === "--help" || arg === "-h") {
      result.help = true;
      continue;
    }

    if (arg === "--port" || arg === "-p") {
      const val = argv[++i];
      if (!val) {
        console.error("Error: --port membutuhkan nilai angka port (contoh: --port 8080).");
        process.exit(1);
      }
      result.port = val;
      continue;
    }

    if (arg.startsWith("--port=") || arg.startsWith("-p=")) {
      result.port = arg.split("=").slice(1).join("=");
      continue;
    }

    if (arg === "--password" || arg === "--pw") {
      const val = argv[++i];
      if (!val) {
        console.error(`Error: ${arg} membutuhkan nilai password.`);
        process.exit(1);
      }
      result.password = val;
      continue;
    }

    if (arg.startsWith("--password=") || arg.startsWith("--pw=")) {
      result.password = arg.split("=").slice(1).join("=");
      continue;
    }
  }

  return result;
}

const cliArgs = parseCliArgs(process.argv.slice(2));

if (cliArgs.help) {
  console.log(`
WA API Gateway - Usage:
  node index.js [options]

Options:
  -p, --port <number>       Custom port server (default: process.env.PORT atau 3000)
  --pw, --password <text>   Ganti password admin dashboard saat start
  -h, --help                Tampilkan bantuan ini
`);
  process.exit(0);
}

// Credentials for Admin Auth
const ADMIN_USERNAME = "admin";
// SHA-256 hash of "admin1234"
const DEFAULT_ADMIN_PASSWORD_HASH = "ac9689e2272427085e35b9d3e3e8bed88cb3434828b43b86fc0596cad4c6e270";
const customPassword = cliArgs.password || process.env.ADMIN_PASSWORD || "";
const ADMIN_PASSWORD_HASH = customPassword ? sha256(customPassword) : DEFAULT_ADMIN_PASSWORD_HASH;
const AUTH_SECRET = "WA_GATEWAY_AUTH_SECRET_2026";

function getAuthToken() {
  return sha256(ADMIN_PASSWORD_HASH + AUTH_SECRET);
}

const ask = (text) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question(text, (answer) => {
      rl.close();
      resolve(answer);
    });
  });

function getIncomingText(message) {
  if (!message) return "";
  if (message.conversation) return message.conversation;
  if (message.extendedTextMessage?.text) return message.extendedTextMessage.text;
  return "";
}

// Function to clean up session files
function deleteSessionFiles() {
  const sessionDir = path.join(__dirname, "src", "sessions");
  if (fs.existsSync(sessionDir)) {
    const files = fs.readdirSync(sessionDir);
    for (const file of files) {
      if (file !== ".gitkeep") {
        const filePath = path.join(sessionDir, file);
        try {
          if (fs.lstatSync(filePath).isDirectory()) {
            fs.rmSync(filePath, { recursive: true, force: true });
          } else {
            fs.unlinkSync(filePath);
          }
        } catch (err) {
          logger.error(`Error deleting session file ${file}: ${err.message}`);
        }
      }
    }
  }
}

async function stopBot() {
  manualStopRequested = true;
  if (currentSock) {
    try {
      currentSock.ev.removeAllListeners("connection.update");
      currentSock.ev.removeAllListeners("creds.update");
      currentSock.ev.removeAllListeners("messages.upsert");
      currentSock.end(new Error("Manual Stop"));
    } catch (e) {
      // ignore socket close errors
    }
    currentSock = null;
    global.sock = null;
  }
  connectionStatus = "DISCONNECTED";
  logger.info("WhatsApp session stopped.");
}

async function startBot(targetPhoneNumber = null) {
  manualStopRequested = false;
  
  if (currentSock) {
    try {
      currentSock.ev.removeAllListeners("connection.update");
      currentSock.ev.removeAllListeners("creds.update");
      currentSock.ev.removeAllListeners("messages.upsert");
      currentSock.end(new Error("Re-initializing socket"));
    } catch (e) {}
    currentSock = null;
  }

  const { state, saveCreds } = await useMultiFileAuthState("src/sessions");
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    logger: Pino({ level: "silent" }),
    printQRInTerminal: false,
    browser: ['Linux', 'Chrome', ''],
    markOnlineOnConnect: true,
    syncFullHistory: false,
    msgRetryCounterCache,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(
        state.keys,
        Pino().child({ level: "silent", stream: "store" })
      ),
    },
  });

  currentSock = sock;

  sock.ev.on("creds.update", saveCreds);

  if (!state.creds.registered) {
    connectionStatus = "DISCONNECTED";
    
    // Determine phone number source (API parameter or targetPhoneNumber)
    const phoneNumberToUse = targetPhoneNumber || activePhoneNumber;

    sock.ev.on("connection.update", async (update) => {
      const { connection } = update;
      if (connection === "connecting") {
        connectionStatus = "CONNECTING";
        logger.info("Connecting to WhatsApp...");
      }
      if (connection === "open") {
        global.sock = sock;
        connectionStatus = "CONNECTED";
        activePairingCode = "";
        logger.info("Connected to WhatsApp ✓");
      }
      if (connection === "close") {
        if (!manualStopRequested) {
          connectionStatus = "CONNECTING";
          logger.info("Reconnecting...");
          startBot(phoneNumberToUse).catch(console.error);
        } else {
          connectionStatus = "DISCONNECTED";
        }
      }
    });

    if (phoneNumberToUse) {
      connectionStatus = "CONNECTING";
      activePhoneNumber = phoneNumberToUse;
      setTimeout(async () => {
        try {
          if (sock && !state.creds.registered) {
            let code = await sock.requestPairingCode(phoneNumberToUse);
            code = code?.match(/.{1,4}/g)?.join("-") || code;
            activePairingCode = code;
            console.log(`PAIRING CODE: ${code}`);
          }
        } catch (err) {
          logger.error(`Error requesting pairing code: ${err.message}`);
          connectionStatus = "DISCONNECTED";
        }
      }, 4000);
    }
  } else {
    sock.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect } = update;

      if (connection === "connecting") {
        connectionStatus = "CONNECTING";
        logger.info("Connecting to WhatsApp...");
      } else if (connection === "open") {
        global.sock = sock;
        connectionStatus = "CONNECTED";
        activePairingCode = "";
        if (state.creds.me?.id) {
          activePhoneNumber = state.creds.me.id.split(":")[0];
        }
        logger.info("Connected to WhatsApp ✓");
      } else if (connection === "close") {
        const reason = lastDisconnect?.error?.output?.statusCode;
        if (reason === DisconnectReason.loggedOut) {
          logger.warn("Logged out.");
          connectionStatus = "DISCONNECTED";
          global.sock = null;
        } else if (!manualStopRequested) {
          connectionStatus = "CONNECTING";
          logger.info("Reconnecting...");
          startBot(targetPhoneNumber).catch(console.error);
        } else {
          connectionStatus = "DISCONNECTED";
        }
      }
    });
  }

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type && type !== "notify") return;
    const m = messages[0];
    if (!m?.message || !m.key?.remoteJid) return;
    if (m.key.fromMe || m.key.remoteJid === "status@broadcast") return;

    if (isGroup(m)) return;

    const userText = getIncomingText(m.message).trim();
    if (!userText) return;

    const pushName = m.pushName || "";
    const whatsappId = getUserId(m);
    const metadata = {
      pushName,
      whatsappId,
    };

    logger.info(`Message from ${pushName} (${whatsappId}): "${userText}"`);

    const apiResult = await sendChatMessageToApi(userText, metadata);

    if (apiResult.reply) {
      await reply(m, sock, apiResult.reply);
    }
  });
}

// -------------------------------------------------------------
// EXPRESS WEB APPLICATION & API ROUTING
// -------------------------------------------------------------
const app = express();
const rawPort = cliArgs.port ?? process.env.PORT ?? 3000;
const PORT = Number(rawPort);

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  console.error(`Error: Port tidak valid ("${rawPort}"). Gunakan angka 1-65535.`);
  process.exit(1);
}

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Serve static assets from src/public (CSS, JS, assets)
app.use(express.static(path.join(__dirname, "src", "public")));

// Auth check middleware
function requireAuth(req, res, next) {
  const token = req.cookies.auth_token;
  if (token === getAuthToken()) {
    return next();
  }
  if (req.accepts('html') && !req.path.startsWith('/api/')) {
    return res.redirect('/login');
  }
  return res.status(401).json({ status: false, message: "Unauthorized" });
}

// Routes
app.get('/login', (req, res) => {
  if (req.cookies.auth_token === getAuthToken()) {
    return res.redirect('/');
  }
  res.sendFile(path.join(__dirname, "src", "public", "login.html"));
});

app.get('/', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, "src", "public", "index.html"));
});

// Auth API Endpoints
app.post('/api/auth/login', (req, res) => {
  const username = (req.body.username || "").trim();
  const password = (req.body.password || "").trim();
  if (username === ADMIN_USERNAME && sha256(password) === ADMIN_PASSWORD_HASH) {
    res.cookie('auth_token', getAuthToken(), {
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    });
    return res.json({ status: true, message: "Login Berhasil" });
  }
  return res.status(401).json({ status: false, message: "Username atau password salah!" });
});

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('auth_token');
  return res.json({ status: true, message: "Logout Berhasil" });
});

// Endpoint for country codes list using country-codes-list npm package
app.get('/api/countries', requireAuth, (req, res) => {
  try {
    const rawList = countryCodes.all();
    const formatted = rawList
      .filter(c => c.countryCallingCode)
      .map(c => ({
        code: '+' + c.countryCallingCode,
        flag: c.flag || '🌐',
        name: c.countryNameEn,
        iso: c.countryCode
      }))
      .sort((a, b) => {
        if (a.iso === 'ID') return -1;
        if (b.iso === 'ID') return 1;
        return a.name.localeCompare(b.name);
      });

    return res.json({ status: true, data: formatted });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
});

// Session Management API Endpoints
app.get('/api/session/status', requireAuth, (req, res) => {
  const credsFile = path.join(__dirname, "src", "sessions", "creds.json");
  const hasSession = fs.existsSync(credsFile);

  res.json({
    status: true,
    data: {
      connectionStatus,
      phoneNumber: activePhoneNumber,
      pairingCode: activePairingCode,
      hasSession,
      updatedAt: new Date().toISOString()
    }
  });
});

app.post('/api/session/start', requireAuth, async (req, res) => {
  const { phoneNumber } = req.body;
  if (!phoneNumber) {
    return res.status(400).json({ status: false, message: "Nomor telepon harus diisi!" });
  }

  if (connectionStatus === "CONNECTED" || connectionStatus === "CONNECTING") {
    return res.status(400).json({ status: false, message: "Sesi WhatsApp sudah berjalan!" });
  }

  activePhoneNumber = phoneNumber.replace(/\D/g, '');
  activePairingCode = "";
  
  startBot(activePhoneNumber).catch((err) => {
    logger.error("Start bot error: " + err.message);
  });

  return res.json({ 
    status: true, 
    message: "Mulai sesi berhasil. Meminta Kode Tautan..." 
  });
});

app.post('/api/session/restart', requireAuth, async (req, res) => {
  try {
    await stopBot();
    startBot(activePhoneNumber).catch((err) => {
      logger.error("Restart bot error: " + err.message);
    });
    return res.json({ status: true, message: "Sesi WhatsApp berhasil dimuat ulang." });
  } catch (err) {
    return res.status(500).json({ status: false, message: "Gagal memuat ulang sesi: " + err.message });
  }
});

app.post('/api/session/stop', requireAuth, async (req, res) => {
  try {
    await stopBot();
    return res.json({ status: true, message: "Sesi WhatsApp berhasil dihentikan." });
  } catch (err) {
    return res.status(500).json({ status: false, message: "Gagal menghentikan sesi: " + err.message });
  }
});

app.post('/api/session/delete', requireAuth, async (req, res) => {
  if (connectionStatus === "CONNECTED" || connectionStatus === "CONNECTING") {
    return res.status(400).json({ 
      status: false, 
      message: "Gagal menghapus sesi. Anda harus menghentikan sesi (Stop) terlebih dahulu." 
    });
  }

  try {
    await stopBot();
    deleteSessionFiles();
    activePhoneNumber = "";
    activePairingCode = "";
    connectionStatus = "DISCONNECTED";

    return res.json({ status: true, message: "Sesi WhatsApp berhasil dihapus." });
  } catch (err) {
    return res.status(500).json({ status: false, message: "Gagal menghapus sesi: " + err.message });
  }
});

// Start Express Web Server & Check Initial Session Status
app.listen(PORT, () => {
  logger.info(`Web Admin Dashboard running on http://localhost:${PORT}`);
  if (customPassword) {
    logger.info("Using custom admin password from CLI argument / environment variable.");
  }
  
  // Auto-connect if creds exist
  const credsFile = path.join(__dirname, "src", "sessions", "creds.json");
  if (fs.existsSync(credsFile)) {
    logger.info("Found existing session creds. Auto-connecting to WhatsApp...");
    startBot().catch(console.error);
  } else {
    logger.info("No active session found. Ready for input via Dashboard.");
  }
});
