const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

// Testler sırasında gerçek data/ klasörünü kirletmemek için izole geçici /data ayarla
const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'scp-e2e-data-'));
process.env.DATA_DIR = TEST_DATA_DIR;
process.env.KARAKTER_LOG_CHANNEL_ID = '999000111222333444';

const CONFIG = require('../src/config');
const { DataStore, store } = require('../src/store');
const { TEAM_OPTIONS, TEAM_BRANCHES, STANDALONE_FORMS, buildModalFromSpec } = require('../src/forms');
const { PANEL_BUILDERS } = require('../src/panels');
const { COMMAND_DEFINITIONS } = require('../src/commands');
const { parseRobloxInput, resolveRobloxProfile } = require('../src/utils/roblox');
const { checkProfanity } = require('../src/utils/profanity');
const { formatNickname, buildAnswerFields } = require('../src/utils/helpers');
const { handleMemberJoin, handleKarakterButton, handleKarakterModal } = require('../src/handlers/verification');
const {
  handleTakimStartButton,
  handleTakimSelectMenu,
  handleTakimReasonModal,
  handleBranchSubSelect,
  handleBranchPart1Modal,
  handleBranchPart2Button,
  handleBranchPart2Modal,
  handleStandaloneStartButton,
  handleStandalonePart1Modal,
  handleStandalonePart2Button,
  handleStandalonePart2Modal,
} = require('../src/handlers/applications');
const {
  handleStage1Approve,
  handleFinalApprove,
  handleRejectButton,
  handleRejectModal,
} = require('../src/handlers/review');

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✅ ${name}`);
  } catch (err) {
    failed++;
    console.error(`  ❌ ${name}\n     ${err.stack || err.message}`);
  }
}

/**
 * Sahte Discord nesneleri (E2E etkileşim simülasyonu için)
 */
function createMockDiscordEnv() {
  const sentMessages = {}; // channelId -> [msg]
  const dmMessages = {};   // userId -> [payload]
  const threads = {};      // threadId -> mockThread
  const members = {};      // userId -> mockMember
  let seq = 1;

  function makeRoleSet(initial = []) {
    const set = new Set(initial);
    return {
      cache: { has: id => set.has(id) },
      add: async id => { set.add(id); },
      remove: async id => { set.delete(id); },
      _set: set,
    };
  }

  function makeMember(userId, initialRoles = []) {
    const m = {
      id: userId,
      guild: { id: CONFIG.guilds.main },
      user: {
        id: userId,
        tag: `User_${userId}#0001`,
        username: `user_${userId}`,
        createdTimestamp: Date.now() - 86400_000 * 365,
        displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png',
      },
      roles: makeRoleSet(initialRoles),
      nickname: null,
      setNickname: async nick => { m.nickname = nick; },
      permissions: { has: () => false },
    };
    members[userId] = m;
    return m;
  }

  function makeChannel(channelId) {
    const ch = {
      id: channelId,
      isThread: () => Boolean(threads[channelId]),
      send: async payload => {
        if (!sentMessages[channelId]) sentMessages[channelId] = [];
        const msgId = `msg_${seq++}`;
        const msg = {
          id: msgId,
          channelId,
          ...payload,
          editable: true,
          edit: async patch => Object.assign(msg, patch),
        };
        sentMessages[channelId].push(msg);
        return msg;
      },
      messages: {
        fetch: async msgId => (sentMessages[channelId] || []).find(m => m.id === msgId) || null,
      },
      threads: {
        create: async ({ name }) => {
          const tid = `thread_${seq++}`;
          const t = {
            ...makeChannel(tid),
            id: tid,
            name,
            archived: false,
            locked: false,
            isThread: () => true,
            members: { add: async () => {} },
            setLocked: async v => { t.locked = v; },
            setArchived: async v => { t.archived = v; },
          };
          threads[tid] = t;
          return t;
        },
      },
    };
    return ch;
  }

  const channelsMap = {};
  const getChannel = id => {
    if (threads[id]) return threads[id];
    if (!channelsMap[id]) channelsMap[id] = makeChannel(id);
    return channelsMap[id];
  };

  const client = {
    channels: { fetch: async id => getChannel(id) },
    guilds: {
      fetch: async id => ({
        id,
        members: { fetch: async uid => members[uid] || null },
      }),
    },
    users: {
      fetch: async uid => ({
        id: uid,
        send: async payload => {
          if (!dmMessages[uid]) dmMessages[uid] = [];
          dmMessages[uid].push(payload);
        },
      }),
    },
  };

  function makeInteraction({ member, channelId, values = [], fieldValues = {}, message = null }) {
    const replies = [];
    const modals = [];
    return {
      client,
      member,
      user: member.user,
      channel: getChannel(channelId),
      values,
      message,
      deferred: false,
      replied: false,
      fields: {
        getTextInputValue: key => {
          if (!(key in fieldValues)) throw new Error(`Missing modal field: ${key}`);
          return fieldValues[key];
        },
      },
      deferReply: async () => {},
      reply: async p => { replies.push(p); },
      editReply: async p => { replies.push(p); },
      showModal: async m => { modals.push(m); },
      _replies: replies,
      _modals: modals,
    };
  }

  return { client, sentMessages, dmMessages, threads, members, makeMember, makeInteraction, getChannel };
}

