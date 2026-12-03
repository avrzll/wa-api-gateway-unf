# WA API Gateway

WhatsApp API Gateway berbasis `@whiskeysockets/baileys` dan Express.js dengan Web Admin Dashboard untuk mengelola sesi WhatsApp (menggunakan **Pairing Code**) serta meneruskan pesan masuk ke API Chatbot Backend.

---

## Fitur Utama

- **Web Admin Dashboard** (`/login` & `/`) untuk memantau status koneksi, memulai, menghentikan, me-restart, dan menghapus sesi WhatsApp.
- **Autentikasi Pairing Code** langsung dari dashboard tanpa perlu scan QR di terminal.
- **Auto-Reconnect & Session Persistence** tersimpan di direktori `src/sessions/`.
- **Integrasi Chatbot Backend** meneruskan pesan personal (non-grup) ke endpoint `CHATBOT_API_URL` dan memformat balasan secara otomatis.

---

## Prasyarat

- **Node.js** versi `18.x` atau lebih baru (disarankan **Node.js 20 LTS** atau **22 LTS**, karena menggunakan `fetch` bawaan Node.js dan ES Modules).
- **npm** (bawaan Node.js).
- **Git**.
- **Chatbot Backend API** yang aktif dan dapat diakses (default: `http://localhost:9642/chatbot/messages`).

---

## Konfigurasi Environment Variables

Aplikasi mendukung environment variable berikut:

| Variable | Default | Keterangan |
| :--- | :--- | :--- |
| `PORT` | `3000` | Port untuk Web Admin Dashboard & server Express |
| `ADMIN_PASSWORD` | `admin1234` (hash default) | Password custom untuk login admin dashboard |
| `CHATBOT_API_URL` | `http://localhost:9642/chatbot/messages` | URL endpoint API Chatbot Backend |

> **Catatan Keamanan (Admin Dashboard):**
> Kredensial login default dashboard adalah username `admin` dan password `admin1234`.
> Anda bisa mengganti password saat menjalankan aplikasi menggunakan argumen CLI `--pw` / `--password` atau environment variable `ADMIN_PASSWORD`, serta disarankan juga mengubah `AUTH_SECRET` di `index.js` sebelum deploy ke production.

---

## Opsi Argumen CLI Saat Start

Anda dapat mengatur custom port maupun mengganti password admin langsung lewat argumen CLI saat menjalankan aplikasi:

| Argumen | Keterangan | Contoh |
| :--- | :--- | :--- |
| `-p`, `--port <number>` | Mengatur port server (prioritas lebih tinggi dari `PORT`) | `--port 8080` atau `--port=8080` |
| `--pw`, `--password <text>` | Mengganti password admin dashboard saat start | `--pw rahasia123` atau `--pw=rahasia123` |
| `-h`, `--help` | Menampilkan bantuan opsi CLI | `--help` |

Contoh penggunaan:

- Langsung dengan Node.js:
  ```bash
  node index.js --port 8080 --pw passwordBaru123
  ```
- Melalui `npm start` atau `npm run dev` (tambahkan `--` sebelum argumen):
  ```bash
  npm start -- --port 8080 --pw passwordBaru123
  npm run dev -- --port 8080 --pw passwordBaru123
  ```

---

## Setup di Lokal (Development)

1. **Clone repository**
   ```bash
   git clone https://github.com/avrzll/wa-api-gateway-unf.git
   cd wa-api-gateway-unf
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Jalankan aplikasi**
   - Mode development (auto-reload dengan `nodemon`, mengabaikan perubahan di `src/sessions/`):
     ```bash
     npm run dev
     ```
   - Mode normal:
     ```bash
     npm start
     ```

   Jika ingin menggunakan custom `PORT` atau `CHATBOT_API_URL`:
   - **Windows (PowerShell):**
     ```powershell
     $env:PORT=3000
     $env:CHATBOT_API_URL="http://localhost:9642/chatbot/messages"
     npm run dev
     ```
   - **Linux / macOS:**
     ```bash
     PORT=3000 CHATBOT_API_URL="http://localhost:9642/chatbot/messages" npm run dev
     ```

4. **Akses Dashboard & Pairing WhatsApp**
   - Buka browser ke `http://localhost:3000`
   - Login menggunakan kredensial admin (`admin` / `admin1234`).
   - Masukkan nomor WhatsApp bot (pilih kode negara + nomor), lalu klik **Start** untuk mendapatkan **Pairing Code**.
   - Masukkan Pairing Code tersebut di aplikasi WhatsApp (**Perangkat Tertaut / Linked Devices** -> **Tautkan dengan nomor telepon**).

---

## Deploy di VPS (Ubuntu/Debian)

Panduan ini menggunakan **Node.js**, **PM2** (process manager), dan **Nginx** (reverse proxy opsional).

### 1. Persiapan Server

Update sistem dan install Node.js 20 LTS serta Git:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl

# Install Node.js 20 LTS via NodeSource
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Verifikasi versi
node -v
npm -v
```

Install **PM2** secara global agar aplikasi tetap berjalan di background dan otomatis menyala saat server reboot:

```bash
sudo npm install -g pm2
```

### 2. Clone & Install Project

```bash
git clone https://github.com/avrzll/wa-api-gateway-unf.git
cd wa-api-gateway-unf
npm install --omit=dev
```

*(Jika repository bersifat private, pastikan SSH key VPS sudah ditambahkan ke GitHub atau gunakan Personal Access Token saat `git clone`.)*

### 3. Jalankan dengan PM2

Jalankan aplikasi dengan environment variable atau argumen CLI yang sesuai:

```bash
CHATBOT_API_URL="http://localhost:9642/chatbot/messages" pm2 start index.js --name wa-api-gateway -- --port 3000 --pw passwordBaru123
```

Simpan konfigurasi PM2 dan aktifkan startup script:

```bash
pm2 save
pm2 startup
```
*(Jalankan perintah `sudo env PATH=...` yang ditampilkan oleh `pm2 startup` jika diminta.)*

Perintah PM2 yang sering digunakan:
- Cek status: `pm2 status`
- Lihat log: `pm2 logs wa-api-gateway`
- Restart: `pm2 restart wa-api-gateway`
- Stop: `pm2 stop wa-api-gateway`

### 4. Konfigurasi Firewall (UFW)

Jika mengakses langsung via port `3000` (tanpa Nginx):
```bash
sudo ufw allow 3000/tcp
```
Jika menggunakan Nginx (direkomendasikan), cukup buka port HTTP/HTTPS:
```bash
sudo ufw allow 'Nginx Full'
```

### 5. Reverse Proxy dengan Nginx (Opsional, Direkomendasikan)

Install Nginx:
```bash
sudo apt install -y nginx
```

Buat file konfigurasi `/etc/nginx/sites-available/wa-api-gateway`:
```nginx
server {
    listen 80;
    server_name domain-anda.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Aktifkan konfigurasi dan reload Nginx:
```bash
sudo ln -s /etc/nginx/sites-available/wa-api-gateway /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

Tambahkan SSL/HTTPS gratis dengan Certbot (jika sudah menggunakan domain):
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d domain-anda.com
```

### 6. Update Aplikasi di VPS

Saat ada pembaruan kode di GitHub:
```bash
cd wa-api-gateway-unf
git pull origin main
npm install --omit=dev
pm2 restart wa-api-gateway
```
> **Catatan:** Folder `src/sessions/` menyimpan kredensial sesi WhatsApp yang sedang aktif. Jangan menghapus folder ini saat melakukan update agar tidak perlu melakukan pairing ulang.
