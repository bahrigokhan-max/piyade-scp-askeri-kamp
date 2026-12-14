const {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  MessageFlags,
} = require('discord.js');
const CONFIG = require('./config');
const { PANEL_BUILDERS } = require('./panels');
const { store } = require('./store');
const { discordTimestamp } = require('./utils/helpers');

const COMMAND_DEFINITIONS = [
  new SlashCommandBuilder()
    .setName('rols')
    .setDescription('Sunucudaki rolleri kırmızı renkte sırasıyla gösterir'),

  new SlashCommandBuilder()
    .setName('panel-kur')
    .setDescription('Başvuru panellerini ilgili kanallara görselli olarak gönderir')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption(opt =>
      opt
        .setName('panel')
        .setDescription('Hangi panel gönderilsin?')
        .setRequired(true)
        .addChoices(
          { name: '📦 Tüm Paneller (Hepsi)', value: 'hepsi' },
          { name: '🪪 Form 1 — Karakter Başvurusu', value: 'karakter' },
          { name: '🔄 Form 2 — Takım Değişikliği', value: 'takim' },
          { name: '👁️ Form 3 — O5 Başvurusu', value: 'o5' },
          { name: '🎖️ Form 4 — Subay Başvurusu', value: 'subay' },
          { name: '⭐ Form 5 — Üst Düzey Komutan (Paşa)', value: 'pasa' },
          { name: '🛡️ Form 6 — Yetkili Başvurusu', value: 'yetkili' }
        )
    ),

  new SlashCommandBuilder()
    .setName('kayit-sorgu')
    .setDescription('Bir üyenin kayıtlı Roblox profilini ve botun verdiği rol geçmişini gösterir')
    .addUserOption(opt =>
      opt
        .setName('uye')
        .setDescription('Sorgulanacak üye (boş bırakırsanız kendiniz)')
        .setRequired(false)
    ),
].map(cmd => cmd.toJSON());

async function handleSlashCommand(interaction) {
  if (interaction.commandName === 'rols') {
    await interaction.guild.roles.fetch();
    const sirali = [...interaction.guild.roles.cache.values()]
      .filter(r => r.id !== interaction.guild.id && !r.managed)
      .sort((a, b) => b.position - a.position);

    const satirlar = sirali.map((r, n) => `${n + 1}. ${r}`);
    const parcalar = [];
    let cur = '';
    for (const s of satirlar) {
      if ((cur + s).length > 3900) {
        parcalar.push(cur);
        cur = '';
      }
      cur += s + '\n';
    }
    if (cur) parcalar.push(cur);

    const embedler = (parcalar.length ? parcalar : ['Rol yok.']).slice(0, 10).map((p, k) =>
      new EmbedBuilder()
        .setColor(CONFIG.colors.redList)
        .setTitle(k === 0 ? '📜 Roller' : '📜 Roller (devam)')
        .setDescription(p)
    );
    return interaction.reply({ embeds: embedler });
  }

  if (interaction.commandName === 'panel-kur') {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const choice = interaction.options.getString('panel', true);
    const keys = choice === 'hepsi' ? Object.keys(PANEL_BUILDERS) : [choice];

    const results = [];
    for (const key of keys) {
      const def = PANEL_BUILDERS[key];
      if (!def) continue;
      try {
        const channel = await interaction.client.channels.fetch(def.channelId).catch(() => null);
        if (!channel) {
          results.push(`❌ **${def.label}:** Kanal bulunamadı (\`${def.channelId}\`)`);
          continue;
        }
        const payload = def.build();
        await channel.send(payload);
        results.push(`✅ **${def.label}:** <#${def.channelId}> kanalına gönderildi.`);
      } catch (err) {
        results.push(`❌ **${def.label}:** Hata (${err.message})`);
      }
    }

    return interaction.editReply({
      content: `### 📦 Panel Kurulum Raporu\n${results.join('\n')}`,
    });
  }

  if (interaction.commandName === 'kayit-sorgu') {
    const targetUser = interaction.options.getUser('uye') || interaction.user;
    const record = store.getUser(targetUser.id);
    const history = store.getUserRoleHistory(targetUser.id);

    if (!record) {
      return interaction.reply({
        content: `ℹ️ <@${targetUser.id}> için sistemde kayıtlı bir Roblox profili veya rol geçmişi bulunamadı.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const activeRoles = (record.roles || []).length
      ? record.roles.map(r => `<@&${r}>`).join(', ')
      : 'Yok';

    const recentLogs = history.slice(-5).reverse().map(e => {
      const added = e.addedRoleIds.length ? `+ ${e.addedRoleIds.map(r => `<@&${r}>`).join(', ')}` : '';
      const removed = e.removedRoleIds.length ? `- ${e.removedRoleIds.map(r => `<@&${r}>`).join(', ')}` : '';
      return `• ${discordTimestamp(e.timestamp, 'd')} **${e.note || e.source}**: ${[added, removed].filter(Boolean).join(' | ')}`;
    }).join('\n') || 'Kayıt yok';

    const embed = new EmbedBuilder()
      .setColor(CONFIG.colors.primary)
      .setTitle(`🪪 Personel Kaydı — ${targetUser.tag}`)
      .setThumbnail(record.avatarUrl || targetUser.displayAvatarURL())
      .addFields(
        { name: '👤 Kayıtlı Ad', value: `\`${record.ad || 'Belirtilmedi'}\``, inline: true },
        {
          name: '🎮 Roblox Profili',
          value: record.robloxUsername
            ? `[${record.robloxUsername}](${record.robloxProfileUrl || `https://www.roblox.com/users/${record.robloxId}/profile`}) (\`${record.robloxId}\`)`
            : '`Doğrulanmamış`',
          inline: true,
        },
        {
          name: '📅 Kayıt Tarihi',
          value: record.registeredAt ? discordTimestamp(record.registeredAt, 'F') : '`Belirtilmedi`',
          inline: false,
        },
        { name: '🎖️ Bot Tarafından Verilen Aktif Roller', value: activeRoles, inline: false },
        { name: '📜 Son Rol İşlemleri', value: recentLogs, inline: false }
      )
      .setFooter({ text: `Discord ID: ${targetUser.id} • Veri Kaynağı: /data` })
      .setTimestamp();

    return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  }
}

module.exports = {
  COMMAND_DEFINITIONS,
  handleSlashCommand,
};
