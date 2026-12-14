const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  MessageFlags,
} = require('discord.js');
const CONFIG = require('../config');
const { store } = require('../store');
const { TEAM_OPTIONS, TEAM_BRANCHES, STANDALONE_FORMS, buildModalFromSpec } = require('../forms');
const { withBannerPayload } = require('../panels');
const {
  discordTimestamp,
  createPrivateThread,
  buildAnswerFields,
  safeSendDM,
} = require('../utils/helpers');

/**
 * Kullanıcının kayıtlı Roblox bilgisini log embed özeti olarak üretir.
 */
function formatUserRobloxSummary(userId) {
  const rec = store.getUser(userId);
  if (!rec || !rec.robloxUsername) return '`Kayıtlı Roblox bilgisi bulunamadı`';
  return `[${rec.robloxUsername}](https://www.roblox.com/users/${rec.robloxId}/profile) (\`${rec.ad || '-'} | ID: ${rec.robloxId}\`)`;
}

// ============================================================================
// FORM 2 | TAKIM DEĞİŞİKLİĞİ (AKIŞ A: 2 AŞAMALI YETKİLİ ONAYI)
// ============================================================================

/**
 * 1. "Başvuru Yap" butonuna basılınca özel alt başlık açar ve 1. Aşama takım seçimini gönderir.
 */
