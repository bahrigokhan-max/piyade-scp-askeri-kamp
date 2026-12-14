const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  MessageFlags,
} = require('discord.js');
const CONFIG = require('../config');
const { store } = require('../store');
const { resolveRobloxProfile } = require('../utils/roblox');
const { checkProfanity } = require('../utils/profanity');
const {
  discordTimestamp,
  createPrivateThread,
  safeSendDM,
} = require('../utils/helpers');

/**
 * Sunucuya yeni gelen üyeye otomatik Kayıtsız rolü verir ve kaydeder.
 */
async function handleMemberJoin(member) {
  if (member.guild.id !== CONFIG.guilds.main) return;
  try {
    await member.roles.add(CONFIG.roles.kayitsiz, 'Yeni üye: otomatik Kayıtsız rolü');
    store.recordRoleChange({
      discordId: member.id,
      addedRoleIds: [CONFIG.roles.kayitsiz],
      source: 'auto_join',
      note: 'Sunucuya yeni katılım',
    });
  } catch (err) {
    console.error(`[Join] Kayıtsız rolü verilemedi (${member.id}):`, err.message);
  }
}

/**
 * Otomatik reddedilme bildirimini hem DM'ye hem de reddedilme kanalına gönderir.
 */
async function sendAutoRejectionNotice(client, user, reason, ad, robloxInput) {
  const rejectEmbed = new EmbedBuilder()
    .setColor(CONFIG.colors.danger)
    .setTitle('❌ Karakter Başvurunuz Otomatik Reddedildi')
    .setDescription(
      `Merhaba <@${user.id}>,\n\n` +
      'Karakter doğrulama başvurunuz sistem kontrollerinden geçemediği için **otomatik olarak reddedilmiştir**.\n\n' +
      `### 📌 Red Sebebi\n> ${reason}\n\n` +
      '### 📄 Girilen Bilgiler\n' +
      `- **Ad:** \`${ad}\`\n` +
      `- **Roblox Girdisi:** \`${robloxInput}\`\n\n` +
      '> 🔄 Bilgilerinizi düzelterek tekrar başvuru yapabilirsiniz.'
    )
    .setFooter({ text: 'SCP Askeri Kampı • Otomatik Doğrulama Sistemi' })
    .setTimestamp();

  await safeSendDM(client, user.id, { embeds: [rejectEmbed] });

  try {
    const redChannel = await client.channels.fetch(CONFIG.channels.notifications.karakterRed).catch(() => null);
    if (redChannel) {
      await redChannel.send({
        content: `<@${user.id}>`,
        embeds: [rejectEmbed],
      });
    }
  } catch (err) {
    console.error('[Karakter AutoReject] Bildirim kanalına gönderilemedi:', err.message);
  }
}

/**
 * FORM 1 — Butona tıklandığında çalışır.
 */
