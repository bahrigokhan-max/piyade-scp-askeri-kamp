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
const { TEAM_BRANCHES, STANDALONE_FORMS } = require('../forms');
const { sendTeamStage2Panel } = require('./applications');
const {
  formatNickname,
  isReviewStaff,
  closePrivateThread,
  safeSendDM,
} = require('../utils/helpers');

// Aynı anda iki yetkilinin aynı butona basmasını önleyen kilit seti
const processingIds = new Set();

function disabledStatusRow(label, style) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('rev_done_disabled')
      .setLabel(label)
      .setStyle(style)
      .setDisabled(true)
  );
}

/**
 * Form 2 — 1. Aşama Ön Onay Butonu (Akış A)
 */
async function handleStage1Approve(interaction, appId) {
  if (!isReviewStaff(interaction.member)) {
    return interaction.reply({
      content: `⛔ Bu işlemi yalnızca <@&${CONFIG.roles.staffPing}> yetkilileri yapabilir.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (processingIds.has(appId)) {
    return interaction.reply({ content: '⏳ Bu başvuru şu an başka bir yetkili tarafından işleniyor.', flags: MessageFlags.Ephemeral });
  }

  const app = store.getApplication(appId);
  if (!app || app.status !== 'stage1_pending') {
    return interaction.reply({ content: '⚠️ Bu ön onay talebi zaten sonuçlandırılmış.', flags: MessageFlags.Ephemeral });
  }

  processingIds.add(appId);
  try {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    store.updateApplication(app.id, {
      status: 'filling_part1',
      stage1ApprovedBy: interaction.user.id,
      stage1ApprovedAt: new Date().toISOString(),
    });

    const sent = await sendTeamStage2Panel(interaction.client, app);

    // Log mesajını güncelle
    const oldEmbed = interaction.message.embeds[0];
    const updatedEmbed = EmbedBuilder.from(oldEmbed)
      .setColor(CONFIG.colors.success)
      .addFields({
        name: '✅ 1. Aşama Kararı',
        value: `Onaylayan: <@${interaction.user.id}> — 2. Aşama birim formu kullanıcıya gönderildi.`,
        inline: false,
      })
      .setFooter({ text: `Başvuru Kodu: #${app.id} • 1. Aşama Onaylandı` });

    await interaction.message.edit({
      embeds: [updatedEmbed],
      components: [disabledStatusRow(`✅ 1. Aşama Onaylandı (${interaction.user.username})`, ButtonStyle.Success)],
    });

    if (!sent) {
      return interaction.editReply('⚠️ 1. Aşama onaylandı ancak kullanıcının özel alt başlığına ulaşılamadı.');
    }
    return interaction.editReply('✅ 1. Aşama onaylandı! Seçilen birimin 2. Aşama başvuru formu kullanıcının özel odasına gönderildi.');
  } finally {
    processingIds.delete(appId);
  }
}

/**
 * Nihai Onay Butonu (Form 1, Form 2 Aşama 2, Form 3, 4, 5, 6)
 */
async function handleFinalApprove(interaction, appId) {
  if (!isReviewStaff(interaction.member)) {
    return interaction.reply({
      content: `⛔ Bu işlemi yalnızca <@&${CONFIG.roles.staffPing}> yetkilileri yapabilir.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (processingIds.has(appId)) {
    return interaction.reply({ content: '⏳ Bu başvuru şu an başka bir yetkili tarafından işleniyor.', flags: MessageFlags.Ephemeral });
  }

  const app = store.getApplication(appId);
  if (!app || app.status !== 'pending_review') {
    return interaction.reply({ content: '⚠️ Bu başvuru zaten sonuçlandırılmış veya henüz tamamlanmamış.', flags: MessageFlags.Ephemeral });
  }

  processingIds.add(appId);
  try {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const mainGuild = await interaction.client.guilds.fetch(CONFIG.guilds.main).catch(() => null);
    if (!mainGuild) {
      return interaction.editReply('⚠️ Ana sunucuya ulaşılamadı!');
    }

    const member = await mainGuild.members.fetch(app.userId).catch(() => null);
    if (!member) {
      store.updateApplication(app.id, { status: 'failed_user_left' });
      return interaction.editReply('⚠️ Başvuran kullanıcı ana sunucudan ayrıldığı için roller verilemedi.');
    }

    const addedRoleIds = [];
    const removedRoleIds = [];
    const notes = [];
    let appLabel = 'Başvuru';

    if (app.type === 'karakter') {
      appLabel = 'Karakter Başvurusu';
      const newNick = formatNickname(app.ad, app.roblox.username);

      // Takma ad değiştir
      try {
        await member.setNickname(newNick, `Karakter başvurusu onaylandı (${interaction.user.tag})`);
      } catch (err) {
        notes.push(`Takma ad değiştirilemedi (yetki/hiyerarşi): ${err.message}`);
      }

      // Üye + Takımsız + Güvenlik Departmanı ver, Kayıtsız al
      const toAdd = [CONFIG.roles.uye, CONFIG.roles.takimsiz, CONFIG.roles.guvenlikDep];
      for (const rId of toAdd) {
        try {
          await member.roles.add(rId, `Karakter başvurusu onaylandı (${interaction.user.tag})`);
          addedRoleIds.push(rId);
        } catch (err) {
          notes.push(`Rol verilemedi (<@&${rId}>): ${err.message}`);
        }
      }

      if (member.roles.cache.has(CONFIG.roles.kayitsiz)) {
        try {
          await member.roles.remove(CONFIG.roles.kayitsiz, 'Karakter başvurusu onaylandı');
          removedRoleIds.push(CONFIG.roles.kayitsiz);
        } catch (err) {
          notes.push(`Kayıtsız rolü alınamadı: ${err.message}`);
        }
      }

      // Kullanıcının Roblox bilgilerini kalıcı /data/users.json dosyasına kaydet
      store.upsertUser(app.userId, {
        userTag: member.user.tag,
        ad: app.ad,
        nickname: newNick,
        robloxId: app.roblox.id,
        robloxUsername: app.roblox.username,
        robloxDisplayName: app.roblox.displayName,
        robloxProfileUrl: app.roblox.profileUrl,
        avatarUrl: app.roblox.avatarUrl,
        registeredAt: new Date().toISOString(),
        approvedBy: interaction.user.id,
      });
    } else if (app.type === 'takim') {
      const branch = TEAM_BRANCHES[app.selectedTeam];
      appLabel = `${branch.name}${app.selectedSubOption ? ` (${app.selectedSubOption})` : ''}`;
      const toAdd = branch.resolveApprovedRoles(app);

      for (const rId of toAdd) {
        try {
          await member.roles.add(rId, `${appLabel} başvurusu onaylandı (${interaction.user.tag})`);
          addedRoleIds.push(rId);
        } catch (err) {
          notes.push(`Rol verilemedi (<@&${rId}>): ${err.message}`);
        }
      }

      // Takıma giren kullanıcıdan Takımsız rolünü otomatik kaldır
      if (branch.removeTakimsiz && member.roles.cache.has(CONFIG.roles.takimsiz)) {
        try {
          await member.roles.remove(CONFIG.roles.takimsiz, `${appLabel} onaylandı`);
          removedRoleIds.push(CONFIG.roles.takimsiz);
        } catch (err) {
          notes.push(`Takımsız rolü kaldırılamadı: ${err.message}`);
        }
      }
    } else if (STANDALONE_FORMS[app.type]) {
      const form = STANDALONE_FORMS[app.type];
      appLabel = form.name;

      for (const rId of form.approvedRoles) {
        try {
          await member.roles.add(rId, `${form.name} onaylandı (${interaction.user.tag})`);
          addedRoleIds.push(rId);
        } catch (err) {
          notes.push(`Rol verilemedi (<@&${rId}>): ${err.message}`);
        }
      }
    }

    // Verilen ve alınan rolleri botun /data klasörüne kalıcı kaydet!
    store.recordRoleChange({
      discordId: app.userId,
      addedRoleIds,
      removedRoleIds,
      source: app.type,
      staffId: interaction.user.id,
      note: appLabel,
    });

    store.updateApplication(app.id, {
      status: 'approved',
      approvedBy: interaction.user.id,
      approvedAt: new Date().toISOString(),
      grantedRoles: addedRoleIds,
    });

    // Yetkili log embed'ini güncelle (yeşil + butonlar kapalı)
    const oldEmbed = interaction.message.embeds[0];
    const rolesSummary = addedRoleIds.length ? addedRoleIds.map(r => `<@&${r}>`).join(', ') : 'Yok';
    const updatedEmbed = EmbedBuilder.from(oldEmbed)
      .setColor(CONFIG.colors.success)
      .addFields({
        name: '✅ Başvuru Onaylandı',
        value:
          `- **Onaylayan Yetkili:** <@${interaction.user.id}>\n` +
          `- **Verilen Roller:** ${rolesSummary}` +
          (notes.length ? `\n- **⚠️ Uyarılar:** ${notes.join(' | ')}` : ''),
        inline: false,
      })
      .setFooter({ text: `Başvuru Kodu: #${app.id} • Onaylandı` });

    await interaction.message.edit({
      embeds: [updatedEmbed],
      components: [disabledStatusRow(`✅ Onaylandı (${interaction.user.username})`, ButtonStyle.Success)],
    });

    // Kullanıcıya DM + Özel Alt Başlık bildirimi ve Alt Başlığı Kapatma
    const userEmbed = new EmbedBuilder()
      .setColor(CONFIG.colors.success)
      .setTitle(`🎉 ${appLabel} Onaylandı!`)
      .setDescription(
        `Tebrikler <@${app.userId}>!\n\n` +
        `**${appLabel}** başvurunuz yetkililer tarafından **onaylandı**.\n\n` +
        (addedRoleIds.length ? `- **🎖️ Verilen Roller:** ${rolesSummary}\n` : '') +
        (app.type === 'karakter' ? `- **🏷️ Yeni Takma Adınız:** \`${formatNickname(app.ad, app.roblox.username)}\`\n` : '') +
        '\n> 🔒 *İşlem tamamlandığı için bu başvuru alt başlığı kapatılmıştır.*'
      )
      .setFooter({ text: 'SCP Askeri Kampı • Başvuru Sistemi' })
      .setTimestamp();

    await safeSendDM(interaction.client, app.userId, { embeds: [userEmbed] });
    await closePrivateThread(interaction.client, app.threadId, { content: `<@${app.userId}>`, embeds: [userEmbed] });

    return interaction.editReply(
      `✅ Başvuru onaylandı, roller verildi ve \`/data\` kayıtlarına işlendi!` +
      (notes.length ? `\n⚠️ Notlar:\n- ${notes.join('\n- ')}` : '')
    );
  } finally {
    processingIds.delete(appId);
  }
}

/**
 * Reddet butonuna basıldığında yetkiliye "Neden reddedildi?" modalını açar.
 */
async function handleRejectButton(interaction, appId) {
  if (!isReviewStaff(interaction.member)) {
    return interaction.reply({
      content: `⛔ Bu işlemi yalnızca <@&${CONFIG.roles.staffPing}> yetkilileri yapabilir.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  const app = store.getApplication(appId);
  if (!app || (app.status !== 'pending_review' && app.status !== 'stage1_pending')) {
    return interaction.reply({ content: '⚠️ Bu başvuru zaten sonuçlandırılmış.', flags: MessageFlags.Ephemeral });
  }

  const modal = new ModalBuilder()
    .setCustomId(`modal_reject_reason_${app.id}_${interaction.message.id}`)
    .setTitle('Başvuruyu Reddet');

  const reasonInput = new TextInputBuilder()
    .setCustomId('red_sebebi')
    .setLabel('Neden reddedildi?')
    .setPlaceholder('Reddedilme sebebini açık ve net bir şekilde yazınız...')
    .setStyle(TextInputStyle.Paragraph)
    .setMinLength(3)
    .setMaxLength(800)
    .setRequired(true);

  modal.addComponents(new ActionRowBuilder().addComponents(reasonInput));
  return interaction.showModal(modal);
}

/**
 * Yetkili "Neden reddedildi?" modalını gönderdiğinde çalışır.
 */
async function handleRejectModal(interaction, appId, logMessageId) {
  if (processingIds.has(appId)) {
    return interaction.reply({ content: '⏳ Bu başvuru şu an işleniyor.', flags: MessageFlags.Ephemeral });
  }

  const app = store.getApplication(appId);
  if (!app || (app.status !== 'pending_review' && app.status !== 'stage1_pending')) {
    return interaction.reply({ content: '⚠️ Bu başvuru zaten sonuçlandırılmış.', flags: MessageFlags.Ephemeral });
  }

  processingIds.add(appId);
  try {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const reason = interaction.fields.getTextInputValue('red_sebebi').trim();
    const wasStage1 = app.status === 'stage1_pending';

    store.updateApplication(app.id, {
      status: 'rejected',
      rejectedBy: interaction.user.id,
      rejectedAt: new Date().toISOString(),
      rejectReason: reason,
    });

    let appLabel = 'Başvuru';
    if (app.type === 'karakter') appLabel = 'Karakter Başvurusu';
    else if (app.type === 'takim') {
      const branch = TEAM_BRANCHES[app.selectedTeam];
      appLabel = `${branch ? branch.name : 'Takım Değişikliği'}${wasStage1 ? ' (1. Aşama)' : ''}`;
    } else if (STANDALONE_FORMS[app.type]) {
      appLabel = STANDALONE_FORMS[app.type].name;
    }

    // İnceleme kanalındaki log mesajını güncelle (kırmızı + butonlar kapalı)
    try {
      const msg = await interaction.channel.messages.fetch(logMessageId).catch(() => null);
      if (msg && msg.embeds[0]) {
        const updatedEmbed = EmbedBuilder.from(msg.embeds[0])
          .setColor(CONFIG.colors.danger)
          .addFields({
            name: '❌ Başvuru Reddedildi',
            value: `- **Reddeden Yetkili:** <@${interaction.user.id}>\n- **Red Sebebi:**\n>>> ${reason}`,
            inline: false,
          })
          .setFooter({ text: `Başvuru Kodu: #${app.id} • Reddedildi` });

        await msg.edit({
          embeds: [updatedEmbed],
          components: [disabledStatusRow(`❌ Reddedildi (${interaction.user.username})`, ButtonStyle.Danger)],
        });
      }
    } catch (err) {
      console.error('[Review Reject] Log mesajı güncellenemedi:', err.message);
    }

    const rejectEmbed = new EmbedBuilder()
      .setColor(CONFIG.colors.danger)
      .setTitle(`❌ ${appLabel} Reddedildi`)
      .setDescription(
        `Merhaba <@${app.userId}>,\n\n` +
        `**${appLabel}** başvurunuz yetkililer tarafından incelendi ve maalesef **reddedildi**.\n\n` +
        `### 📌 Red Sebebi\n>>> ${reason}\n\n` +
        '> 🔄 Eksiklerinizi gidererek dilediğiniz zaman tekrar başvuru yapabilirsiniz.\n' +
        '> 🔒 *İşlem tamamlandığı için başvuru alt başlığınız kapatılmıştır.*'
      )
      .setFooter({ text: `SCP Askeri Kampı • Başvuru Kodu: #${app.id}` })
      .setTimestamp();

    // 1. Kullanıcıya DM gönder
    await safeSendDM(interaction.client, app.userId, { embeds: [rejectEmbed] });

    // 2. Form 1 (Karakter Başvurusu) ise ayrıca reddedilme bildirim kanalına etiketleyerek gönder
    if (app.type === 'karakter') {
      try {
        const redChannel = await interaction.client.channels.fetch(CONFIG.channels.notifications.karakterRed).catch(() => null);
        if (redChannel) {
          await redChannel.send({
            content: `<@${app.userId}>`,
            embeds: [rejectEmbed],
          });
        }
      } catch (err) {
        console.error('[Karakter Reject] Bildirim kanalına gönderilemedi:', err.message);
      }
    }

    // 3. Özel alt başlığa red sebebini gönder ve alt başlığı kapat
    await closePrivateThread(interaction.client, app.threadId, {
      content: `<@${app.userId}>`,
      embeds: [rejectEmbed],
    });

    return interaction.editReply('❌ Başvuru reddedildi; kullanıcıya bildirim gönderildi ve özel alt başlık kapatıldı.');
  } finally {
    processingIds.delete(appId);
  }
}

module.exports = {
  handleStage1Approve,
  handleFinalApprove,
  handleRejectButton,
  handleRejectModal,
};