async function handleTakimStartButton(interaction) {
  if (interaction.member.roles.cache.has(CONFIG.roles.kayitsiz)) {
    return interaction.reply({
      content: `⛔ Önce <#${CONFIG.channels.panels.karakter}> kanalından **Karakter Başvurusu** yaparak kayıt olmalısınız.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  const existing = store.findActiveApplication(interaction.user.id, 'takim');
  if (existing) {
    return interaction.reply({
      content: `⏳ Zaten devam eden bir takım değişikliği başvurunuz bulunuyor: <#${existing.threadId}>`,
      flags: MessageFlags.Ephemeral,
    });
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const thread = await createPrivateThread(
    interaction.channel,
    interaction.user,
    `🔄-takim-${interaction.user.username}`
  );

  const app = store.createApplication({
    type: 'takim',
    status: 'filling_stage1',
    userId: interaction.user.id,
    userTag: interaction.user.tag,
    threadId: thread.id,
    selectedTeam: null,
    selectedSubOption: null,
    stage1Reason: null,
    answers: {},
    logChannelId: CONFIG.channels.logs.takim,
  });

  const stage1Embed = new EmbedBuilder()
    .setColor(CONFIG.colors.info)
    .setDescription(
      '# 🔄 Takım Değişikliği — 1. Aşama\n' +
      `Merhaba <@${interaction.user.id}>! Özel başvuru odanıza hoş geldiniz.\n\n` +
      '### 🎯 Adım 1: Takım Seçimi & Gerekçe\n' +
      '> Aşağıdaki menüden geçmek istediğiniz takımı seçtiğinizde **`Neden takım değişikliği yapıyorsunuz?`** sorusunun bulunduğu form otomatik olarak açılacaktır.\n\n' +
      '- ⚔️ **MTF** : Mobil Görev Güçleri\n' +
      '- 🕵️ **IA** : İstihbarat Ajansı\n' +
      '- 🔒 **ISD** : İç Güvenlik Departmanı\n' +
      '- 🚨 **RRT** : Hızlı Müdahale Ekibi\n' +
      '- 🌐 **Organizasyon Takımları** *(KGK, LHO, TSH)*\n\n' +
      '> ⏳ *1. Aşama yetkililer tarafından onaylandığında, seçtiğiniz takıma özel 2. Aşama başvuru formu doğrudan bu odada açılacaktır.*'
    )
    .setFooter({ text: `Başvuru Kodu: #${app.id} • 1. Aşama` })
    .setTimestamp();

  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId(`sel_takim_sec_${app.id}`)
    .setPlaceholder('🎯 Takım Değişikliğinde Hangi Takımı Seçeceksiniz?')
    .addOptions(TEAM_OPTIONS);

  const payload = withBannerPayload(stage1Embed, [new ActionRowBuilder().addComponents(selectMenu)]);
  await thread.send({ content: `<@${interaction.user.id}>`, ...payload });

  return interaction.editReply(`✅ Özel takım değişikliği odanız açıldı: <#${thread.id}>`);
}

/**
 * 2. Kullanıcı 1. Aşama dropdown'dan takım seçtiğinde "Neden?" modalını açar.
 */
async function handleTakimSelectMenu(interaction, appId) {
  const app = store.getApplication(appId);
  if (!app) {
    return interaction.reply({ content: '⚠️ Bu başvuru kaydı bulunamadı.', flags: MessageFlags.Ephemeral });
  }
  if (interaction.user.id !== app.userId) {
    return interaction.reply({ content: '⛔ Bu form yalnızca başvuru sahibine aittir.', flags: MessageFlags.Ephemeral });
  }
  if (app.status !== 'filling_stage1') {
    return interaction.reply({ content: '⚠️ 1. Aşama zaten tamamlandı veya kapatıldı.', flags: MessageFlags.Ephemeral });
  }

  const chosenTeam = interaction.values[0];
  store.updateApplication(app.id, { selectedTeam: chosenTeam });

  const branch = TEAM_BRANCHES[chosenTeam];
  const modal = new ModalBuilder()
    .setCustomId(`modal_takim_neden_${app.id}`)
    .setTitle(`Takım Değişikliği: ${chosenTeam.toUpperCase()}`);

  const reasonInput = new TextInputBuilder()
    .setCustomId('neden')
    .setLabel('Neden takım değişikliği yapıyorsunuz?')
    .setPlaceholder(`${branch ? branch.name : chosenTeam} ekibine geçiş gerekçenizi detaylıca açıklayın...`)
    .setStyle(TextInputStyle.Paragraph)
    .setMinLength(10)
    .setMaxLength(700)
    .setRequired(true);

  modal.addComponents(new ActionRowBuilder().addComponents(reasonInput));
  return interaction.showModal(modal);
}

/**
 * 3. 1. Aşama "Neden?" modalı gönderildiğinde yetkili ön onayına gönderir (Akış A).
 */
async function handleTakimReasonModal(interaction, appId) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const app = store.getApplication(appId);
  if (!app || app.status !== 'filling_stage1') {
    return interaction.editReply('⚠️ Bu başvuru aşaması artık aktif değil.');
  }

  const reason = interaction.fields.getTextInputValue('neden').trim();
  const branch = TEAM_BRANCHES[app.selectedTeam];

  const logChannel = await interaction.client.channels.fetch(CONFIG.channels.logs.takim).catch(() => null);
  if (!logChannel) {
    return interaction.editReply('⚠️ Takım değişikliği inceleme kanalına ulaşılamadı. Yöneticilere bildirin.');
  }

  store.updateApplication(app.id, {
    stage1Reason: reason,
    status: 'stage1_pending',
  });

  // Özel odadaki seçim mesajının menüsünü devre dışı bırak (çift gönderimi engelle)
  try {
    if (interaction.message?.editable) {
      const disabledRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`sel_takim_disabled_${app.id}`)
          .setPlaceholder(`✅ Seçildi: ${branch.name}`)
          .setDisabled(true)
          .addOptions([{ label: branch.name, value: branch.key }])
      );
      await interaction.message.edit({ components: [disabledRow] }).catch(() => {});
    }
  } catch { /* yoksay */ }

  // Özel odaya 1. Aşama bekleme mesajı gönder
  const thread = await interaction.client.channels.fetch(app.threadId).catch(() => null);
  if (thread) {
    const waitEmbed = new EmbedBuilder()
      .setColor(CONFIG.colors.warning)
      .setTitle('⏳ 1. Aşama — Yetkili Ön Onayı Bekleniyor')
      .setDescription(
        'Takım değişikliği ön başvurunuz yetkililere iletildi!\n\n' +
        `- **🎯 Seçilen Takım:** ${branch.emoji} **${branch.name}**\n` +
        `- **📝 Gerekçeniz:**\n>>> ${reason}\n\n` +
        '> 🔔 Yetkililer **1. Aşamayı onayladığında**, seçtiğiniz birime ait detaylı başvuru formu bu özel odada otomatik olarak açılacaktır.'
      )
      .setFooter({ text: `Başvuru Kodu: #${app.id} • Aşama 1/2` })
      .setTimestamp();

    await thread.send({ embeds: [waitEmbed] });
  }

  // İnceleme sunucusuna 1. Aşama logu gönder
  const logEmbed = new EmbedBuilder()
    .setColor(CONFIG.colors.info)
    .setTitle('🔄 Takım Değişikliği — 1. Aşama Ön Onay Talebi')
    .setAuthor({
      name: `${interaction.user.tag} (${interaction.user.id})`,
      iconURL: interaction.user.displayAvatarURL(),
    })
    .addFields(
      { name: '👤 Başvuran', value: `<@${interaction.user.id}> (\`${interaction.user.id}\`)`, inline: true },
      { name: '🎯 Seçilen Takım', value: `${branch.emoji} **${branch.name}**`, inline: true },
      { name: '🎮 Kayıtlı Roblox', value: formatUserRobloxSummary(interaction.user.id), inline: false },
      { name: '📅 Discord Hesap Açılma', value: `${discordTimestamp(interaction.user.createdTimestamp, 'F')} (${discordTimestamp(interaction.user.createdTimestamp, 'R')})`, inline: false },
      { name: '📝 Neden takım değişikliği yapıyorsunuz?', value: `>>> ${reason}`, inline: false }
    )
    .setFooter({ text: `Başvuru Kodu: #${app.id} • Aşama 1 Ön Onay` })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`rev_s1_approve_${app.id}`)
      .setLabel('1. Aşamayı Onayla (2. Formu Aç)')
      .setEmoji('✅')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`rev_reject_${app.id}`)
      .setLabel('Reddet')
      .setEmoji('❌')
      .setStyle(ButtonStyle.Danger)
  );

  const logMsg = await logChannel.send({
    content: `<@&${CONFIG.roles.staffPing}> — Yeni bir **Takım Değişikliği (1. Aşama)** ön onayı bekliyor!`,
    embeds: [logEmbed],
    components: [row],
  });

  store.updateApplication(app.id, { stage1LogMessageId: logMsg.id });

  return interaction.editReply('✅ 1. Aşama takım değişikliği talebiniz yetkililere gönderildi!');
}

