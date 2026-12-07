// bot.js — Anzz-IGR Key Generator Bot
// npm install node-telegram-bot-api axios

const TelegramBot = require("node-telegram-bot-api");
const axios       = require("axios");

// ========== CONFIG ==========
const BOT_TOKEN      = "8596928392:AAE6OqlJ6V_d_t5H6RewpJPvp-QADMO9Q00";   // dari @BotFather
const ADMIN_ID       = 8868610370;                   // Telegram user ID admin
const PASTEFY_API    = "xlv6cIk28OP0lb8LPqyglcYV5Ibe4JA4Jea3QSb2Su22SOdDJmrspJX3QvuS";       // dari pastefy.app/account
const PASTEFY_PASTE  = "87WtuPas";                  // ID paste key list

const bot = new TelegramBot(BOT_TOKEN, { polling: true });

// ========== GENERATE KEY RANDOM ==========
function gen_key() {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    const seg   = () => Array.from({length:4}, () => chars[Math.floor(Math.random()*chars.length)]).join("");
    return `ANZZ-${seg()}-${seg()}-${seg()}`;
}

// ========== PARSE DURASI ==========
// Format: 1d = 1 hari, 2j = 2 jam, 30m = 30 menit, 0 = permanent
function parse_duration(str) {
    if (str === "0" || str === "perm" || str === "permanent") return 0;
    const match = str.match(/^(\d+)(d|j|m)$/i);
    if (!match) return null;
    const val  = parseInt(match[1]);
    const unit = match[2].toLowerCase();
    const now  = Math.floor(Date.now() / 1000);
    if (unit === "d") return now + val * 86400;
    if (unit === "j") return now + val * 3600;
    if (unit === "m") return now + val * 60;
    return null;
}

// ========== FETCH KEY LIST DARI PASTEFY ==========
async function fetch_keys() {
    try {
        const res = await axios.get(`https://pastefy.app/api/v2/paste/${PASTEFY_PASTE}`, {
            headers: { Authorization: `Bearer ${PASTEFY_API}` }
        });
        const content = res.data?.paste?.content || "{}";
        return JSON.parse(content);
    } catch (e) {
        console.error("Fetch error:", e.message);
        return null;
    }
}

// ========== UPDATE KEY LIST KE PASTEFY ==========
async function update_keys(data) {
    try {
        await axios.put(`https://pastefy.app/api/v2/paste/${PASTEFY_PASTE}`, {
            content: JSON.stringify(data, null, 2)
        }, {
            headers: {
                Authorization: `Bearer ${PASTEFY_API}`,
                "Content-Type": "application/json"
            }
        });
        return true;
    } catch (e) {
        console.error("Update error:", e.message);
        return false;
    }
}

// ========== FORMAT WAKTU ==========
function fmt_expires(exp) {
    if (exp === 0) return "Permanent";
    const now = Math.floor(Date.now() / 1000);
    const rem = exp - now;
    if (rem <= 0) return "Expired";
    const d = Math.floor(rem / 86400);
    const j = Math.floor((rem % 86400) / 3600);
    const m = Math.floor((rem % 3600) / 60);
    let s = "";
    if (d > 0) s += `${d} hari `;
    if (j > 0) s += `${j} jam `;
    s += `${m} menit`;
    return s;
}

// ========== CEK ADMIN ==========
function is_admin(id) { return id === ADMIN_ID; }

// ========== COMMAND: /start ==========
bot.onText(/\/start/, (msg) => {
    bot.sendMessage(msg.chat.id,
        `⚡ *Anzz-IGR Key Bot*\n\n` +
        `Halo! Bot ini untuk generate key Anzz-IGR.\n\n` +
        `*Command tersedia:*\n` +
        `\`/genkey <durasi> <max_device>\`\n` +
        `\`/listkey\`\n` +
        `\`/delkey <key>\`\n` +
        `\`/cekkey <key>\`\n\n` +
        `*Format durasi:*\n` +
        `• \`1d\` = 1 hari\n` +
        `• \`2j\` = 2 jam\n` +
        `• \`30m\` = 30 menit\n` +
        `• \`0\` = Permanent\n\n` +
        `_Hanya admin yang bisa generate key._`,
        { parse_mode: "Markdown" }
    );
});

