const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const CONFIG = require('./config');
const { createBannerAttachment } = require('./utils/helpers');

/**
 * Tüm panellerin altına büyük banner görselini otomatik ekler.
 */
function withBannerPayload(embed, components) {
  const attachment = createBannerAttachment();
  if (attachment) {
    embed.setImage('attachment://banner.png');
  }
  return {
    embeds: [embed],
    components,
    files: attachment ? [attachment] : [],
  };
}

/**
 * FORM 1 | KARAKTER BAŞVURUSU PANELİ
 */
function buildKarakterPanel() {
  const embed = new EmbedBuilder()
    .setColor(CONFIG.colors.primary)
    .setDescription(
      '# SCP Askeri Kampı | Karakter Başvurusu\n' +
      '> 🪪 **Roblox Hesap Doğrulama & Personel Kayıt Merkezi**\n\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      '## 📋 Nasıl Kayıt Olunur?\n' +
      '- **1️⃣ Butona Tıkla:** Aşağıdaki **`📝 Karakter Başvurusu Yap`** butonuna bas.\n' +
      '- **2️⃣ Bilgilerini Gir:** Açılan formda **Adını** ve **Roblox Hesabını** eksiksiz yaz.\n' +
      '  - Roblox bilgisini `Kullanıcı Adı`, `Kullanıcı ID` veya `Profil Linki` olarak girebilirsin.\n' +
      '- **3️⃣ Otomatik Kontrol:** Bot Roblox profilini anında kontrol eder ve karakter fotoğrafınla birlikte inceleme formunu yetkililere iletir.\n' +
      '- **4️⃣ Özel Alt Başlık:** Başvurun gönderilince sana özel bir **inceleme alt başlığı** açılır. İşlem tamamlanınca otomatik kapatılır.\n' +
      '- **5️⃣ Onay & Roller:** Yetkili onayından sonra takma adın **`Ad | RobloxNick`** olarak güncellenir ve başlangıç rollerin tanımlanır.\n\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      '## 📜 Kayıt Kuralları\n' +
      '> 🚫 **Küfür, argo veya uygunsuz ad** girilen başvurular sistem tarafından **otomatik reddedilir**.\n' +
      '> 🔍 **Bulunamayan veya yasaklı (banned) Roblox hesapları** otomatik olarak **reddedilir**.\n' +
      '> 👤 Bu butonu yalnızca <@&' + CONFIG.roles.kayitsiz + '> rolüne sahip kayıtsız üyeler kullanabilir.\n' +
      '> 🔒 Her üyenin Roblox hesabı sunucu veri tabanına kalıcı olarak kaydedilir; başkasının hesabıyla kayıt olmak yasaktır.\n' +
      '> ⏳ Onay sürecinde yetkilileri etiketleyip rahatsız etmeyiniz.\n\n' +
      '### 🎖️ Onay Sonrası Verilecek Roller\n' +
      '• <@&' + CONFIG.roles.uye + '>  •  <@&' + CONFIG.roles.takimsiz + '>  •  <@&' + CONFIG.roles.guvenlikDep + '>'
    )
    .setFooter({ text: 'SCP Askeri Kampı • Karakter Doğrulama Sistemi' })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('btn_karakter_basvur')
      .setLabel('Karakter Başvurusu Yap')
      .setEmoji('🪪')
      .setStyle(ButtonStyle.Success)
  );

  return withBannerPayload(embed, [row]);
}

/**
 * FORM 2 | TAKIM DEĞİŞİKLİĞİ BAŞVURUSU PANELİ
 */