/**
 * 4. Yetkili 1. Aşamayı onayladığında kullanıcının özel alt başlığına 2. Aşama birim panelini gönderir.
 */
async function sendTeamStage2Panel(client, app) {
  const branch = TEAM_BRANCHES[app.selectedTeam];
  const thread = await client.channels.fetch(app.threadId).catch(() => null);
  if (!thread) return false;

  if (thread.archived) {
    await thread.setArchived(false).catch(() => {});
  }

  // Tüm soruları panelde okunaklı biçimde listele
  const qLines = [];
  for (const f of branch.part1.fields) {
    qLines.push(`- ${f.fullQuestion}`);
  }
  if (branch.selectQuestion) {
    qLines.push(`- **${branch.selectQuestion.label}** *(Aşağıdaki seçim menüsünden seçilir)*`);
  }
  if (branch.part2) {
    qLines.push('\n### 📋 Ek Bölüm Soruları *(1. Bölüm sonrası açılır)*');
    for (const f of branch.part2.fields) {
      qLines.push(`- ${f.fullQuestion}`);
    }
  }

  const panelEmbed = new EmbedBuilder()
    .setColor(branch.color)
    .setDescription(
      `${branch.headerTitle}\n` +
      `> ${branch.headerSubtitle}\n\n` +
      '✅ **1. Aşama Ön Onayınız Kabul Edildi!** Şimdi aşağıdaki birim başvuru formunu doldurabilirsiniz.\n\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      `${branch.intro}\n\n` +
      '### 📝 Başvuru Soruları\n' +
      `${qLines.join('\n')}\n\n` +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      (branch.selectQuestion
        ? '> 👇 **Başlamak için aşağıdaki menüden birim/organizasyon seçiminizi yapın; 1. bölüm anketi hemen açılacaktır.**'
        : '> 👇 **Başlamak için aşağıdaki butona tıklayın.**')
    )
    .setFooter({ text: `Başvuru Kodu: #${app.id} • 2. Aşama (${branch.name})` })
    .setTimestamp();

  let actionRow;
  if (branch.selectQuestion) {
    actionRow = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`sel_branch_sub_${app.id}`)
        .setPlaceholder(branch.selectQuestion.placeholder)
        .addOptions(branch.selectQuestion.options)
    );
  } else {
    actionRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_branch_p1_${app.id}`)
        .setLabel(branch.part1.buttonLabel || 'Formu Doldur')
        .setEmoji('📝')
        .setStyle(ButtonStyle.Primary)
    );
  }

  const payload = withBannerPayload(panelEmbed, [actionRow]);
  await thread.send({ content: `<@${app.userId}> — 🎉 **1. Aşama onaylandı! 2. Aşama formunuz hazır:**`, ...payload });

  // Kullanıcıya DM ile de haber ver
  await safeSendDM(client, app.userId, {
    embeds: [
      new EmbedBuilder()
        .setColor(CONFIG.colors.success)
        .setTitle('✅ Takım Değişikliği 1. Aşama Onaylandı!')
        .setDescription(
          `**${branch.name}** için 1. aşama ön başvurunuz onaylandı.\n\n` +
          `> 👉 Özel başvuru odanıza giderek 2. aşama birim formunu doldurabilirsiniz: <#${app.threadId}>`
        )
        .setTimestamp(),
    ],
  });

  return true;
}

