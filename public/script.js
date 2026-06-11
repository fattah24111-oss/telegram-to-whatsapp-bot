const socket = io();

const tgTokenInput = document.getElementById('tgToken');
const waTargetInput = document.getElementById('waTarget');
const configForm = document.getElementById('configForm');
const waStatus = document.getElementById('waStatus');
const qrContainer = document.getElementById('qrContainer');
const logoutBtn = document.getElementById('logoutBtn');
const toast = document.getElementById('toast');

// Fetch current config
fetch('/api/config')
    .then(res => res.json())
    .then(data => {
        tgTokenInput.value = data.TG_TOKEN || '';
        waTargetInput.value = data.WA_TARGET_NUMBER || '';
    })
    .catch(err => console.error('Error fetching config:', err));

// Save config
configForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const newConfig = {
        TG_TOKEN: tgTokenInput.value,
        WA_TARGET_NUMBER: waTargetInput.value
    };

    const btn = configForm.querySelector('button[type="submit"]');
    btn.textContent = 'Menyimpan...';
    btn.disabled = true;

    fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newConfig)
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            showToast('Konfigurasi disimpan. Server merestart otomatis...');
            // Wait a bit for server to restart
            setTimeout(() => {
                window.location.reload();
            }, 5000);
        } else {
            showToast('Gagal menyimpan konfigurasi.');
            btn.textContent = 'Simpan & Restart Server';
            btn.disabled = false;
        }
    })
    .catch(() => {
        showToast('Terkoneksi terputus karena server merestart. Muat ulang halaman.');
        setTimeout(() => window.location.reload(), 5000);
    });
});

// Logout / Reset Session
logoutBtn.addEventListener('click', () => {
    if (confirm('Yakin ingin mereset sesi WhatsApp? Bot akan terputus dan Anda harus melakukan scan QR ulang.')) {
        logoutBtn.textContent = 'Mereset...';
        logoutBtn.disabled = true;
        fetch('/api/logout', { method: 'POST' })
            .then(res => res.json())
            .then(data => {
                if(data.success) {
                    showToast('Sesi WhatsApp direset. Server sedang menyiapkan QR baru...');
                    setTimeout(() => window.location.reload(), 3000);
                }
            })
            .catch(() => {
                showToast('Server merestart. Menyiapkan sesi baru...');
                setTimeout(() => window.location.reload(), 4000);
            });
    }
});

// Socket.io Handlers
socket.on('status', (status) => {
    if (status === 'connected') {
        waStatus.textContent = 'Terhubung';
        waStatus.className = 'status-badge connected';
        qrContainer.innerHTML = '<div class="qr-placeholder"><p style="color: #10b981; font-weight: 600; font-size: 1.2rem;">✓ WhatsApp Berhasil Terhubung</p></div>';
    } else if (status === 'disconnected') {
        waStatus.textContent = 'Terputus';
        waStatus.className = 'status-badge disconnected';
        qrContainer.innerHTML = '<div class="qr-placeholder"><p style="color: #ef4444;">Koneksi terputus. Menyiapkan QR ulang...</p><div class="spinner"></div></div>';
    } else {
        waStatus.textContent = 'Menyiapkan Koneksi...';
        waStatus.className = 'status-badge';
    }
});

socket.on('qr', (qrDataUrl) => {
    qrContainer.innerHTML = `<img src="${qrDataUrl}" alt="WhatsApp QR Code">`;
    waStatus.textContent = 'Menunggu Scan QR...';
    waStatus.className = 'status-badge warning';
});

function showToast(msg) {
    toast.textContent = msg;
    toast.classList.remove('hidden');
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 4000);
}

// Elements for Monitor & Test Bot
const testBotBtn = document.getElementById('testBotBtn');
const tgNode = document.getElementById('tgNode');
const waNode = document.getElementById('waNode');
const flowLine = document.getElementById('flowLine');
const flowStatus = document.getElementById('flowStatus');

// Click listener Test Bot
testBotBtn.addEventListener('click', () => {
    testBotBtn.disabled = true;
    testBotBtn.textContent = 'Mengirim Test...';
    
    fetch('/api/test', { method: 'POST' })
        .then(res => {
            if (!res.ok) {
                return res.json().then(data => { throw new Error(data.error || 'Server error') });
            }
            return res.json();
        })
        .then(data => {
            if (data.success) {
                showToast('✓ Pesan uji coba berhasil dikirim ke WhatsApp!');
            } else {
                showToast('❌ Gagal: ' + (data.error || 'koneksi terputus'));
            }
        })
        .catch(err => {
            showToast('❌ Gagal: ' + err.message);
        })
        .finally(() => {
            testBotBtn.disabled = false;
            testBotBtn.textContent = 'Test Kirim Pesan WA';
        });
});

// Socket.io Events for Forwarding Animation
socket.on('forward_start', (data) => {
    tgNode.classList.add('active');
    flowLine.classList.add('active');
    flowStatus.className = 'flow-status active';
    flowStatus.textContent = `Pesan dari Grup "${data.group || 'Telegram'}" (@${data.sender || 'User'})...`;
});

socket.on('forward_end', (data) => {
    flowLine.classList.remove('active');
    
    if (data.success) {
        tgNode.classList.remove('active');
        waNode.classList.add('success');
        flowStatus.className = 'flow-status success';
        flowStatus.textContent = 'Pesan Berhasil Diteruskan ✓';
    } else {
        tgNode.classList.add('error');
        waNode.classList.add('error');
        flowStatus.className = 'flow-status error';
        flowStatus.textContent = `Gagal: ${data.error || 'WhatsApp Offline'} ❌`;
    }
    
    // Reset visual setelah 3 detik
    setTimeout(() => {
        tgNode.className = 'node-icon telegram-node';
        waNode.className = 'node-icon whatsapp-node';
        flowStatus.className = 'flow-status';
        flowStatus.textContent = 'Menunggu Pesan...';
    }, 3000);
});