// ========== COMMAND: /genkey <durasi> <max_device> ==========
bot.onText(/\/genkey (.+)/, async (msg, match) => {
    if (!is_admin(msg.from.id)) {
        return bot.sendMessage(msg.chat.id, "❌ Kamu bukan admin.");
    }

    const args = match[1].trim().split(/\s+/);
    if (args.length < 2) {
        return bot.sendMessage(msg.chat.id,
            "⚠️ Format salah!\nContoh: `/genkey 1d 2`",
            { parse_mode: "Markdown" }
        );
    }

    const dur_str    = args[0];
    const max_device = parseInt(args[1]);

    if (isNaN(max_device) || max_device < 1) {
        return bot.sendMessage(msg.chat.id, "⚠️ Max device harus angka minimal 1.");
    }

    const expires = parse_duration(dur_str);
    if (expires === null) {
        return bot.sendMessage(msg.chat.id,
            "⚠️ Format durasi salah!\nContoh: `1d`, `2j`, `30m`, `0`",
            { parse_mode: "Markdown" }
        );
    }

    // Generate key unik
    const new_key = gen_key();

    // Fetch data lama
    const data = await fetch_keys();
    if (!data) {
        return bot.sendMessage(msg.chat.id, "❌ Gagal fetch Pastefy.");
    }
    if (!data.keys) data.keys = [];

    // Tambah key baru
    data.keys.push({
        key:         new_key,
        expires:     expires,
        max_devices: max_device,
        devices:     [],
        created_at:  Math.floor(Date.now() / 1000)
    });

    // Update ke Pastefy
    const ok = await update_keys(data);
    if (!ok) {
        return bot.sendMessage(msg.chat.id, "❌ Gagal update Pastefy.");
    }

    bot.sendMessage(msg.chat.id,
        `✅ *Key berhasil dibuat!*\n\n` +
        `🔑 Key: \`${new_key}\`\n` +
        `⏳ Masa aktif: *${fmt_expires(expires)}*\n` +
        `📱 Max device: *${max_device}*\n\n` +
        `_Kirim key ini ke user._`,
        { parse_mode: "Markdown" }
    );
});

// ========== COMMAND: /listkey ==========
bot.onText(/\/listkey/, async (msg) => {
    if (!is_admin(msg.from.id)) {
        return bot.sendMessage(msg.chat.id, "❌ Kamu bukan admin.");
    }

    const data = await fetch_keys();
    if (!data || !data.keys || data.keys.length === 0) {
        return bot.sendMessage(msg.chat.id, "📋 Belum ada key.");
    }

    const now = Math.floor(Date.now() / 1000);
    let text  = `📋 *Daftar Key (${data.keys.length})*\n\n`;

    data.keys.forEach((entry, i) => {
        const expired = entry.expires !== 0 && now > entry.expires;
        const status  = expired ? "❌ Expired" : "✅ Aktif";
        text += `*${i+1}.* \`${entry.key}\`\n`;
        text += `   ${status} | ${fmt_expires(entry.expires)}\n`;
        text += `   Device: ${entry.devices.length}/${entry.max_devices}\n\n`;
    });

    bot.sendMessage(msg.chat.id, text, { parse_mode: "Markdown" });
});

// ========== COMMAND: /delkey <key> ==========
bot.onText(/\/delkey (.+)/, async (msg, match) => {
    if (!is_admin(msg.from.id)) {
        return bot.sendMessage(msg.chat.id, "❌ Kamu bukan admin.");
    }

    const target = match[1].trim().toUpperCase();
    const data   = await fetch_keys();
    if (!data || !data.keys) {
        return bot.sendMessage(msg.chat.id, "❌ Gagal fetch Pastefy.");
    }

    const before = data.keys.length;
    data.keys    = data.keys.filter(e => e.key !== target);

    if (data.keys.length === before) {
        return bot.sendMessage(msg.chat.id, `❌ Key \`${target}\` tidak ditemukan.`, { parse_mode: "Markdown" });
    }

    const ok = await update_keys(data);
    bot.sendMessage(msg.chat.id,
        ok ? `✅ Key \`${target}\` berhasil dihapus.` : "❌ Gagal update Pastefy.",
        { parse_mode: "Markdown" }
    );
});

// ========== COMMAND: /cekkey <key> ==========
bot.onText(/\/cekkey (.+)/, async (msg, match) => {
    const target = match[1].trim().toUpperCase();
    const data   = await fetch_keys();
    if (!data || !data.keys) {
        return bot.sendMessage(msg.chat.id, "❌ Gagal fetch Pastefy.");
    }

    const entry = data.keys.find(e => e.key === target);
    if (!entry) {
        return bot.sendMessage(msg.chat.id, `❌ Key \`${target}\` tidak ditemukan.`, { parse_mode: "Markdown" });
    }

    const now     = Math.floor(Date.now() / 1000);
    const expired = entry.expires !== 0 && now > entry.expires;

    bot.sendMessage(msg.chat.id,
        `🔍 *Info Key*\n\n` +
        `🔑 Key: \`${entry.key}\`\n` +
        `${expired ? "❌ Expired" : "✅ Aktif"}\n` +
        `⏳ Sisa: *${fmt_expires(entry.expires)}*\n` +
        `📱 Device: *${entry.devices.length}/${entry.max_devices}*\n` +
        `📅 Dibuat: ${new Date(entry.created_at * 1000).toLocaleString("id-ID")}`,
        { parse_mode: "Markdown" }
    );
});

console.log("Bot Anzz-IGR aktif ✅");