/**
 * 5a. MTF veya Organizasyon alt seçim menüsünden seçim yapıldığında 1. Bölüm Modalını açar.
 */
async function handleBranchSubSelect(interaction, appId) {
  const app = store.getApplication(appId);
  if (!app) return interaction.reply({ content: '⚠️ Başvuru bulunamadı.', flags: MessageFlags.Ephemeral });
  if (interaction.user.id !== app.userId) {
    return interaction.reply({ content: '⛔ Bu form yalnızca başvuru sahibine aittir.', flags: MessageFlags.Ephemeral });
  }
  if (app.status !== 'filling_part1') {
    return interaction.reply({ content: '⚠️ Bu bölüm zaten tamamlandı.', flags: MessageFlags.Ephemeral });
  }

  const branch = TEAM_BRANCHES[app.selectedTeam];
  const chosenSub = interaction.values[0];
  store.updateApplication(app.id, { selectedSubOption: chosenSub });

  const modal = buildModalFromSpec(`modal_branch_p1_${app.id}`, branch.part1);
  return interaction.showModal(modal);
}

/**
 * 5b. IA / ISD / RRT 1. Bölüm butonuna tıklandığında 1. Bölüm Modalını açar.
 */
async function handleBranchPart1Button(interaction, appId) {
  const app = store.getApplication(appId);
  if (!app) return interaction.reply({ content: '⚠️ Başvuru bulunamadı.', flags: MessageFlags.Ephemeral });
  if (interaction.user.id !== app.userId) {
    return interaction.reply({ content: '⛔ Bu form yalnızca başvuru sahibine aittir.', flags: MessageFlags.Ephemeral });
  }
  if (app.status !== 'filling_part1') {
    return interaction.reply({ content: '⚠️ Bu bölüm zaten tamamlandı.', flags: MessageFlags.Ephemeral });
  }

  const branch = TEAM_BRANCHES[app.selectedTeam];
  const modal = buildModalFromSpec(`modal_branch_p1_${app.id}`, branch.part1);
  return interaction.showModal(modal);
}

/**
 * 6. Birim 1. Bölüm Modalı gönderildiğinde -> Part 2 varsa buton açar, yoksa (ISD) loga gönderir.
 */