function buildTakimPanel() {
  const embed = new EmbedBuilder()
    .setColor(CONFIG.colors.info)
    .setDescription(
      '# 🔄 SCP Askeri Kampı | Takım Değişikliği Başvurusu\n' +
      '> 🎯 **Birim & Organizasyon Geçiş Merkezi**\n\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      '## 🏛️ Başvuru Yapabileceğiniz Birimler\n' +
      '- ⚔️ **MTF** — `Mobil Görev Güçleri` *(A-1, N-7, E-11, B-7, U-11, S-9, D-14, E-9)*\n' +
      '- 🕵️ **IA** — `İstihbarat Ajansı` *(Internal Affairs)*\n' +
      '- 🔒 **ISD** — `İç Güvenlik Departmanı` *(Internal Security Department)*\n' +
      '- 🚨 **RRT** — `Hızlı Müdahale Ekibi` *(Rapid Response Team)*\n' +
      '- 🌐 **Organizasyon Takımları** — `KGK (GOC)` • `LHO` • `TSH (Yılanın Eli)`\n\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      '## 📌 Başvuru Süreci (2 Aşamalı)\n' +
      '> **1️⃣ Aşama (Ön Onay):** `Başvuru Yap` butonuna basınca sana özel bir alt başlık açılır. Geçmek istediğin takımı ve sebebini gönderirsin; yetkililer ön onay verir.\n' +
      '> **2️⃣ Aşama (Birim Formu):** Ön onay alındığında seçtiğin birime özel detaylı başvuru formu özel odanda açılır.\n' +
      '> **3️⃣ Nihai Karar:** Yetkililer birim formunu inceler; onaylanırsa seçtiğin birimin rolü otomatik olarak verilir!\n\n' +
      '> ⚠️ *Başvuruların tüm adımları yalnızca senin ve yetkililerin görebileceği özel alt başlıkta gerçekleşir.*'
    )
    .setFooter({ text: 'SMC • Takım Değişikliği & Birim Transfer Sistemi' })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('btn_takim_basvur')
      .setLabel('Başvuru Yap')
      .setEmoji('🔄')
      .setStyle(ButtonStyle.Primary)
  );

  return withBannerPayload(embed, [row]);
}

/**
 * FORM 3 | O5 BAŞVURUSU PANELİ
 */
function buildO5Panel() {
  const embed = new EmbedBuilder()
    .setColor(CONFIG.colors.purple)
    .setDescription(
      '# 👁️ SMC | O5 KONSEYİ BAŞVURUSU\n' +
      '> 🏛️ **THE O5 COUNCIL — TOP SECRET APPLICATION**\n\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      '## 📜 Başvuru Hakkında\n' +
      'SMC bünyesindeki en üst karar organı olan **O5 Konseyi**\'ne katılmak isteyen deneyimli adayların aşağıdaki soruları dürüst ve eksiksiz şekilde yanıtlaması gerekmektedir.\n\n' +
      '### 📝 Form İçeriği\n' +
      '- `1.` SMC içerisinde hangi görevlerde bulundun?\n' +
      '- `2.` Neden O5 Konseyi\'ne katılmak istiyorsun?\n' +
      '- `3.` O5 Konseyi\'nin sorumlulukları sence nelerdir?\n' +
      '- `4.` Bir komutan görevini kötüye kullanırsa nasıl davranırsın?\n' +
      '- `5.` Günün hangi saatlerinde aktif olabilirsiniz? *(3-10 aralığı)*\n\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      '> 🔒 *Başvurular gizlilik çerçevesinde üst yönetim tarafından incelenir.*\n' +
      '> 🎖️ Onaylanırsa verilecek rol: <@&' + CONFIG.roles.o5 + '>'
    )
    .setFooter({ text: 'SMC — O5 Council Command • Gizli Başvuru Sistemi' })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('btn_form_o5')
      .setLabel('O5 Başvurusu Yap')
      .setEmoji('👁️')
      .setStyle(ButtonStyle.Primary)
  );

  return withBannerPayload(embed, [row]);
}

/**
 * FORM 4 | SUBAY BAŞVURUSU PANELİ
 */
