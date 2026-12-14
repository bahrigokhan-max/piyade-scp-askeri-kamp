require('dotenv').config();
const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  MessageFlags,
} = require('discord.js');
const CONFIG = require('./src/config');
const { COMMAND_DEFINITIONS, handleSlashCommand } = require('./src/commands');
const {
  handleMemberJoin,
  handleKarakterButton,
  handleKarakterModal,
} = require('./src/handlers/verification');
const {
  handleTakimStartButton,
  handleTakimSelectMenu,
  handleTakimReasonModal,
  handleBranchSubSelect,
  handleBranchPart1Button,
  handleBranchPart1Modal,
  handleBranchPart2Button,
  handleBranchPart2Modal,
  handleStandaloneStartButton,
  handleStandalonePart1Modal,
  handleStandalonePart2Button,
  handleStandalonePart2Modal,
} = require('./src/handlers/applications');
const {
  handleStage1Approve,
  handleFinalApprove,
  handleRejectButton,
  handleRejectModal,
} = require('./src/handlers/review');

const TOKEN = (process.env.BOT_TOKEN || '').trim();
if (!TOKEN || TOKEN === 'BURAYA_TOKEN_YAZ') {
  console.error('❌ BOT_TOKEN ortam değişkeni tanımlı değil veya örnek değerde kalmış! Railway Variables bölümünden BOT_TOKEN değerini girin.');
  process.exit(1);
}

console.log(`🚀 SCP Askeri Kampı Bot başlatılıyor... (Node ${process.version}, Veri dizini: ${CONFIG.dataDir})`);

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
  ],
});

client.once('clientReady', async c => {
  console.log(`🤖 ${c.user.tag} aktif! Veri dizini: ${CONFIG.dataDir}`);
  if (!CONFIG.channels.logs.karakter) {
    console.warn('⚠️ UYARI: KARAKTER_LOG_CHANNEL_ID tanımlı değil! Form 1 inceleme logları gönderilemez.');
  }

  try {
    await new REST({ version: '10' })
      .setToken(TOKEN)
      .put(Routes.applicationCommands(c.user.id), { body: COMMAND_DEFINITIONS });
    console.log(`✅ ${COMMAND_DEFINITIONS.length} slash komutu senkronize edildi (/rols, /panel-kur, /kayit-sorgu).`);
  } catch (err) {
    console.error('❌ Slash komutları kaydedilemedi:', err);
  }
});

// Ana sunucuya yeni gelen üyeye otomatik Kayıtsız rolü ver
client.on('guildMemberAdd', member => {
  handleMemberJoin(member).catch(err => console.error('[guildMemberAdd]', err));
});

// Tüm etkileşimlerin (Slash, Buton, Select Menu, Modal) merkezi yönlendiricisi
client.on('interactionCreate', async interaction => {
  try {
    // 1. Slash Komutları
    if (interaction.isChatInputCommand()) {
      if (!interaction.guild) {
        return interaction.reply({ content: 'Bu komut yalnızca sunucuda kullanılabilir.', flags: MessageFlags.Ephemeral });
      }
      return await handleSlashCommand(interaction);
    }

    // 2. Butonlar
    if (interaction.isButton()) {
      const id = interaction.customId;

      if (id === 'btn_karakter_basvur') return await handleKarakterButton(interaction);
      if (id === 'btn_takim_basvur') return await handleTakimStartButton(interaction);

      if (id.startsWith('btn_form_')) {
        const formKey = id.slice('btn_form_'.length);
        return await handleStandaloneStartButton(interaction, formKey);
      }
      if (id.startsWith('btn_branch_p1_')) {
        return await handleBranchPart1Button(interaction, id.slice('btn_branch_p1_'.length));
      }
      if (id.startsWith('btn_branch_p2_')) {
        return await handleBranchPart2Button(interaction, id.slice('btn_branch_p2_'.length));
      }
      if (id.startsWith('btn_std_p2_')) {
        return await handleStandalonePart2Button(interaction, id.slice('btn_std_p2_'.length));
      }

      // İnceleme sunucusu yetkili butonları
      if (id.startsWith('rev_s1_approve_')) {
        return await handleStage1Approve(interaction, id.slice('rev_s1_approve_'.length));
      }
      if (id.startsWith('rev_approve_')) {
        return await handleFinalApprove(interaction, id.slice('rev_approve_'.length));
      }
      if (id.startsWith('rev_reject_')) {
        return await handleRejectButton(interaction, id.slice('rev_reject_'.length));
      }
      return;
    }

    // 3. Seçim Menüleri (StringSelectMenu)
    if (interaction.isStringSelectMenu()) {
      const id = interaction.customId;

      if (id.startsWith('sel_takim_sec_')) {
        return await handleTakimSelectMenu(interaction, id.slice('sel_takim_sec_'.length));
      }
      if (id.startsWith('sel_branch_sub_')) {
        return await handleBranchSubSelect(interaction, id.slice('sel_branch_sub_'.length));
      }
      return;
    }

    // 4. Modallar (Anket Formları)
    if (interaction.isModalSubmit()) {
      const id = interaction.customId;

      if (id === 'modal_karakter') return await handleKarakterModal(interaction);

      if (id.startsWith('modal_takim_neden_')) {
        return await handleTakimReasonModal(interaction, id.slice('modal_takim_neden_'.length));
      }
      if (id.startsWith('modal_branch_p1_')) {
        return await handleBranchPart1Modal(interaction, id.slice('modal_branch_p1_'.length));
      }
      if (id.startsWith('modal_branch_p2_')) {
        return await handleBranchPart2Modal(interaction, id.slice('modal_branch_p2_'.length));
      }
      if (id.startsWith('modal_std_p1_')) {
        return await handleStandalonePart1Modal(interaction, id.slice('modal_std_p1_'.length));
      }
      if (id.startsWith('modal_std_p2_')) {
        return await handleStandalonePart2Modal(interaction, id.slice('modal_std_p2_'.length));
      }
      if (id.startsWith('modal_reject_reason_')) {
        const rest = id.slice('modal_reject_reason_'.length);
        const [appId, logMessageId] = rest.split('_');
        return await handleRejectModal(interaction, appId, logMessageId);
      }
      return;
    }
  } catch (err) {
    console.error('[interactionCreate] Hata:', err);
    const errMsg = '⚠️ İşlem sırasında beklenmeyen bir hata oluştu. Lütfen tekrar deneyin veya yetkiliye bildirin.';
    if (interaction.deferred || interaction.replied) {
      await interaction.followUp({ content: errMsg, flags: MessageFlags.Ephemeral }).catch(() => {});
    } else if (interaction.isRepliable()) {
      await interaction.reply({ content: errMsg, flags: MessageFlags.Ephemeral }).catch(() => {});
    }
  }
});

process.on('unhandledRejection', err => {
  console.error('[UnhandledRejection]', err);
});

process.on('uncaughtException', err => {
  console.error('[UncaughtException]', err);
});

client.login(TOKEN).catch(err => {
  console.error('❌ Discord giriş hatası:', err.message);
  if (/disallowed intents/i.test(err.message)) {
    console.error('👉 ÇÖZÜM: Discord Developer Portal -> Bot -> Privileged Gateway Intents bölümünden "SERVER MEMBERS INTENT" seçeneğini AÇIN!');
  } else if (/invalid token/i.test(err.message)) {
    console.error('👉 ÇÖZÜM: BOT_TOKEN geçersiz! Railway Variables kısmındaki BOT_TOKEN değerini Discord Developer Portal\'dan yenileyip yapıştırın.');
  }
  process.exit(1);
});