async function runAll() {
  console.log('\n🧪 SCP Askeri Kampı Bot — Otomatik Test Paketi (Birim + Uçtan Uca E2E)\n');

  // 1. Komutlar
  await test('Slash komutları doğru (/yap yok, /rols, /panel-kur, /kayit-sorgu var)', () => {
    const names = COMMAND_DEFINITIONS.map(c => c.name);
    assert.ok(!names.includes('yap'), '/yap komutu kaldırılmış olmalı');
    assert.ok(names.includes('rols'), '/rols komutu olmalı');
    assert.ok(names.includes('panel-kur'), '/panel-kur komutu olmalı');
    assert.ok(names.includes('kayit-sorgu'), '/kayit-sorgu komutu olmalı');
  });

  // 2. Discord Modal limit kontrolü
  await test('Tüm form şemaları Discord Modal limitlerine (<=45 başlık/etiket, <=5 alan) uyuyor', () => {
    const checkPart = (idPrefix, part) => {
      assert.ok(part.title.length <= 45, `Modal başlığı > 45 karakter: "${part.title}" (${part.title.length})`);
      assert.ok(part.fields.length >= 1 && part.fields.length <= 5, `Modal alan sayısı 1-5 arası olmalı: ${idPrefix}`);
      for (const f of part.fields) {
        assert.ok(f.label.length <= 45, `Etiket > 45 karakter: "${f.label}" (${f.label.length})`);
        if (f.placeholder) {
          assert.ok(f.placeholder.length <= 100, `Placeholder > 100 karakter: "${f.placeholder}"`);
        }
      }
      const modalJson = buildModalFromSpec(`test_${idPrefix}`, part).toJSON();
      assert.strictEqual(modalJson.components.length, part.fields.length);
    };

    for (const [k, b] of Object.entries(TEAM_BRANCHES)) {
      checkPart(`branch_${k}_p1`, b.part1);
      if (b.part2) checkPart(`branch_${k}_p2`, b.part2);
    }
    for (const [k, f] of Object.entries(STANDALONE_FORMS)) {
      checkPart(`std_${k}_p1`, f.part1);
      if (f.part2) checkPart(`std_${k}_p2`, f.part2);
    }
    assert.strictEqual(TEAM_OPTIONS.length, 5);
  });

  // 3. Tüm 6 Panel & Banner görseli
  await test('Tüm 6 panel banner.png görseliyle ve geçerli Discord embed sınırlarıyla üretiliyor', () => {
    assert.ok(fs.existsSync(CONFIG.bannerPath), 'assets/banner.png mevcut olmalı');
    const keys = Object.keys(PANEL_BUILDERS);
    assert.deepStrictEqual(keys, ['karakter', 'takim', 'o5', 'subay', 'pasa', 'yetkili']);

    for (const key of keys) {
      const def = PANEL_BUILDERS[key];
      assert.ok(/^\d{17,20}$/.test(def.channelId), `Geçersiz panel kanal ID (${key}): ${def.channelId}`);
      const payload = def.build();
      assert.strictEqual(payload.embeds.length, 1);
      assert.strictEqual(payload.files.length, 1, `Banner ekli olmalı: ${key}`);
      const embedJson = payload.embeds[0].toJSON();
      assert.strictEqual(embedJson.image?.url, 'attachment://banner.png', `Banner image URL eşleşmeli: ${key}`);
      assert.ok(embedJson.description.length <= 4096, `Embed açıklaması > 4096 karakter: ${key}`);
      assert.ok(payload.components.length >= 1, `Panelde buton olmalı: ${key}`);
    }

    const karakterDesc = PANEL_BUILDERS.karakter.build().embeds[0].toJSON().description;
    assert.ok(karakterDesc.includes('# SCP Askeri Kampı | Karakter Başvurusu'));
  });

  // 4. Rol eşleştirmeleri
  await test('Tüm birim ve başvuru onay rol ID eşleştirmeleri eksiksiz', () => {
    const expectedMtf = {
      'A-1': '1580257451792539758',
      'B-7': '1580257452585259088',
      'E-11': '1580257454023774329',
      'N-7': '1580257454862631294',
      'U-11': '1580257456158937101',
      'D-14': '1580257457601781771',
      'S-9': '1580257459753328823',
      'E-9': '1582049010737221803',
    };
    for (const [unit, roleId] of Object.entries(expectedMtf)) {
      assert.deepStrictEqual(TEAM_BRANCHES.mtf.resolveApprovedRoles({ selectedSubOption: unit }), [roleId]);
    }
    assert.deepStrictEqual(TEAM_BRANCHES.ia.resolveApprovedRoles({}), ['1580257468360171672']);
    assert.deepStrictEqual(TEAM_BRANCHES.isd.resolveApprovedRoles({}), ['1580257474726862881']);
    assert.deepStrictEqual(TEAM_BRANCHES.rrt.resolveApprovedRoles({}), ['1580257485082861629']);
    assert.deepStrictEqual(TEAM_BRANCHES.org.resolveApprovedRoles({ selectedSubOption: 'KGK' }), ['1580257425246654674']);
    assert.deepStrictEqual(TEAM_BRANCHES.org.resolveApprovedRoles({ selectedSubOption: 'LHO' }), ['1580257399783039129']);
    assert.deepStrictEqual(TEAM_BRANCHES.org.resolveApprovedRoles({ selectedSubOption: 'TSH' }), ['1580257442778972231']);
    assert.deepStrictEqual(STANDALONE_FORMS.o5.approvedRoles, ['1572931459604553759']);
    assert.deepStrictEqual(STANDALONE_FORMS.subay.approvedRoles, ['1582062096533950516']);
    assert.deepStrictEqual(STANDALONE_FORMS.pasa.approvedRoles, ['1580257367742746817']);
    assert.deepStrictEqual(STANDALONE_FORMS.yetkili.approvedRoles, ['1582068757348622476']);
  });

  // 5. Küfür / argo filtresi
  await test('Küfür/argo filtresi küfürleri yakalıyor ve normal Türkçe isimlere dokunmuyor', () => {
    const badInputs = [
      'amk', 'aq', 'oç', 'O.Ç', 'a m k', 's.i.k', 'siktir', 'S1kt1r',
      'orospu', '0r0spu', 'piç', 'amkkkk', 'yavşak', 'pezevenk',
      'şerefsiz', 'gerizekalı', 's2k', 'göt', 'yarrak', 'Ahmet amk',
    ];
    for (const bad of badInputs) {
      assert.strictEqual(checkProfanity(bad).flagged, true, `Yakalanmalıydı: "${bad}"`);
    }

    const normalNames = [
      'Mehmet', 'Ahmet', 'Emre', 'Mustafa', 'Süleyman', 'Kaan', 'Ömer', 'Deniz',
      'Eren', 'Aslı', 'Zeynep', 'Hakan', 'Arda', 'Berat', 'Furkan', 'İbrahim',
      'Gökhan', 'Oğuzhan', 'Alparslan', 'Batuhan', 'Çağatay', 'Yağmur', 'Tuğba',
      'Büşra', 'Şeyma', 'Poyraz', 'Yiğit', 'Kıvanç', 'Cem', 'Ali', 'Can', 'Ece',
      'Ada', 'Bora', 'Kerem', 'Selin', 'Ayşe', 'Fatma', 'Elif', 'İrem', 'Mert',
      'Burak', 'Umut', 'Taha', 'Yusuf', 'Onur', 'Uğur', 'Tolga', 'Serkan', 'Murat',
      'Sinan', 'Barış', 'Emir', 'Doruk', 'Çınar', 'Ege', 'Atlas', 'Toprak', 'Kuzey',
      'Sarp', 'Tuna', 'Mehmet Can', 'Ali Rıza', 'Ertuğrul', 'Kemal', 'İsmail',
    ];
    for (const good of normalNames) {
      assert.strictEqual(checkProfanity(good).flagged, false, `Yanlış pozitif: "${good}"`);
    }
  });

  // 6. Roblox ayrıştırıcı + mock API + canlı API
  await test('Roblox Link/ID/Nick ayrıştırıcı, ban tespiti ve canlı API çalışıyor', async () => {
    assert.deepStrictEqual(parseRobloxInput('https://www.roblox.com/users/156/profile'), { kind: 'id', value: '156', source: 'link' });
    assert.deepStrictEqual(parseRobloxInput('https://www.roblox.com/tr/users/987654321/profile'), { kind: 'id', value: '987654321', source: 'link' });
    assert.deepStrictEqual(parseRobloxInput('156'), { kind: 'id', value: '156', source: 'id' });
    assert.deepStrictEqual(parseRobloxInput('@Builderman'), { kind: 'username', value: 'Builderman', source: 'username' });

    const mockFetcher = async (url, opts) => {
      if (url.includes('/v1/usernames/users')) {
        const { usernames } = JSON.parse(opts.body);
        if (usernames[0] === 'BanliHesap') return { ok: true, data: { data: [{ id: 2002, name: 'BanliHesap' }] } };
        return { ok: true, data: { data: [] } };
      }
      if (url.endsWith('/v1/users/2002')) {
        return { ok: true, data: { id: 2002, name: 'BanliHesap', displayName: 'Banli', isBanned: true } };
      }
      return { ok: false, status: 404, data: null };
    };
    assert.strictEqual((await resolveRobloxProfile('BanliHesap', mockFetcher)).status, 'banned');
    assert.strictEqual((await resolveRobloxProfile('YokOyleBiri999', mockFetcher)).status, 'not_found');

    // Canlı Roblox API doğrulaması (ID 156 = builderman)
    const live = await resolveRobloxProfile('https://www.roblox.com/users/156/profile');
    if (live.status === 'ok') {
      assert.strictEqual(live.user.id, '156');
      assert.ok(live.user.avatarUrl && live.user.avatarUrl.startsWith('https://'));
    }
  });

  // 7. Takma ad & Embed kırpma
  await test('Takma ad (<=32) ve uzun cevap kırpma (<6000) sınırları korunuyor', () => {
    assert.strictEqual(formatNickname('Ahmet', 'Builderman'), 'Ahmet | Builderman');
    assert.ok(formatNickname('Abdurrahman', 'CokUzunRobloxKullaniciAdi2026').length <= 32);
    const fields = buildAnswerFields(Array.from({ length: 10 }, (_, i) => ({ question: `S${i}`, answer: 'X'.repeat(2000) })));
    assert.ok(fields.reduce((s, f) => s + f.name.length + f.value.length, 0) < 5000);
  });

  // 8. E2E — Form 1 (Katılım -> Otomatik Kayıtsız -> Küfür Oto-Red -> Geçerli Başvuru -> Onay -> Takma Ad & Roller & /data Kaydı & Thread Kapanışı)
  await test('E2E Form 1: Katılım, küfür oto-red, geçerli başvuru, yetkili onayı, roller ve thread kapanışı', async () => {
    const env = createMockDiscordEnv();
    const applicant = env.makeMember('50001');
    const staff = env.makeMember('90001', [CONFIG.roles.staffPing]);

    // 1. Yeni üye sunucuya girer -> otomatik Kayıtsız rolü alır
    await handleMemberJoin(applicant);
    assert.ok(applicant.roles.cache.has(CONFIG.roles.kayitsiz), 'Kayıtsız rolü verilmeli');

    // 2. Kayıtsız rolüyle butona basınca modal açılır
    const btnIt = env.makeInteraction({ member: applicant, channelId: CONFIG.channels.panels.karakter });
    await handleKarakterButton(btnIt);
    assert.strictEqual(btnIt._modals.length, 1);

    // 3. Küfürlü Ad -> otomatik red (DM + red kanalı)
    const badModalIt = env.makeInteraction({
      member: applicant,
      channelId: CONFIG.channels.panels.karakter,
      fieldValues: { ad: 'o.ç', roblox: '156' },
    });
    await handleKarakterModal(badModalIt);
    assert.ok(env.sentMessages[CONFIG.channels.notifications.karakterRed]?.length === 1, 'Red kanalına düşmeli');
    assert.ok(env.dmMessages['50001']?.length === 1, 'DM gönderilmeli');

    // 4. Geçerli Ad + Roblox profil linki (Builderman 156) -> özel thread + log
    const okModalIt = env.makeInteraction({
      member: applicant,
      channelId: CONFIG.channels.panels.karakter,
      fieldValues: { ad: 'Kerem', roblox: 'https://www.roblox.com/users/156/profile' },
    });
    await handleKarakterModal(okModalIt);

    const logMsgs = env.sentMessages[CONFIG.channels.logs.karakter] || [];
    assert.strictEqual(logMsgs.length, 1, 'İnceleme kanalına 1 log düşmeli');
    assert.ok(logMsgs[0].content.includes(`<@&${CONFIG.roles.staffPing}>`), 'Yetkili rolü etiketlenmeli');

    const activeApp = store.findActiveApplication('50001', 'karakter');
    assert.ok(activeApp, 'Aktif karakter başvurusu kaydedilmeli');

    // 5. Yetkili Onayla butonuna basar
    const approveIt = env.makeInteraction({
      member: staff,
      channelId: CONFIG.channels.logs.karakter,
      message: logMsgs[0],
    });
    await handleFinalApprove(approveIt, activeApp.id);

    assert.strictEqual(applicant.nickname, 'Kerem | builderman');
    assert.ok(applicant.roles.cache.has(CONFIG.roles.uye), 'Üye rolü verilmeli');
    assert.ok(applicant.roles.cache.has(CONFIG.roles.takimsiz), 'Takımsız rolü verilmeli');
    assert.ok(applicant.roles.cache.has(CONFIG.roles.guvenlikDep), 'Güvenlik departmanı verilmeli');
    assert.ok(!applicant.roles.cache.has(CONFIG.roles.kayitsiz), 'Kayıtsız rolü silinmeli');
    assert.strictEqual(env.threads[activeApp.threadId].locked, true, 'Özel alt başlık kilitlenmeli');
    assert.strictEqual(env.threads[activeApp.threadId].archived, true, 'Özel alt başlık kapatılmalı');

    // /data kalıcı kayıt doğrulaması (diskten yeniden oku)
    const reloaded = new DataStore(TEST_DATA_DIR);
    assert.strictEqual(reloaded.getUser('50001').robloxId, '156');
    assert.ok(reloaded.getUserRoleHistory('50001').length >= 2);
  });

  // 9. E2E — Form 1 Reddetme (Yetkili sebep girer -> DM + Red Kanalı + Thread Kapanışı)
  await test('E2E Form 1 Reddetme: Yetkili sebep modalı -> DM + Red Kanalı etiketli bildirim + Thread kapanışı', async () => {
    const env = createMockDiscordEnv();
    const applicant = env.makeMember('50002', [CONFIG.roles.kayitsiz]);
    const staff = env.makeMember('90001', [CONFIG.roles.staffPing]);

    const okModalIt = env.makeInteraction({
      member: applicant,
      channelId: CONFIG.channels.panels.karakter,
      fieldValues: { ad: 'Eren', roblox: '156' },
    });
    await handleKarakterModal(okModalIt);

    const activeApp = store.findActiveApplication('50002', 'karakter');
    const logMsg = env.sentMessages[CONFIG.channels.logs.karakter][0];

    // Reddet butonu -> "Neden reddedildi?" modalı açar
    const rejBtnIt = env.makeInteraction({ member: staff, channelId: CONFIG.channels.logs.karakter, message: logMsg });
    await handleRejectButton(rejBtnIt, activeApp.id);
    assert.strictEqual(rejBtnIt._modals.length, 1);

    // Yetkili sebebi gönderir
    const rejModalIt = env.makeInteraction({
      member: staff,
      channelId: CONFIG.channels.logs.karakter,
      fieldValues: { red_sebebi: 'Yanlış hesap girilmiş.' },
    });
    await handleRejectModal(rejModalIt, activeApp.id, logMsg.id);

    assert.strictEqual(store.getApplication(activeApp.id).status, 'rejected');
    assert.ok(env.dmMessages['50002']?.length === 1, 'Kullanıcıya DM gönderilmeli');
    assert.ok(env.sentMessages[CONFIG.channels.notifications.karakterRed]?.length === 1, 'Red kanalına gönderilmeli');
    assert.strictEqual(env.threads[activeApp.threadId].archived, true, 'Özel alt başlık kapatılmalı');
  });

  // 10. E2E — Form 2 Akış A (MTF E-11: 1. Aşama -> Ön Onay -> 2. Aşama Seçim + 2 Modal -> Nihai Onay -> MTF E-11 Rolü)
  await test('E2E Form 2 (Akış A — MTF E-11): 2 aşamalı yetkili onayı ve MTF E-11 rol teslimi', async () => {
    const env = createMockDiscordEnv();
    const applicant = env.makeMember('50003', [CONFIG.roles.uye, CONFIG.roles.takimsiz]);
    const staff = env.makeMember('90001', [CONFIG.roles.staffPing]);

    // 1. Başvuru Yap -> özel alt başlık açılır
    await handleTakimStartButton(env.makeInteraction({ member: applicant, channelId: CONFIG.channels.panels.takim }));
    const app = store.findActiveApplication('50003', 'takim');
    assert.strictEqual(app.status, 'filling_stage1');

    // 2. Takım seçimi (MTF) -> Neden modalı açılır
    const selIt = env.makeInteraction({ member: applicant, channelId: app.threadId, values: ['mtf'] });
    await handleTakimSelectMenu(selIt, app.id);
    assert.strictEqual(selIt._modals.length, 1);

    // 3. Neden modalı gönderilir -> 1. Aşama logu inceleme kanalına düşer
    await handleTakimReasonModal(env.makeInteraction({
      member: applicant,
      channelId: app.threadId,
      fieldValues: { neden: 'Özel operasyonlarda görev almak istiyorum.' },
    }), app.id);
    assert.strictEqual(store.getApplication(app.id).status, 'stage1_pending');
    const s1Log = env.sentMessages[CONFIG.channels.logs.takim][0];

    // 4. Yetkili 1. Aşamayı onaylar -> 2. Aşama MTF paneli özel odaya düşer
    await handleStage1Approve(env.makeInteraction({
      member: staff,
      channelId: CONFIG.channels.logs.takim,
      message: s1Log,
    }), app.id);
    assert.strictEqual(store.getApplication(app.id).status, 'filling_part1');

    // 5. Kullanıcı MTF E-11 seçer -> Part 1 modal açılır
    const subIt = env.makeInteraction({ member: applicant, channelId: app.threadId, values: ['E-11'] });
    await handleBranchSubSelect(subIt, app.id);
    assert.strictEqual(subIt._modals.length, 1);

    // 6. Part 1 gönderilir -> Part 2 butonu gelir
    await handleBranchPart1Modal(env.makeInteraction({
      member: applicant,
      channelId: app.threadId,
      fieldValues: { q1: '18', q2: 'SMC askeri tesistir.', q3: 'Evet 2 yıl', q5: 'E-11 ekibini seviyorum.' },
    }), app.id);
    assert.strictEqual(store.getApplication(app.id).status, 'filling_part2');

    // 7. Part 2 butonuna basılır ve gönderilir -> Nihai inceleme logu düşer
    const p2Btn = env.makeInteraction({ member: applicant, channelId: app.threadId });
    await handleBranchPart2Button(p2Btn, app.id);
    assert.strictEqual(p2Btn._modals.length, 1);

    await handleBranchPart2Modal(env.makeInteraction({
      member: applicant,
      channelId: app.threadId,
      fieldValues: { q6: 'Evet yatkınım.', q7: '16:00-22:00 (6 saat)', q8: 'Evet', q9: 'Evet' },
    }), app.id);
    assert.strictEqual(store.getApplication(app.id).status, 'pending_review');

    const finalLog = env.sentMessages[CONFIG.channels.logs.takim][1];
    assert.ok(finalLog, '2. Aşama nihai logu inceleme kanalına düşmeli');

    // 8. Yetkili nihai onay verir -> MTF E-11 rolü verilir, Takımsız alınır, thread kapanır
    await handleFinalApprove(env.makeInteraction({
      member: staff,
      channelId: CONFIG.channels.logs.takim,
      message: finalLog,
    }), app.id);

    assert.ok(applicant.roles.cache.has(CONFIG.roles.mtf['E-11']), 'MTF E-11 rolü verilmeli');
    assert.ok(!applicant.roles.cache.has(CONFIG.roles.takimsiz), 'Takımsız rolü kaldırılmalı');
    assert.strictEqual(env.threads[app.threadId].archived, true, 'Özel oda kapatılmalı');
  });

  // 11. E2E — Form 6 Yetkili Başvurusu (10 soru -> 2 Modal -> Onay -> Yetkili rolü)
  await test('E2E Form 6 (Yetkili Başvurusu): 2 bölümlük 10 soru ve Yetkili rolü teslimi', async () => {
    const env = createMockDiscordEnv();
    const applicant = env.makeMember('50004', [CONFIG.roles.uye]);
    const staff = env.makeMember('90001', [CONFIG.roles.staffPing]);

    const startIt = env.makeInteraction({ member: applicant, channelId: CONFIG.channels.panels.yetkili });
    await handleStandaloneStartButton(startIt, 'yetkili');
    assert.strictEqual(startIt._modals.length, 1);

    await handleStandalonePart1Modal(env.makeInteraction({
      member: applicant,
      channelId: CONFIG.channels.panels.yetkili,
      fieldValues: { q1: '19', q2: 'MTF Albay', q3: 'Evet', q4: 'Düzen sağlamak', q5: 'Kanıtla uyarırım' },
    }), 'yetkili');

    const app = store.findActiveApplication('50004', 'yetkili');
    assert.strictEqual(app.status, 'filling_part2');

    const p2Btn = env.makeInteraction({ member: applicant, channelId: app.threadId });
    await handleStandalonePart2Button(p2Btn, app.id);
    assert.strictEqual(p2Btn._modals.length, 1);

    await handleStandalonePart2Modal(env.makeInteraction({
      member: applicant,
      channelId: app.threadId,
      fieldValues: { q6: 'Dinler çözerim', q7: '5 saat', q8: 'Aktiflik', q9: 'Tarafsız olurum', q10: 'Evet' },
    }), app.id);

    const logMsg = env.sentMessages[CONFIG.channels.logs.yetkili][0];
    assert.ok(logMsg, 'Yetkili inceleme kanalına log düşmeli');

    await handleFinalApprove(env.makeInteraction({
      member: staff,
      channelId: CONFIG.channels.logs.yetkili,
      message: logMsg,
    }), app.id);

    assert.ok(applicant.roles.cache.has(CONFIG.roles.yetkili), 'Yetkili rolü verilmeli');
    assert.strictEqual(env.threads[app.threadId].archived, true, 'Özel oda kapatılmalı');
  });

  // Geçici test verisini temizle
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true });

  console.log(`\n📊 Test Sonucu: ${passed} geçti, ${failed} başarısız.\n`);
  if (failed > 0) process.exit(1);
}

runAll();
