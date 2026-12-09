require('dotenv').config();
const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder,
  EmbedBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');

const TOKEN = process.env.BOT_TOKEN; // <-- bot token değişkeni
if (!TOKEN) { console.error('BOT_TOKEN .env dosyasında tanımlı değil!'); process.exit(1); }

// [başlık, [roller]]  -> tek tek benzersiz emoji + renk atanır
const GRUPLAR = [
  ['Genel', ['Baş komutan','Teğmen','Orgeneral','Korgeneral','Tümgeneral','Tuğgeneral','Albay','Yarbay','Binbaşı','Yüzbaşı','Paşa','Başçavuş','Kıdemli Başçavuş','Üstçavuş','Çavuş','Onbaşı','Uzman','Kıdemli Er','Er','Acemi']],
  ['LHO', ['Baş Komutan','Yardımcı Genel Müdür','Genelkurmay Başkanı','Genelkurmay Başkan Yardımcısı','Yüksek Komutan','Takım Komutanı','Takım Lideri','Binbaşı','Yüzbaşı','Onbaşı',
    'Ordu Subayı','Ordu Çavuşu','Ordu Astsubayı','Seçkin Savaşçılar','Seçkin Askeri Birlikleri','Seçkin Ordu Operatörü','Seçkin Er','Kıdemli Er','Er','Acemi',
    'TONE-LP1','ZOWS-TU4','BTOW-AS2','STOW-MA3','DPOS-AJ5']],
  ['KGK', ['Yüksek Komutan','Yardımcı Yüksek Komutan','Genelkurmay Başkanı','Genelkurmay Başkan Yardımcısı / Yüksek Komutanlık Görevlisi','General','Korgeneral','Tümgeneral','Tuğgeneral','Albay','Yarbay','Binbaşı','Kaptan','Üsteğmen','Teğmen','Astsubay','Başçavuş','Çavuş','Onbaşı','Birinci Sınıf Er','Er','Acemi']],
  ['LS', ['Baş Komutan','Baş Muhafız','Yüksek Konsey Üyesi','Konsey Direktörü','Kurul Müdürü','Yardımcı Kurul Müdürü','Yüksek Muhafız','Kıdemli Muhafız','Muhafız','Kıdemli Elin Üyesi','Elin Üyesi','Gizli Operatör','Yeni El']],
  ['MTF', ['Seçkin Görev Gücü Lideri','Seçkin Görev Gücü Teğmeni','Seçkin Görev Gücü Çavuşu','Görev Gücü Lideri','Görev Gücü Teğmeni','Görev Gücü Çavuşu','Elit Operatör','Kıdemli Operatör','Operatör','Yeni Üye','A-1','B-7','E-11','N-7','U-11','D-14','S-11']],
  ['IA', ['İstihbarat Başkanı','İstihbarat Direktörü','İstihbarat Başkan Yardımcısı','Kıdemli Saha Görevlisi','Saha Sorumlusu','Saha Ajanı','Gizli Ajan','Yardımcı Ajan']],
  ['ISD', ['İç Güvenlik Müdürü','Baş Amir','Kıdemli Amir','Amir','Özel Ajan','Dahili Ajan','Giriş Görevlisi']],
  ['RRT', ['Baş Komutan','Komutan','Filo Komutanı','Filo Lideri','Takım Lideri','Takım Teğmeni','Taktiksel Operatör','Adaylı Operatör','Acemi']],
];

// Her rol için benzersiz emoji havuzu (sırayla kullanılır)
const EMOJI = Array.from(new Set((
  '👑🎖️🏅🥇🥈🥉⭐🌟💫✨🔥⚡🌊🛡️⚔️🗡️🏹🔱🐍🦅🦈🐺🦁🐯🐻🦊🐉🦂🕷️🦇🐙🦉🦄🐲🐊🦏🐘🦍🐅🐆🦌🐎🦬🐗🦖🦕🐋🐬🦭🐧🐦‍⬛🦜🦚🦢🕊️🪖🎯🚀✈️🚁🚢⚓🧭🗺️🔭🔬💎🔮🧿📡🛰️💣🧨🔫🪓🔒🔑🗝️🕵️🚨📛🧪☢️☣️⚙️🔧🧲💡🔦🧱🏰🏯🗼🌋🏔️❄️🌲🌴🔰⚜️🎗️🏆📜📌📍🧩🎲♟️🃏🎭🧠👁️🦾💀☠️👻👹🤖👽🌑🌙☀️🌈🌪️🌀💥☄️🪐🌠'
).match(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu)));

function renk(i, n) { // her rol farklı renk (altın oran ile ton dağılımı)
  const h = (i * 0.61803398875) % 1, s = 0.65 + (i % 3) * 0.1, l = 0.5 + (i % 2) * 0.08;
  const f = k => { const a = s * Math.min(l, 1 - l), t = (k + h * 12) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(t - 3, 9 - t, 1)))); };
  return (f(0) << 16) | (f(8) << 8) | f(4);
}

const liste = [];
GRUPLAR.forEach(([g, rs]) => rs.forEach(r => liste.push(g === 'Genel' ? r : `${g} | ${r}`)));
const roller = liste.map((ad, i) => ({
  name: `${EMOJI[i % EMOJI.length]} ${ad}`.slice(0, 100), color: renk(i + 1), i }));

const komutlar = [
  new SlashCommandBuilder().setName('rols').setDescription('Sunucudaki rolleri sırasıyla gösterir'),
  new SlashCommandBuilder().setName('yap').setDescription('Rol listesini tek seferde oluşturur')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),
].map(c => c.toJSON());

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once('clientReady', async c => {
  await new REST().setToken(TOKEN).put(Routes.applicationCommands(c.user.id), { body: komutlar });
  console.log(`${c.user.tag} hazır.`);
});

client.on('interactionCreate', async it => {
  if (!it.isChatInputCommand() || !it.guild) return;

  if (it.commandName === 'rols') {
    await it.guild.roles.fetch();
    const sirali = [...it.guild.roles.cache.values()]
      .filter(r => r.id !== it.guild.id && !r.managed)
      .sort((a, b) => b.position - a.position);
    const satirlar = sirali.map((r, n) => `${n + 1}. ${r}`);
    const parcalar = []; let cur = '';
    for (const s of satirlar) { if ((cur + s).length > 3900) { parcalar.push(cur); cur = ''; } cur += s + '\n'; }
    if (cur) parcalar.push(cur);
    const embedler = (parcalar.length ? parcalar : ['Rol yok.']).slice(0, 10).map((p, k) =>
      new EmbedBuilder().setColor(0xFF0000).setTitle(k === 0 ? '📜 Roller' : '📜 Roller (devam)').setDescription(p));
    return it.reply({ embeds: embedler });
  }

  if (it.commandName === 'yap') {
    if (!it.memberPermissions.has(PermissionFlagsBits.ManageRoles))
      return it.reply({ content: 'Yetkin yok.', flags: MessageFlags.Ephemeral });
    await it.deferReply({ flags: MessageFlags.Ephemeral });
    let ok = 0, hata = 0;
    for (const r of roller) {
      try { await it.guild.roles.create({ name: r.name, color: r.color, hoist: false, mentionable: false }); ok++; }
      catch (e) { hata++; console.error(r.name, e.message); }
    }
    return it.editReply(`✅ ${ok} rol oluşturuldu, ❌ ${hata} hata.`);
  }
});

client.login(TOKEN);