function buildSubayPanel() {
  const embed = new EmbedBuilder()
    .setColor(0x2980B9)
    .setDescription(
      '# 🎖️ SMC | SUBAY BAŞVURU FORMU\n' +
      '> ⚔️ **OFFICER APPLICATION**\n\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      '## 📋 Başvuru Hakkında\n' +
      'SMC bünyesinde **subay** olarak görev almak isteyen adayların **2 bölümlük** başvuru formunu eksiksiz yanıtlaması gerekmektedir.\n\n' +
      '### 🗂️ Bölüm 1 — Temel & Liderlik Soruları\n' +
      '- `1.` Yaşınız kaçtır? *(Yalnızca yetkililer görebilir.)*\n' +
      '- `2.` Daha önce subaylık veya yönetim deneyiminiz oldu mu?\n' +
      '- `3.` Neden subay olmak istiyorsunuz?\n' +
      '- `4.` Bir subayın temel görevleri nelerdir?\n' +
      '- `5.` Emrinizdeki personellerin disiplinini nasıl sağlarsınız?\n\n' +
      '### 🗂️ Bölüm 2 — Ek Yeterlilik Formu\n' +
      '- `6.` Personeller arasında anlaşmazlık yaşanırsa nasıl çözersiniz?\n' +
      '- `7.` Organizasyonunuza ne gibi katkılar sağlayabilirsiniz?\n' +
      '- `8.` Günlük aktiflik süreniz ne kadar?\n\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      '> ⚠️ *Başvurular ilgili organizasyonun üst yönetimi tarafından değerlendirilecektir. Başvurunun gönderilmesi doğrudan subay rütbesi kazanıldığı anlamına gelmez.*\n' +
      '> 🎖️ Onaylanırsa verilecek rol: <@&' + CONFIG.roles.subay + '>'
    )
    .setFooter({ text: 'SMC — Officer Command • Subay Başvuru Sistemi' })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('btn_form_subay')
      .setLabel('Subay Başvurusu Yap')
      .setEmoji('🎖️')
      .setStyle(ButtonStyle.Primary)
  );

  return withBannerPayload(embed, [row]);
}

/**
 * FORM 5 | ÜST DÜZEY KOMUTAN (PAŞA) BAŞVURUSU PANELİ
 */
function buildPasaPanel() {
  const embed = new EmbedBuilder()
    .setColor(CONFIG.colors.gold)
    .setDescription(
      '# ⭐ SMC | ÜST DÜZEY KOMUTAN BAŞVURUSU\n' +
      '> 👑 **HIGH COMMAND / GENERAL APPLICATION**\n\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      '## 📋 Başvuru Hakkında\n' +
      'SMC bünyesinde **üst düzey komutanlık (Paşa)** görevine aday olan kişilerin **2 aşamalı** başvuru formunu eksiksiz yanıtlaması gerekmektedir.\n\n' +
      '### I. ADAY BİLGİLERİ & II. DENEYİM VE LİDERLİK\n' +
      '- `1.` Yaşınız kaçtır? *(Yalnızca üst yönetim görebilir.)*\n' +
      '- `2.` Şu anki organizasyonunuz ve rütbeniz nedir?\n' +
      '- `3.` Daha önce komutanlık veya üst düzey yönetim görevi yaptınız mı?\n' +
      '- `4.` Neden Paşa olmak istiyorsunuz?\n' +
      '- `5.` Bir organizasyonu yönetirken nelere dikkat edersiniz?\n\n' +
      '### III. SORUMLULUK VE PLANLAMA *(2. Bölüm)*\n' +
      '- `6.` Personeller arasında anlaşmazlık yaşanırsa nasıl çözersiniz?\n' +
      '- `7.` Organizasyonun gelişmesi için hangi çalışmaları yapmayı planlıyorsunuz?\n' +
      '- `8.` Aktif olmayan veya görevlerini yerine getirmeyen personellerle nasıl ilgilenirsiniz?\n' +
      '- `9.` Günlük ve haftalık ne kadar aktif olabilirsiniz?\n\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      '> ⚠️ *Başvurular O5 Konseyi ve yetkili üst yönetim tarafından değerlendirilecektir. Başvurunun gönderilmesi doğrudan Paşa rütbesi kazanıldığı anlamına gelmez.*\n' +
      '> 👑 Onaylanırsa verilecek rol: <@&' + CONFIG.roles.pasa + '>'
    )
    .setFooter({ text: 'SMC — High Command • Üst Düzey Komutanlık Sistemi' })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('btn_form_pasa')
      .setLabel('Üst Düzey Komutan Başvurusu')
      .setEmoji('⭐')
      .setStyle(ButtonStyle.Primary)
  );

  return withBannerPayload(embed, [row]);
}

