require('dotenv').config();
const { Telegraf } = require('telegraf');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');
const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');

const PORT = 1990;
let TG_TOKEN = process.env.TG_TOKEN;
let WA_TARGET_NUMBER = process.env.WA_TARGET_NUMBER;

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Global state
let sock = null;
let waStatus = 'disconnected'; // 'disconnected', 'connecting', 'connected'
let lastQr = null;

// Read .env Helper
const readEnv = () => {
    const envPath = path.join(__dirname, '.env');
    if (!fs.existsSync(envPath)) return {};
    const content = fs.readFileSync(envPath, 'utf8');
    const result = {};
    content.split('\n').forEach(line => {
        const parts = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
        if (parts) {
            let val = parts[2] || '';
            if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
            if (val.startsWith("'") && val.endsWith("'")) val = val.slice(1, -1);
            result[parts[1]] = val.trim();
        }
    });
    return result;
};

// Write .env Helper
const writeEnv = (configs) => {
    const envPath = path.join(__dirname, '.env');
    let content = '';
    if (fs.existsSync(envPath)) {
        content = fs.readFileSync(envPath, 'utf8');
    }

    let lines = content.split('\n');
    Object.keys(configs).forEach(key => {
        const val = configs[key];
        const index = lines.findIndex(l => l.trim().startsWith(`${key}=`));
        if (index !== -1) {
            lines[index] = `${key}=${val}`;
        } else {
            lines.push(`${key}=${val}`);
        }
    });
    fs.writeFileSync(envPath, lines.join('\n'), 'utf8');
};

// Clean auth_info helper
const deleteAuthInfo = () => {
    const dir = path.join(__dirname, 'auth_info');
    if (fs.existsSync(dir)) {
        try {
            fs.rmSync(dir, { recursive: true, force: true });
            console.log('Sesi lama WhatsApp berhasil dibersihkan.');
        } catch (e) {
            console.error('Gagal menghapus folder auth_info:', e);
        }
    }
};

// API Endpoints
app.get('/api/config', (req, res) => {
    const config = readEnv();
    res.json({
        TG_TOKEN: config.TG_TOKEN || '',
        WA_TARGET_NUMBER: config.WA_TARGET_NUMBER || ''
    });
});

app.post('/api/config', (req, res) => {
    const { TG_TOKEN, WA_TARGET_NUMBER } = req.body;
    if (!TG_TOKEN || !WA_TARGET_NUMBER) {
        return res.status(400).json({ success: false, error: 'Data tidak lengkap' });
    }
    writeEnv({ TG_TOKEN, WA_TARGET_NUMBER });
    res.json({ success: true });

    console.log('Konfigurasi diperbarui, me-restart server...');
    setTimeout(() => {
        process.exit(0);
    }, 1500);
});

app.post('/api/logout', (req, res) => {
    deleteAuthInfo();
    res.json({ success: true });
    console.log('Sesi direset oleh user, menghubungkan kembali...');
    setTimeout(connectToWhatsApp, 1500);
});