async function handleBranchPart1Modal(interaction, appId) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const app = store.getApplication(appId);
  if (!app || app.status !== 'filling_part1') {
    return interaction.editReply('⚠️ Bu form bölümü artık aktif değil.');
  }

  const branch = TEAM_BRANCHES[app.selectedTeam];
  const answers = { ...(app.answers || {}) };
  for (const field of branch.part1.fields) {
    answers[field.id] = interaction.fields.getTextInputValue(field.id).trim();
  }

  if (branch.part2) {
    store.updateApplication(app.id, { answers, status: 'filling_part2' });

    const thread = await interaction.client.channels.fetch(app.threadId).catch(() => null);
    if (thread) {
      const nextEmbed = new EmbedBuilder()
        .setColor(branch.color)
        .setTitle(`✅ 1. Bölüm Kaydedildi — Son Adım!`)
        .setDescription(
          `İlk bölüm cevaplarınız kaydedildi${app.selectedSubOption ? ` (Seçiminiz: **\`${app.selectedSubOption}\`**)` : ''}.\n\n` +
          '> 👇 Başvurunuzu yetkililere göndermek için aşağıdaki butona basarak **2. Bölümü** tamamlayınız.'
        )
        .setFooter({ text: `Başvuru Kodu: #${app.id} • Bölüm 2/2` })
        .setTimestamp();

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`btn_branch_p2_${app.id}`)
          .setLabel(branch.part2.buttonLabel)
          .setEmoji('📋')
          .setStyle(ButtonStyle.Success)
      );

      await thread.send({ content: `<@${app.userId}>`, embeds: [nextEmbed], components: [row] });
    }

    return interaction.editReply('✅ 1. Bölüm kaydedildi! Şimdi özel odadaki butona basarak 2. Bölümü tamamlayınız.');
  }

  // Tek bölümlük birim (ISD) -> doğrudan incelemeye gönder
  store.updateApplication(app.id, { answers, status: 'pending_review' });
  await finalizeAndSendTeamBranchLog(interaction, app, branch);
  return interaction.editReply('✅ Başvurunuz tamamlandı ve yetkililere iletildi!');
}

/**
 * 7. Birim 2. Bölüm butonuna tıklandığında 2. Bölüm Modalını açar.
 */
async function handleBranchPart2Button(interaction, appId) {
  const app = store.getApplication(appId);
  if (!app) return interaction.reply({ content: '⚠️ Başvuru bulunamadı.', flags: MessageFlags.Ephemeral });
  if (interaction.user.id !== app.userId) {
    return interaction.reply({ content: '⛔ Bu form yalnızca başvuru sahibine aittir.', flags: MessageFlags.Ephemeral });
  }
  if (app.status !== 'filling_part2') {
    return interaction.reply({ content: '⚠️ Bu bölüm zaten tamamlandı.', flags: MessageFlags.Ephemeral });
  }

  const branch = TEAM_BRANCHES[app.selectedTeam];
  const modal = buildModalFromSpec(`modal_branch_p2_${app.id}`, branch.part2);
  return interaction.showModal(modal);
}

/**
 * 8. Birim 2. Bölüm Modalı gönderildiğinde tüm cevapları inceleme kanalına gönderir.
 */
async function handleBranchPart2Modal(interaction, appId) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const app = store.getApplication(appId);
  if (!app || app.status !== 'filling_part2') {
    return interaction.editReply('⚠️ Bu form bölümü artık aktif değil.');
  }

  const branch = TEAM_BRANCHES[app.selectedTeam];
  const answers = { ...(app.answers || {}) };
  for (const field of branch.part2.fields) {
    answers[field.id] = interaction.fields.getTextInputValue(field.id).trim();
  }

  store.updateApplication(app.id, { answers, status: 'pending_review' });
  await finalizeAndSendTeamBranchLog(interaction, app, branch);
  return interaction.editReply('✅ Tüm form bölümleriniz yetkililere iletildi! Lütfen inceleme sonucunu bekleyiniz.');
}

/**
 * Takım değişikliği 2. aşama formunu özel odaya bekleme mesajı + inceleme kanalına log olarak iletir.
 */
