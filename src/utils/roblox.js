/**
 * Roblox profil çözümleyici:
 * - Profil linki: https://www.roblox.com/users/123456/profile (dil öneki dahil)
 * - Kullanıcı ID: 123456
 * - Kullanıcı adı (nick): Builderman veya @Builderman
 */

const FETCH_TIMEOUT_MS = 10000;

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': 'SCP-Askeri-Kampi-Bot/2.0',
        ...(options.headers || {}),
      },
    });
    if (!res.ok) {
      return { ok: false, status: res.status, data: null };
    }
    const data = await res.json();
    return { ok: true, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, error: err.message, data: null };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Kullanıcı girdisini analiz edip link / id / username türünü belirler.
 */
function parseRobloxInput(rawInput) {
  const input = String(rawInput || '').trim();
  if (!input) return { kind: 'invalid', value: '' };

  // 1. Roblox profil linki kontrolü (www.roblox.com/users/123/profile, roblox.com/tr/users/123, web.roblox.com/users/123)
  const linkMatch = input.match(/(?:https?:\/\/)?(?:[\w-]+\.)?roblox\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?users\/(\d+)/i);
  if (linkMatch) {
    return { kind: 'id', value: linkMatch[1], source: 'link' };
  }

  // 2. Sadece sayılardan oluşan ID kontrolü
  if (/^\d{1,15}$/.test(input)) {
    return { kind: 'id', value: input, source: 'id' };
  }

  // 3. Başında @ varsa temizle ve kullanıcı adı olarak kontrol et (Roblox: 3-20 karakter, harf/rakam/alt çizgi)
  const cleanedNick = input.replace(/^@+/, '').trim();
  if (/^[a-zA-Z0-9_]{3,20}$/.test(cleanedNick)) {
    return { kind: 'username', value: cleanedNick, source: 'username' };
  }

  return { kind: 'invalid', value: input };
}

async function getUserById(userId, fetcher = fetchJson) {
  const res = await fetcher(`https://users.roblox.com/v1/users/${encodeURIComponent(userId)}`);
  if (!res.ok || !res.data || !res.data.id) return null;
  return res.data;
}

async function getUserByUsername(username, fetcher = fetchJson) {
  const res = await fetcher('https://users.roblox.com/v1/usernames/users', {
    method: 'POST',
    body: JSON.stringify({
      usernames: [username],
      excludeBannedUsers: false, // Yasaklı hesapları tespit edebilmek için false!
    }),
  });
  if (!res.ok || !res.data || !Array.isArray(res.data.data) || res.data.data.length === 0) {
    return null;
  }
  const match = res.data.data[0];
  // Tam detaylar (isBanned, created vb.) için users/{id} endpoint'ini çağır
  return await getUserById(match.id, fetcher);
}

async function getAvatarUrl(userId, fetcher = fetchJson) {
  // Önce tam karakter (full body) avatar fotoğrafı al
  const fullBody = await fetcher(
    `https://thumbnails.roblox.com/v1/users/avatar?userIds=${encodeURIComponent(userId)}&size=420x420&format=Png&isCircular=false`
  );
  if (fullBody.ok && fullBody.data?.data?.[0]?.state === 'Completed' && fullBody.data.data[0].imageUrl) {
    return fullBody.data.data[0].imageUrl;
  }
  // Yedek: kafa/portre fotoğrafı
  const headshot = await fetcher(
    `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${encodeURIComponent(userId)}&size=420x420&format=Png&isCircular=false`
  );
  if (headshot.ok && headshot.data?.data?.[0]?.imageUrl) {
    return headshot.data.data[0].imageUrl;
  }
  return null;
}

/**
 * Link, ID veya Nick alır; Roblox'tan profili doğrular.
 * Dönüş:
 *  { status: 'ok', user: { id, username, displayName, created, isBanned, profileUrl, avatarUrl, inputSource } }
 *  { status: 'not_found', reason }
 *  { status: 'banned', user, reason }
 *  { status: 'api_error', reason }
 */
async function resolveRobloxProfile(rawInput, fetcher = fetchJson) {
  const parsed = parseRobloxInput(rawInput);
  if (parsed.kind === 'invalid') {
    return {
      status: 'not_found',
      reason: 'Geçersiz Roblox kullanıcı adı, ID veya profil linki girdiniz.',
    };
  }

  let userData = null;

  if (parsed.kind === 'id') {
    userData = await getUserById(parsed.value, fetcher);
    // Nadir durum: sayıdan oluşan kullanıcı adı olabilir, link değilse nick olarak da dene
    if (!userData && parsed.source === 'id' && parsed.value.length >= 3 && parsed.value.length <= 20) {
      userData = await getUserByUsername(parsed.value, fetcher);
    }
  } else if (parsed.kind === 'username') {
    userData = await getUserByUsername(parsed.value, fetcher);
  }

  if (!userData) {
    return {
      status: 'not_found',
      reason: 'Girdiğiniz Roblox profili bulunamadı.',
    };
  }

  const profile = {
    id: String(userData.id),
    username: userData.name,
    displayName: userData.displayName || userData.name,
    created: userData.created || null,
    isBanned: Boolean(userData.isBanned),
    profileUrl: `https://www.roblox.com/users/${userData.id}/profile`,
    avatarUrl: null,
    inputSource: parsed.source,
  };

  if (profile.isBanned) {
    return {
      status: 'banned',
      user: profile,
      reason: `Roblox hesabı (**${profile.username}**) yasaklı (banned) durumda gözüküyor.`,
    };
  }

  profile.avatarUrl = await getAvatarUrl(profile.id, fetcher);

  return {
    status: 'ok',
    user: profile,
  };
}

module.exports = {
  parseRobloxInput,
  resolveRobloxProfile,
  getAvatarUrl,
};
