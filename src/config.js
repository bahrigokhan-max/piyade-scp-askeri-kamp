const path = require('path');
const fs = require('fs');

// Railway'de /data volume'u bağlı ve yazılabilirse otomatik /data kullanır, yoksa ./data klasörüne yazar
function resolveDataDir() {
  if (process.env.DATA_DIR) return path.resolve(process.env.DATA_DIR);
  if (process.platform !== 'win32' && fs.existsSync('/data')) {
    try {
      fs.accessSync('/data', fs.constants.W_OK);
      return '/data';
    } catch {
      console.warn('⚠️ /data mevcut ancak yazma izni yok; geçici olarak ./data kullanılacak.');
    }
  }
  return path.join(__dirname, '..', 'data');
}

const CONFIG = {
  guilds: {
    main: '1572682758424240168',
    review: '1581738878061256948',
  },

  channels: {
    panels: {
      karakter: '1582038638059986984',
      takim: '1582038865428877504',
      o5: '1582038826283434034',
      subay: '1582038799293222973',
      pasa: '1582038774479851530',
      yetkili: '1582038914947088435',
    },
    notifications: {
      karakterRed: '1581395975212241110',
    },
    logs: {
      // Karakter başvurusu inceleme kanalı ID'sini buraya veya Railway'de KARAKTER_LOG_CHANNEL_ID olarak yazın
      karakter: process.env.KARAKTER_LOG_CHANNEL_ID || '',
      takim: '1581757780786811016',
      o5: '1581753237810192614',
      subay: '1581756996896555039',
      pasa: '1581756830239952966',
      yetkili: '1581753351262183515',
    },
  },

  roles: {
    // İnceleme sunucusunda loglara etiketlenecek yetkili rolü
    staffPing: '1582070840193974273', // SCP YETKİLİSİ

    // Form 1 (Karakter Başvurusu)
    kayitsiz: '1581372802186092736',
    uye: '1572939751948943400',
    takimsiz: '1573801609794691082',
    guvenlikDep: '1582041487565394022',

    // Form 2 — MTF Birimleri
    mtf: {
      'A-1': '1580257451792539758',
      'B-7': '1580257452585259088',
      'E-11': '1580257454023774329',
      'N-7': '1580257454862631294',
      'U-11': '1580257456158937101',
      'D-14': '1580257457601781771',
      'S-9': '1580257459753328823',
      'E-9': '1582049010737221803',
    },

    // Form 2 — Diğer Birimler
    ia: '1580257468360171672',      // IA | Yardımcı Ajan
    isd: '1580257474726862881',     // ISD | Giriş Görevlisi
    rrt: '1580257485082861629',     // RRT | Acemi

    // Form 2 — Organizasyon Takımları
    org: {
      KGK: '1580257425246654674',   // KGK | Acemi
      LHO: '1580257399783039129',   // LHO | Acemi
      TSH: '1580257442778972231',   // TSH | Yeni El
    },

    // Form 3, 4, 5, 6
    o5: '1572931459604553759',      // O5
    subay: '1582062096533950516',   // Astsubay
    pasa: '1580257367742746817',    // Paşa
    yetkili: '1582068757348622476', // Yetkili
  },

  colors: {
    primary: 0xFF6B00,    // SCP Piyade Turuncusu
    danger: 0xE74C3C,     // Kırmızı
    success: 0x2ECC71,    // Yeşil
    warning: 0xF39C12,    // Amber
    info: 0x3498DB,       // Mavi
    dark: 0x2B2D31,       // Koyu Gri
    gold: 0xF1C40F,       // Altın
    purple: 0x9B59B6,     // Mor
    redList: 0xFF0000,    // /rols kırmızı
  },

  bannerPath: path.join(__dirname, '..', 'assets', 'banner.png'),
  dataDir: resolveDataDir(),
};

module.exports = CONFIG;
