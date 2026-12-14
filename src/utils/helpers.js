const { ChannelType, PermissionFlagsBits, AttachmentBuilder } = require('discord.js');
const fs = require('fs');
const CONFIG = require('../config');

/**
 * "{Ad} | {Roblox Nick}" biçiminde Discord'un 32 karakter sınırına uygun takma ad üretir.
 */
function formatNickname(ad, robloxUsername) {
  const cleanAd = String(ad || '').trim().replace(/\s+/g, ' ');
  const cleanNick = String(robloxUsername || '').trim();
  const full = `${cleanAd} | ${cleanNick}`;
  if (full.length <= 32) return full;

  const maxAdLen = 32 - 3 - cleanNick.length;
  if (maxAdLen >= 2) {
    return `${cleanAd.slice(0, maxAdLen).trim()} | ${cleanNick}`;
  }
  return full.slice(0, 32);
}

/**
 * Metni Discord embed alan sınırına göre güvenli kırpar.
 */
function clampText(text, max = 1000) {
  const str = String(text ?? 'Belirtilmedi').trim() || 'Belirtilmedi';
  if (str.length <= max) return str;
  return `${str.slice(0, max - 3)}...`;
}

/**
 * Discord timestamp biçimleyici
 */
function discordTimestamp(dateOrMs, style = 'F') {
  const ms = typeof dateOrMs === 'number' ? dateOrMs : new Date(dateOrMs).getTime();
  const sec = Math.floor(ms / 1000);
  return `<t:${sec}:${style}>`;
}

/**
 * Banner dosyası için AttachmentBuilder üretir (varsa).
 */
function createBannerAttachment() {
  if (fs.existsSync(CONFIG.bannerPath)) {
    return new AttachmentBuilder(CONFIG.bannerPath, { name: 'banner.png' });
  }
  return null;
}

/**
 * Kullanıcının inceleme sunucusunda yetkili olup olmadığını doğrular.
 */
function isReviewStaff(member) {
  if (!member) return false;
  if (member.permissions?.has(PermissionFlagsBits.Administrator)) return true;
  if (member.permissions?.has(PermissionFlagsBits.ManageRoles)) return true;
  if (CONFIG.roles.staffPing && member.roles?.cache?.has(CONFIG.roles.staffPing)) return true;
  return false;
}

/**
 * Özel alt başlık (Private Thread) oluşturur ve başvuran kullanıcıyı ekler.
 */
async function createPrivateThread(channel, user, threadName) {
  const safeName = String(threadName).slice(0, 100);
  const thread = await channel.threads.create({
    name: safeName,
    type: ChannelType.PrivateThread,
    invitable: false,
    autoArchiveDuration: 1440, // 24 saat
    reason: `Başvuru özel alt başlığı: ${user.tag}`,
  });
  await thread.members.add(user.id).catch(() => {});
  return thread;
}

/**
 * Özel alt başlığı son mesajı gönderdikten sonra kilitler ve kapatır (arşivler).
 */
async function closePrivateThread(client, threadId, closingPayload = null) {
  if (!threadId) return;
  try {
    const thread = await client.channels.fetch(threadId).catch(() => null);
    if (!thread || !thread.isThread()) return;
    if (thread.archived) {
      await thread.setArchived(false).catch(() => {});
    }
    if (closingPayload) {
      await thread.send(closingPayload).catch(() => {});
    }
    await thread.setLocked(true, 'Başvuru işlemi tamamlandı.').catch(() => {});
    await thread.setArchived(true, 'Başvuru işlemi tamamlandı.').catch(() => {});
  } catch (err) {
    console.error(`[Thread Close] Alt başlık kapatılamadı (${threadId}):`, err.message);
  }
}

/**
 * Kullanıcıya güvenli DM gönderir (DM kapalıysa hata fırlatmaz).
 */
async function safeSendDM(client, userId, payload) {
  try {
    const user = await client.users.fetch(userId);
    await user.send(payload);
    return true;
  } catch {
    return false;
  }
}

/**
 * Soru-cevap listesini Discord'un 6000 karakter / 25 alan limitini aşmadan embed alanlarına dönüştürür.
 */
function buildAnswerFields(qaList, maxTotalChars = 4200) {
  const count = qaList.length || 1;
  const perFieldLimit = Math.min(950, Math.floor(maxTotalChars / count));
  return qaList.slice(0, 20).map(({ question, answer }) => ({
    name: clampText(question, 250),
    value: `>>> ${clampText(answer, perFieldLimit)}`,
    inline: false,
  }));
}

module.exports = {
  formatNickname,
  clampText,
  discordTimestamp,
  createBannerAttachment,
  isReviewStaff,
  createPrivateThread,
  closePrivateThread,
  safeSendDM,
  buildAnswerFields,
};