async function finalizeAndSendTeamBranchLog(interaction, app, branch) {
  const thread = await interaction.client.channels.fetch(app.threadId).catch(() => null);
  if (thread) {
    const waitEmbed = new EmbedBuilder()
      .setColor(CONFIG.colors.warning)
      .setTitle(branch.waitingTitle)
      .setDescription(branch.waitingMessage)
      .setFooter({ text: `Başvuru Kodu: #${app.id} • İnceleme Bekliyor` })
      .setTimestamp();
    await thread.send({ embeds: [waitEmbed] });
  }

  const qaList = [];
  if (app.stage1Reason) {
    qaList.push({ question: '🔄 Takım Değişikliği Gerekçesi (1. Aşama)', answer: app.stage1Reason });
  }
  if (branch.selectQuestion && app.selectedSubOption) {
    qaList.push({ question: `🎯 ${branch.selectQuestion.label}`, answer: `**${app.selectedSubOption}**` });
  }
  for (const f of branch.part1.fields) {
    qaList.push({ question: f.fullQuestion, answer: app.answers[f.id] });
  }
  if (branch.part2) {
    for (const f of branch.part2.fields) {
      qaList.push({ question: f.fullQuestion, answer: app.answers[f.id] });
    }
  }

  const logChannel = await interaction.client.channels.fetch(CONFIG.channels.logs.takim).catch(() => null);
  if (!logChannel) {
    console.error('[Takim] İnceleme kanalı bulunamadı:', CONFIG.channels.logs.takim);
    return;
  }

  const approvedRoles = branch.resolveApprovedRoles(app);
  const rolePreview = approvedRoles.length ? approvedRoles.map(r => `<@&${r}>`).join(', ') : 'Belirtilmedi';

  const logEmbed = new EmbedBuilder()
    .setColor(branch.color)
    .setTitle(`${branch.emoji} ${branch.name} — Nihai Başvuru İncelemesi`)
    .setAuthor({
      name: `${interaction.user.tag} (${interaction.user.id})`,
      iconURL: interaction.user.displayAvatarURL(),
    })
    .setDescription(
      `> 👤 **Başvuran:** <@${interaction.user.id}> (\`${interaction.user.id}\`)\n` +
      `> 🎮 **Kayıtlı Roblox:** ${formatUserRobloxSummary(interaction.user.id)}\n` +
      `> 📅 **Discord Hesabı:** ${discordTimestamp(interaction.user.createdTimestamp, 'F')} (${discordTimestamp(interaction.user.createdTimestamp, 'R')})\n` +
      `> 🎖️ **Onayda Verilecek Rol:** ${rolePreview}`
    )
    .addFields(buildAnswerFields(qaList))
    .setFooter({ text: `Başvuru Kodu: #${app.id} • Durum: Nihai İnceleme Bekliyor` })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`rev_approve_${app.id}`)
      .setLabel('Onayla & Rol Ver')
      .setEmoji('✅')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`rev_reject_${app.id}`)
      .setLabel('Reddet')
      .setEmoji('❌')
      .setStyle(ButtonStyle.Danger)
  );

  const logMsg = await logChannel.send({
    content: `<@&${CONFIG.roles.staffPing}> — Yeni bir **${branch.name}** başvurusu inceleme bekliyor!`,
    embeds: [logEmbed],
    components: [row],
  });

  store.updateApplication(app.id, { logMessageId: logMsg.id });
}

// ============================================================================
// FORMLAR 3, 4, 5, 6 | O5, SUBAY, ÜST DÜZEY KOMUTAN (PAŞA), YETKİLİ
// ============================================================================

/**
 * Bağımsız başvuru paneli butonuna basıldığında 1. Bölüm modalını hemen açar.
 */
async function handleStandaloneStartButton(interaction, formKey) {
  const form = STANDALONE_FORMS[formKey];
  if (!form) return;

  if (interaction.member.roles.cache.has(CONFIG.roles.kayitsiz)) {
    return interaction.reply({
      content: `⛔ Önce <#${CONFIG.channels.panels.karakter}> kanalından **Karakter Başvurusu** yaparak kayıt olmalısınız.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  const existing = store.findActiveApplication(interaction.user.id, formKey);
  if (existing) {
    return interaction.reply({
      content: `⏳ Zaten devam eden bir **${form.name}** başvurunuz bulunuyor: <#${existing.threadId}>`,
      flags: MessageFlags.Ephemeral,
    });
  }

  const modal = buildModalFromSpec(`modal_std_p1_${formKey}`, form.part1);
  return interaction.showModal(modal);
}