/**
 * FORM 6 | YETKİLİ BAŞVURU FORMU PANELİ
 */
function buildYetkiliPanel() {
  const embed = new EmbedBuilder()
    .setColor(CONFIG.colors.danger)
    .setDescription(
      '# 🛡️ SMC | YETKİLİ BAŞVURU FORMU\n' +
      '> ⚖️ **STAFF / AUTHORITY APPLICATION**\n\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      '## 📋 Başvuru Hakkında\n' +
      'SMC yönetiminde görev almak isteyen adayların **2 bölümlük (10 soruluk)** başvuru formunu eksiksiz yanıtlaması gerekmektedir.\n\n' +
      '### I. ADAY BİLGİLERİ & II. DENEYİM VE YÖNETİM\n' +
      '- `1.` Yaşınız kaçtır? *(Yalnızca üst yönetim görebilir.)*\n' +
      '- `2.` SMC\'deki organizasyonunuz ve rütbeniz nedir?\n' +
      '- `3.` Daha önce yetkililik deneyiminiz oldu mu?\n' +
      '- `4.` Neden SMC\'de yetkili olmak istiyorsunuz?\n' +
      '- `5.` Bir oyuncu kural ihlali yaparsa nasıl hareket edersiniz?\n\n' +
      '### III. AKTİFLİK VE SORUMLULUK *(2. Bölüm)*\n' +
      '- `6.` İki personel arasında anlaşmazlık yaşanırsa nasıl çözersiniz?\n' +
      '- `7.` Günlük ne kadar aktif olabilirsiniz?\n' +
      '- `8.` SMC yönetimine ne gibi katkılar sağlayabilirsiniz?\n' +
      '- `9.` Yetkilerinizi kötüye kullanmamak için nasıl davranırsınız?\n' +
      '- `10.` SMC yönetim kurallarına ve yetki sınırlarına uymayı kabul ediyor musunuz?\n\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      '> ⚠️ *Başvurular üst yönetim tarafından değerlendirilecektir. Başvurunun gönderilmesi doğrudan yetkili olacağınız anlamına gelmez.*\n' +
      '> 🛡️ Onaylanırsa verilecek rol: <@&' + CONFIG.roles.yetkili + '>'
    )
    .setFooter({ text: 'SMC — High Command & Management • Yetkili Başvuru Sistemi' })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('btn_form_yetkili')
      .setLabel('Yetkili Başvurusu Yap')
      .setEmoji('🛡️')
      .setStyle(ButtonStyle.Danger)
  );

  return withBannerPayload(embed, [row]);
}

const PANEL_BUILDERS = {
  karakter: { channelId: CONFIG.channels.panels.karakter, label: 'Karakter Başvurusu', build: buildKarakterPanel },
  takim: { channelId: CONFIG.channels.panels.takim, label: 'Takım Değişikliği', build: buildTakimPanel },
  o5: { channelId: CONFIG.channels.panels.o5, label: 'O5 Başvurusu', build: buildO5Panel },
  subay: { channelId: CONFIG.channels.panels.subay, label: 'Subay Başvurusu', build: buildSubayPanel },
  pasa: { channelId: CONFIG.channels.panels.pasa, label: 'Üst Düzey Komutan (Paşa)', build: buildPasaPanel },
  yetkili: { channelId: CONFIG.channels.panels.yetkili, label: 'Yetkili Başvurusu', build: buildYetkiliPanel },
};

module.exports = {
  withBannerPayload,
  buildKarakterPanel,
  buildTakimPanel,
  buildO5Panel,
  buildSubayPanel,
  buildPasaPanel,
  buildYetkiliPanel,
  PANEL_BUILDERS,
};