app.post('/api/test', async (req, res) => {
    if (!sock || waStatus !== 'connected') {
        return res.status(400).json({ success: false, error: 'WhatsApp belum terhubung' });
    }
    if (!WA_TARGET_NUMBER) {
        return res.status(400).json({ success: false, error: 'Nomor WhatsApp target belum diatur' });
    }

    let waJid = WA_TARGET_NUMBER;
    if (waJid.endsWith('@c.us')) {
        waJid = waJid.replace('@c.us', '@s.whatsapp.net');
    }

    try {
        const timestamp = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
        await sock.sendMessage(waJid, {
            text: `🤖 *Uji Coba Bot Telegram-to-WhatsApp*\n\nStatus: Aktif ✓\nWhatsApp: Terhubung\nWaktu: ${timestamp}\n\nAplikasi Anda berjalan dengan baik di background.`
        });
        res.json({ success: true });
    } catch (err) {
        console.error('Gagal mengirim pesan uji coba:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// Setup Telegraf (Telegram Bot)
let bot = null;
if (TG_TOKEN && TG_TOKEN !== '1234567890:ABCdefGhIJKlmNoPQRsTUVwxyZ') {
    try {
        bot = new Telegraf(TG_TOKEN);

        bot.start((ctx) => {
            ctx.reply('Halo! Saya adalah bot Telegram ke WhatsApp Forwarder.');
        });

        bot.on('message', async (ctx) => {
            const chatType = ctx.chat.type;
            const isGroup = chatType === 'group' || chatType === 'supergroup';

            if (!isGroup) {
                if (ctx.message.text && !ctx.message.text.startsWith('/')) {
                    ctx.reply('Halo! Saya adalah bot Telegram Group ke WhatsApp Forwarder.\n\nSaya hanya meneruskan pesan dari grup Telegram. Silakan tambahkan saya ke grup Anda dan pastikan Privacy Mode dinonaktifkan agar saya bisa membaca pesan.');
                }
                return;
            }

            const sender = ctx.from.username || ctx.from.first_name || 'Seseorang';
            const groupTitle = ctx.chat.title || 'Grup Telegram';
            const text = ctx.message.text;

            if (text) {
                // Emit event ke dashboard (menyertakan nama grup)
                io.emit('forward_start', { sender, group: groupTitle, text });

                const forwardedMessage = `*TIKET INFO (GRUP: ${groupTitle})*\nPengirim: @${sender}\nPesan: \n${text}`;

                if (sock && waStatus === 'connected') {
                    let waJid = WA_TARGET_NUMBER;
                    if (waJid.endsWith('@c.us')) {
                        waJid = waJid.replace('@c.us', '@s.whatsapp.net');
                    }

                    try {
                        await sock.sendMessage(waJid, { text: forwardedMessage });
                        console.log(`[SUKSES] Pesan dari grup Telegram "${groupTitle}" (${sender}) diteruskan ke WA.`);
                        ctx.reply('Pesan berhasil diteruskan ke WhatsApp ✓');
                        io.emit('forward_end', { success: true });
                    } catch (err) {
                        console.error(`[GAGAL] Gagal mengirim pesan ke WA:`, err);
                        ctx.reply('Gagal meneruskan pesan ke WhatsApp ❌.');
                        io.emit('forward_end', { success: false, error: err.message });
                    }
                } else {
                    ctx.reply('WhatsApp belum terhubung atau sedang offline ❌. Silakan cek dashboard.');
                    io.emit('forward_end', { success: false, error: 'WhatsApp terputus' });
                }
            } else {
                ctx.reply('Saat ini bot hanya mendukung pesan teks.');
            }
        });

        bot.launch().then(() => {
            console.log('Telegram Bot berhasil berjalan!');
        }).catch(err => {
            console.error('Gagal menjalankan Telegram Bot:', err);
        });
    } catch (e) {
        console.error('Inisialisasi Telegram Bot gagal:', e.message);
    }
} else {
    console.log('Telegram Token kosong atau masih default. Telegram Bot tidak dijalankan.');
}

// Setup Baileys WhatsApp Client
async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState(path.join(__dirname, 'auth_info'));

    waStatus = 'connecting';
    io.emit('status', waStatus);

    sock = makeWASocket({
        auth: state,
        logger: pino({ level: 'silent' }) // Nonaktifkan log pino yang sangat berisik
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            lastQr = qr;
            QRCode.toDataURL(qr, (err, url) => {
                if (!err) {
                    io.emit('qr', url);
                    waStatus = 'connecting';
                    io.emit('status', waStatus);
                }
            });
        }

        if (connection === 'close') {
            lastQr = null;
            const statusCode = lastDisconnect.error?.output?.statusCode;
            const isLogout = statusCode === DisconnectReason.loggedOut || statusCode === DisconnectReason.badSession || statusCode === 405;

            console.log(`WhatsApp terputus. Status Code: ${statusCode}. Reconnect: ${!isLogout}`);

            if (isLogout) {
                // Jika user logout dari HP atau sesi rusak, bersihkan auth_info agar minta QR baru
                deleteAuthInfo();
                waStatus = 'disconnected';
                io.emit('status', waStatus);
                // Hubungkan kembali secara in-process agar web server tetap aktif dan membuat QR baru
                console.log('Mencoba menghubungkan kembali WhatsApp dalam 3 detik...');
                setTimeout(connectToWhatsApp, 3000);
            } else {
                // Reconnect jika terputus bukan karena logout
                waStatus = 'disconnected';
                io.emit('status', waStatus);
                setTimeout(connectToWhatsApp, 5000);
            }
        } else if (connection === 'open') {
            lastQr = null;
            waStatus = 'connected';
            io.emit('status', waStatus);
            console.log('WhatsApp Client terhubung!');
        }
    });
}

// Socket.io connection handler
io.on('connection', (socket) => {
    socket.emit('status', waStatus);
    if (lastQr && waStatus !== 'connected') {
        QRCode.toDataURL(lastQr, (err, url) => {
            if (!err) socket.emit('qr', url);
        });
    }
});

// Run Web Server
httpServer.listen(PORT, () => {
    console.log(`Dashboard web berjalan di http://localhost:${PORT}`);
});

// Start WhatsApp
connectToWhatsApp();

// Enable graceful stop
process.once('SIGINT', () => {
    if (bot) bot.stop('SIGINT');
    process.exit(0);
});
process.once('SIGTERM', () => {
    if (bot) bot.stop('SIGTERM');
    process.exit(0);
});
