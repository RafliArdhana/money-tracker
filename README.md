# Money Tracker

Aplikasi pencatat pengeluaran pribadi (PWA) yang sinkron dua arah dengan Google Sheets.
Seluruh data tetap di Google Sheet milik pemakai; repo ini hanya berisi kode, tanpa data keuangan.

## Pakai di HP
Buka https://rafliardhana.github.io/money-tracker/ di HP, lalu menu browser > Tambahkan ke layar utama.

## Sekali setup: OAuth Client ID
1. console.cloud.google.com > buat project baru.
2. APIs & Services > Library > aktifkan "Google Sheets API".
3. OAuth consent screen: User type External, isi nama aplikasi, tambahkan email Anda sebagai Test user.
4. Credentials > Create credentials > OAuth client ID > Web application.
   Authorized JavaScript origins: https://rafliardhana.github.io
5. Salin Client ID, tempel di layar pertama aplikasi.