/**
 * Bağımsız form 1. Bölüm modalı gönderildiğinde özel alt başlık açar:
 * - Part 2 varsa (Subay, Paşa, Yetkili) özel alt başlığa 2. Bölüm butonunu gönderir.
 * - Part 2 yoksa (O5) doğrudan inceleme kanalına gönderir.
 */
async function handleStandalonePart1Modal(interaction, formKey) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const form = STANDALONE_FORMS[formKey];
  if (!form) return interaction.editReply('⚠️ Form bulunamadı.');

  const existing = store.findActiveApplication(interaction.user.id, formKey);
  if (existing) {
    return interaction.editReply(`⏳ Zaten aktif bir başvurunuz bulunuyor: <#${existing.threadId}>`);
  }

  const answers = {};
  for (const field of form.part1.fields) {
    answers[field.id] = interaction.fields.getTextInputValue(field.id).trim();
  }

  const thread = await createPrivateThread(
    interaction.channel,
    interaction.user,
    `${form.emoji}-${formKey}-${interaction.user.username}`
  );

  const app = store.createApplication({
    type: formKey,
    status: form.part2 ? 'filling_part2' : 'pending_review',
    userId: interaction.user.id,
    userTag: interaction.user.tag,
    threadId: thread.id,
    answers,
    logChannelId: form.logChannelId,
  });

  if (form.part2) {
    const part2Questions = form.part2.fields.map(f => `- ${f.fullQuestion}`).join('\n');
    const step2Embed = new EmbedBuilder()
      .setColor(form.color)
      .setDescription(
        `# ${form.emoji} ${form.name} — 2. Bölüm\n` +
        `Merhaba <@${interaction.user.id}>! 1. Bölüm cevaplarınız başarıyla kaydedildi.\n\n` +
        '### 📋 Kalan Sorular\n' +
        `${part2Questions}\n\n` +
        '> 👇 Başvurunuzu tamamlamak ve yetkililere iletmek için aşağıdaki butona tıklayın.'
      )
      .setFooter({ text: `Başvuru Kodu: #${app.id} • Bölüm 2/2` })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_std_p2_${app.id}`)
        .setLabel(form.part2.buttonLabel)
        .setEmoji('📋')
        .setStyle(ButtonStyle.Success)
    );

    const payload = withBannerPayload(step2Embed, [row]);
    await thread.send({ content: `<@${interaction.user.id}>`, ...payload });

    return interaction.editReply(
      `✅ 1. Bölüm kaydedildi! Özel alt başlığınızda 2. Bölümü tamamlayarak başvurunuzu gönderin: <#${thread.id}>`
    );
  }

  // Tek bölümlük form (O5)
  await finalizeAndSendStandaloneLog(interaction, app, form);
  return interaction.editReply(`✅ **${form.name}** başarıyla yetkililere iletildi! Özel alt başlığınız: <#${thread.id}>`);
}

/**
 * Bağımsız form 2. Bölüm butonuna basıldığında 2. Bölüm modalını açar.
 */
async function handleStandalonePart2Button(interaction, appId) {
  const app = store.getApplication(appId);
  if (!app) return interaction.reply({ content: '⚠️ Başvuru bulunamadı.', flags: MessageFlags.Ephemeral });
  if (interaction.user.id !== app.userId) {
    return interaction.reply({ content: '⛔ Bu form yalnızca başvuru sahibine aittir.', flags: MessageFlags.Ephemeral });
  }
  if (app.status !== 'filling_part2') {
    return interaction.reply({ content: '⚠️ Bu bölüm zaten tamamlandı.', flags: MessageFlags.Ephemeral });
  }

  const form = STANDALONE_FORMS[app.type];
  const modal = buildModalFromSpec(`modal_std_p2_${app.id}`, form.part2);
  return interaction.showModal(modal);
}

/**
 * Bağımsız form 2. Bölüm modalı gönderildiğinde tüm cevapları inceleme kanalına gönderir.
 */