async function handleKarakterButton(interaction) {
  const member = interaction.member;

  // Sadece Kayıtsız rolüne sahip üyeler basabilir
  if (!member.roles.cache.has(CONFIG.roles.kayitsiz)) {
    return interaction.reply({
      content: `⛔ Bu butonu yalnızca <@&${CONFIG.roles.kayitsiz}> rolüne sahip kayıtsız üyeler kullanabilir.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  // Aktif bekleyen başvurusu var mı?
  const existing = store.findActiveApplication(interaction.user.id, 'karakter');
  if (existing) {
    return interaction.reply({
      content: `⏳ Zaten incelemede olan bir karakter başvurunuz bulunuyor: ${existing.threadId ? `<#${existing.threadId}>` : 'Beklemede'}`,
      flags: MessageFlags.Ephemeral,
    });
  }

  const modal = new ModalBuilder()
    .setCustomId('modal_karakter')
    .setTitle('SCP Askeri Kampı | Karakter Başvurusu');

  const adInput = new TextInputBuilder()
    .setCustomId('ad')
    .setLabel('Adın nedir?')
    .setPlaceholder('Gerçek veya RP adınızı girin (küfür/argo yasaktır)')
    .setStyle(TextInputStyle.Short)
    .setMinLength(2)
    .setMaxLength(24)
    .setRequired(true);

  const robloxInput = new TextInputBuilder()
    .setCustomId('roblox')
    .setLabel('Roblox kullanıcı adın nedir?')
    .setPlaceholder('Kullanıcı adı, ID veya profil linki (örn: roblox.com/users/...)')
    .setStyle(TextInputStyle.Short)
    .setMinLength(1)
    .setMaxLength(120)
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder().addComponents(adInput),
    new ActionRowBuilder().addComponents(robloxInput)
  );

  return interaction.showModal(modal);
}

/**
 * FORM 1 — Modal gönderildiğinde çalışır.
 */
async function handleKarakterModal(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const member = interaction.member;
  if (!member.roles.cache.has(CONFIG.roles.kayitsiz)) {
    return interaction.editReply('⛔ Bu formu yalnızca kayıtsız üyeler gönderebilir.');
  }

  const existing = store.findActiveApplication(interaction.user.id, 'karakter');
  if (existing) {
    return interaction.editReply(`⏳ Zaten incelemede olan bir başvurunuz var: <#${existing.threadId}>`);
  }

  const ad = interaction.fields.getTextInputValue('ad').trim();
  const robloxRaw = interaction.fields.getTextInputValue('roblox').trim();

  // 1. İSTİSNA: Sadece "Ad" alanında küfür / argo kontrolü (Roblox nick için geçerli değildir!)
  const profanityCheck = checkProfanity(ad);
  if (profanityCheck.flagged) {
    store.createApplication({
      type: 'karakter',
      status: 'auto_rejected',
      userId: interaction.user.id,
      userTag: interaction.user.tag,
      ad,
      robloxRaw,
      rejectReason: profanityCheck.reason,
    });
    await sendAutoRejectionNotice(interaction.client, interaction.user, profanityCheck.reason, ad, robloxRaw);
    return interaction.editReply(
      `❌ **Başvurunuz otomatik olarak reddedildi!**\n> Sebep: ${profanityCheck.reason}\n> Lütfen uygun bir ad ile tekrar başvuru yapınız.`
    );
  }

  // 2. İSTİSNA: Roblox profili doğrulama (link / ID / nick) + yasaklı kontrolü
  const robloxRes = await resolveRobloxProfile(robloxRaw);
  if (robloxRes.status !== 'ok') {
    const autoReason = robloxRes.reason || 'Roblox profili doğrulanamadı veya hesap yasaklı.';
    store.createApplication({
      type: 'karakter',
      status: 'auto_rejected',
      userId: interaction.user.id,
      userTag: interaction.user.tag,
      ad,
      robloxRaw,
      roblox: robloxRes.user || null,
      rejectReason: autoReason,
    });
    await sendAutoRejectionNotice(interaction.client, interaction.user, autoReason, ad, robloxRaw);
    return interaction.editReply(
      `❌ **Başvurunuz otomatik olarak reddedildi!**\n> Sebep: ${autoReason}\n> Geçerli ve yasaklı olmayan bir Roblox hesabı (nick, ID veya profil linki) ile tekrar deneyiniz.`
    );
  }

  // İnceleme kanalını kontrol et
  const logChannelId = CONFIG.channels.logs.karakter;
  if (!logChannelId) {
    console.error('[Karakter] KARAKTER_LOG_CHANNEL_ID tanımlı değil!');
    return interaction.editReply(
      '⚠️ Başvuru inceleme kanalı (`KARAKTER_LOG_CHANNEL_ID`) henüz yapılandırılmamış. Lütfen bir yöneticiye bildirin.'
    );
  }

  const logChannel = await interaction.client.channels.fetch(logChannelId).catch(() => null);
  if (!logChannel) {
    console.error(`[Karakter] İnceleme kanalı bulunamadı: ${logChannelId}`);
    return interaction.editReply(
      '⚠️ İnceleme kanalına ulaşılamadı. Botun inceleme sunucusunda bulunduğundan ve yetkisi olduğundan emin olun.'
    );
  }

  // Kullanıcıya özel alt başlık aç ("Başvurunuz inceleniyor")
  const thread = await createPrivateThread(
    interaction.channel,
    interaction.user,
    `🪪-kayit-${interaction.user.username}`
  );

  const app = store.createApplication({
    type: 'karakter',
    status: 'pending_review',
    userId: interaction.user.id,
    userTag: interaction.user.tag,
    threadId: thread.id,
    ad,
    robloxRaw,
    roblox: robloxRes.user,
    logChannelId,
  });

  // Özel alt başlığa bekleme mesajı gönder
  const waitingEmbed = new EmbedBuilder()
    .setColor(CONFIG.colors.warning)
    .setTitle('⏳ Başvurunuz İnceleniyor')
    .setDescription(
      `Merhaba <@${interaction.user.id}>, karakter doğrulama başvurunuz başarıyla alındı ve **yetkililere iletildi**!\n\n` +
      '### 📋 Başvuru Özeti\n' +
      `- **👤 Adınız:** \`${ad}\`\n` +
      `- **🎮 Roblox Kullanıcı Adı:** [\`${robloxRes.user.username}\`](${robloxRes.user.profileUrl})\n` +
      `- **🆔 Roblox ID:** \`${robloxRes.user.id}\`\n\n` +
      '> 🔔 Yetkililer başvurunuzu incelediğinde size hem buradan hem de DM üzerinden bilgi verilecektir.\n' +
      '> 🔒 *İşlem tamamlandığında bu özel alt başlık otomatik olarak kapatılacaktır.*'
    )
    .setThumbnail(robloxRes.user.avatarUrl || interaction.user.displayAvatarURL())
    .setFooter({ text: `Başvuru Kodu: #${app.id}` })
    .setTimestamp();

  await thread.send({ content: `<@${interaction.user.id}>`, embeds: [waitingEmbed] });

  // Ayrı sunucudaki inceleme kanalına yetkili etiketli detaylı log gönder
  const discordCreatedFull = discordTimestamp(interaction.user.createdTimestamp, 'F');
  const discordCreatedRel = discordTimestamp(interaction.user.createdTimestamp, 'R');
  const robloxCreatedText = robloxRes.user.created
    ? `${discordTimestamp(robloxRes.user.created, 'F')} (${discordTimestamp(robloxRes.user.created, 'R')})`
    : 'Bilinmiyor';

  const logEmbed = new EmbedBuilder()
    .setColor(CONFIG.colors.primary)
    .setTitle('🪪 Yeni Karakter Başvurusu — İnceleme Bekliyor')
    .setAuthor({
      name: `${interaction.user.tag} (${interaction.user.id})`,
      iconURL: interaction.user.displayAvatarURL(),
    })
    .setDescription(
      `> 👤 **Başvuran:** <@${interaction.user.id}> (\`${interaction.user.id}\`)\n` +
      `> 🔗 **Roblox Profili:** [${robloxRes.user.username}](${robloxRes.user.profileUrl})`
    )
    .addFields(
      { name: '📝 Formda Girilen Ad', value: `\`${ad}\``, inline: true },
      { name: '🎮 Roblox Kullanıcı Adı', value: `\`${robloxRes.user.username}\``, inline: true },
      { name: '🆔 Roblox ID', value: `\`${robloxRes.user.id}\``, inline: true },
      { name: '🏷️ Görünen Ad (Display)', value: `\`${robloxRes.user.displayName}\``, inline: true },
      { name: '🔎 Doğrulama Türü', value: `\`${robloxRes.user.inputSource.toUpperCase()}\``, inline: true },
      { name: '✅ Ban Durumu', value: '`Temiz (Yasaklı Değil)`', inline: true },
      { name: '📅 Discord Hesap Açılma Tarihi', value: `${discordCreatedFull}\n(${discordCreatedRel})`, inline: false },
      { name: '📅 Roblox Hesap Açılma Tarihi', value: robloxCreatedText, inline: false },
      { name: '✨ Onayda Uygulanacak Takma Ad', value: `\`${ad} | ${robloxRes.user.username}\``, inline: false }
    )
    .setFooter({ text: `Başvuru Kodu: #${app.id} • Durum: İnceleme Bekliyor` })
    .setTimestamp();

  // Roblox karakter fotoğrafını büyük göster
  if (robloxRes.user.avatarUrl) {
    logEmbed.setImage(robloxRes.user.avatarUrl);
  }

  const actionRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`rev_approve_${app.id}`)
      .setLabel('Onayla')
      .setEmoji('✅')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`rev_reject_${app.id}`)
      .setLabel('Reddet')
      .setEmoji('❌')
      .setStyle(ButtonStyle.Danger)
  );

  const logMsg = await logChannel.send({
    content: `<@&${CONFIG.roles.staffPing}> — Yeni bir **Karakter Başvurusu** inceleme bekliyor!`,
    embeds: [logEmbed],
    components: [actionRow],
  });

  store.updateApplication(app.id, { logMessageId: logMsg.id });

  return interaction.editReply(
    `✅ **Karakter başvurunuz başarıyla gönderildi!**\n> Özel inceleme alt başlığınız açıldı: <#${thread.id}>`
  );
}

module.exports = {
  handleMemberJoin,
  handleKarakterButton,
  handleKarakterModal,
};