async function handleStandalonePart2Modal(interaction, appId) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const app = store.getApplication(appId);
  if (!app || app.status !== 'filling_part2') {
    return interaction.editReply('⚠️ Bu form bölümü artık aktif değil.');
  }

  const form = STANDALONE_FORMS[app.type];
  const answers = { ...(app.answers || {}) };
  for (const field of form.part2.fields) {
    answers[field.id] = interaction.fields.getTextInputValue(field.id).trim();
  }

  store.updateApplication(app.id, { answers, status: 'pending_review' });
  await finalizeAndSendStandaloneLog(interaction, app, form);
  return interaction.editReply(`✅ **${form.name}** başarıyla tamamlandı ve yetkililere iletildi!`);
}

/**
 * Bağımsız form (O5 / Subay / Paşa / Yetkili) için bekleme mesajı + yetkili logu gönderir.
 */
async function finalizeAndSendStandaloneLog(interaction, app, form) {
  const thread = await interaction.client.channels.fetch(app.threadId).catch(() => null);
  if (thread) {
    const waitEmbed = new EmbedBuilder()
      .setColor(CONFIG.colors.warning)
      .setTitle(form.waitingTitle)
      .setDescription(form.waitingMessage)
      .setFooter({ text: `Başvuru Kodu: #${app.id} • İnceleme Bekliyor` })
      .setTimestamp();
    await thread.send({ embeds: [waitEmbed] });
  }

  const qaList = [];
  for (const f of form.part1.fields) {
    qaList.push({ question: f.fullQuestion, answer: app.answers[f.id] });
  }
  if (form.part2) {
    for (const f of form.part2.fields) {
      qaList.push({ question: f.fullQuestion, answer: app.answers[f.id] });
    }
  }

  const logChannel = await interaction.client.channels.fetch(form.logChannelId).catch(() => null);
  if (!logChannel) {
    console.error(`[${form.key}] İnceleme kanalı bulunamadı:`, form.logChannelId);
    return;
  }

  const rolePreview = form.approvedRoles.map(r => `<@&${r}>`).join(', ');

  const logEmbed = new EmbedBuilder()
    .setColor(form.color)
    .setTitle(`${form.emoji} ${form.name} — İnceleme Bekliyor`)
    .setAuthor({
      name: `${interaction.user.tag} (${interaction.user.id})`,
      iconURL: interaction.user.displayAvatarURL(),
    })
    .setDescription(
      `> 👤 **Başvuran:** <@${interaction.user.id}> (\`${interaction.user.id}\`)\n` +
      `> 🎮 **Kayıtlı Roblox:** ${formatUserRobloxSummary(interaction.user.id)}\n` +
      `> 📅 **Discord Hesabı:** ${discordTimestamp(interaction.user.createdTimestamp, 'F')} (${discordTimestamp(interaction.user.createdTimestamp, 'R')})\n` +
      `> 🎖️ **Onayda Verilecek Rol:** ${rolePreview}`
    )
    .addFields(buildAnswerFields(qaList))
    .setFooter({ text: `Başvuru Kodu: #${app.id} • Durum: İnceleme Bekliyor` })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`rev_approve_${app.id}`)
      .setLabel('Onayla & Rol Ver')
      .setEmoji('✅')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`rev_reject_${app.id}`)
      .setLabel('Reddet')
      .setEmoji('❌')
      .setStyle(ButtonStyle.Danger)
  );

  const logMsg = await logChannel.send({
    content: `<@&${CONFIG.roles.staffPing}> — Yeni bir **${form.name}** inceleme bekliyor!`,
    embeds: [logEmbed],
    components: [row],
  });

  store.updateApplication(app.id, { logMessageId: logMsg.id });
}

module.exports = {
  handleTakimStartButton,
  handleTakimSelectMenu,
  handleTakimReasonModal,
  sendTeamStage2Panel,
  handleBranchSubSelect,
  handleBranchPart1Button,
  handleBranchPart1Modal,
  handleBranchPart2Button,
  handleBranchPart2Modal,
  handleStandaloneStartButton,
  handleStandalonePart1Modal,
  handleStandalonePart2Button,
  handleStandalonePart2Modal,
};
