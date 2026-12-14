const { TextInputStyle, ModalBuilder, TextInputBuilder, ActionRowBuilder } = require('discord.js');
const CONFIG = require('./config');

/**
 * Form 2 — 1. Aşama Takım Seçenekleri
 */
const TEAM_OPTIONS = [
  {
    value: 'mtf',
    label: 'MTF — Mobil Görev Güçleri',
    description: 'Özel operasyonlar ve tesis müdahale görev güçleri',
    emoji: '⚔️',
  },
  {
    value: 'ia',
    label: 'IA — İstihbarat Ajansı',
    description: 'İç İşleri ve kurum içi istihbarat denetimi',
    emoji: '🕵️',
  },
  {
    value: 'isd',
    label: 'ISD — İç Güvenlik Departmanı',
    description: 'Tesis içi güvenlik ve gizlilik kontrol birimi',
    emoji: '🔒',
  },
  {
    value: 'rrt',
    label: 'RRT — Hızlı Müdahale Ekibi',
    description: 'Acil durum ve yüksek riskli kriz müdahalesi',
    emoji: '🚨',
  },
  {
    value: 'org',
    label: 'Organizasyon Takımları',
    description: 'KGK (GOC), LHO veya TSH (Yılanın Eli)',
    emoji: '🌐',
  },
];

/**
 * Form 2 — 2. Aşama Birim Formları
 */
const TEAM_BRANCHES = {
  mtf: {
    key: 'mtf',
    name: 'MTF — Mobil Görev Güçleri',
    emoji: '⚔️',
    color: 0xE67E22,
    headerTitle: '# ⚔️ SMC | MTF BAŞVURU FORMU',
    headerSubtitle: '**MOBILE TASK FORCE — PERSONNEL APPLICATION**',
    intro: 'SMC bünyesindeki Mobil Görev Gücü\'ne katılmak isteyen adaylar aşağıdaki soruları eksiksiz yanıtlamalıdır.',
    selectQuestion: {
      id: 'mtf_unit',
      label: '4. Hangi MTF Biriminde bulunmak istersiniz?',
      placeholder: '🎯 Katılmak istediğiniz MTF birimini seçin...',
      options: [
        { value: 'A-1', label: 'MTF A-1', description: 'Alpha-1 — Kızıl Sağ El', emoji: '🔴' },
        { value: 'N-7', label: 'MTF N-7', description: 'Nu-7 — Çekiç İnişi', emoji: '🔨' },
        { value: 'E-11', label: 'MTF E-11', description: 'Epsilon-11 — Dokuz Kuyruklu Tilki', emoji: '🦊' },
        { value: 'B-7', label: 'MTF B-7', description: 'Beta-7 — Maz Hatters', emoji: '☣️' },
        { value: 'U-11', label: 'MTF U-11', description: 'U-11 Özel Görev Birimi', emoji: '🛡️' },
        { value: 'S-9', label: 'MTF S-9', description: 'S-9 Özel Görev Birimi', emoji: '⚡' },
        { value: 'D-14', label: 'MTF D-14', description: 'D-14 Özel Görev Birimi', emoji: '🎯' },
        { value: 'E-9', label: 'MTF E-9', description: 'E-9 Özel Görev Birimi', emoji: '🔥' },
      ],
    },
    part1: {
      title: 'SMC | MTF Başvuru Formu (1/2)',
      fields: [
        {
          id: 'q1',
          label: '1. Yaşınız kaçtır?',
          fullQuestion: '1. Yaşınız kaçtır? (Yalnızca yetkililer görebilir.)',
          placeholder: 'Örn: 17',
          style: TextInputStyle.Short,
          maxLength: 20,
        },
        {
          id: 'q2',
          label: '2. SMC hakkında neler biliyorsunuz?',
          fullQuestion: '2. SMC hakkında neler biliyorsunuz?',
          placeholder: 'SMC yapısı ve işleyişi hakkında bildiklerinizi yazın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q3',
          label: '3. Önceki askerî RP deneyiminiz var mı?',
          fullQuestion: '3. Daha önce herhangi bir askerî RP organizasyonunda bulundunuz mu?',
          placeholder: 'Varsa görev aldığınız sunucu ve rütbeleri belirtin...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q5',
          label: '5. Bu birime neden katılmak istiyorsunuz?',
          fullQuestion: '5. Seçtiğiniz birime neden katılmak istiyorsunuz?',
          placeholder: 'Seçtiğiniz MTF birimine katılma nedeninizi açıklayın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
      ],
    },
    part2: {
      title: 'SMC | MTF Kişisel Yeterlilik (2/2)',
      buttonLabel: '📋 2. Bölüm: Kişisel Yeterlilik Formu',
      fields: [
        {
          id: 'q6',
          label: '6. Takım çalışmasına yatkın mısınız?',
          fullQuestion: '6. Takım çalışmasına yatkın mısınız?',
          placeholder: 'Takım içi iletişiminizi ve iş birliğinizi açıklayın...',
          style: TextInputStyle.Paragraph,
          maxLength: 400,
        },
        {
          id: 'q7',
          label: '7. Aktif olduğunuz saatler? (3-10 aralığı)',
          fullQuestion: '7. Günün hangi saatlerinde aktif olabilirsiniz? (3-10 aralık biçiminde)',
          placeholder: 'Örn: 15:00 - 21:00 (Günde 6 saat / 3-10 aralığı)',
          style: TextInputStyle.Short,
          maxLength: 100,
        },
        {
          id: 'q8',
          label: '8. SMC ve MTF kurallarına uyacak mısınız?',
          fullQuestion: '8. SMC ve MTF kurallarına uymayı kabul ediyor musunuz?',
          placeholder: 'Evet / Kabul ediyorum',
          style: TextInputStyle.Short,
          maxLength: 100,
        },
        {
          id: 'q9',
          label: '9. Gerekli eğitimlere katılmayı kabul müsün?',
          fullQuestion: '9. Başvurunuz kabul edilirse gerekli eğitimlere katılmayı kabul ediyor musunuz?',
          placeholder: 'Evet / Kabul ediyorum',
          style: TextInputStyle.Short,
          maxLength: 100,
        },
      ],
    },
    waitingTitle: '⚔️ SMC — MOBILE TASK FORCE COMMAND',
    waitingMessage:
      '**SMC — MOBILE TASK FORCE COMMAND**\n\n' +
      '> ⏳ Başvurular yetkili **MTF** personeli tarafından incelenecektir.\n' +
      '> ⚠️ Başvurunun gönderilmesi doğrudan kabul edildiğiniz anlamına gelmez.',
    resolveApprovedRoles: (app) => {
      const roleId = CONFIG.roles.mtf[app.selectedSubOption];
      return roleId ? [roleId] : [];
    },
    removeTakimsiz: true,
  },

  ia: {
    key: 'ia',
    name: 'IA — İstihbarat Ajansı',
    emoji: '🕵️',
    color: 0x34495E,
    headerTitle: '# 🕵️ SMC | IA BAŞVURUSU',
    headerSubtitle: '**INTERNAL AFFAIRS — PERSONNEL APPLICATION**',
    intro: 'SMC bünyesindeki İç İşleri birimine katılmak isteyen adayların aşağıdaki soruları eksiksiz yanıtlaması gerekmektedir.',
    selectQuestion: null,
    part1: {
      title: 'SMC | IA Başvurusu (1/2)',
      buttonLabel: '📝 1. Bölümü Doldur',
      fields: [
        {
          id: 'q1',
          label: '1. Yaşınız kaçtır?',
          fullQuestion: '1. Yaşınız kaçtır? (Yalnızca yetkililer görebilir.)',
          placeholder: 'Örn: 17',
          style: TextInputStyle.Short,
          maxLength: 20,
        },
        {
          id: 'q2',
          label: '2. SMC hakkında neler biliyorsunuz?',
          fullQuestion: '2. SMC hakkında neler biliyorsunuz?',
          placeholder: 'SMC hakkında bildiklerinizi detaylıca yazın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q3',
          label: '3. SCP-RP / askerî RP göreviniz oldu mu?',
          fullQuestion: '3. Daha önce herhangi bir SCP-RP veya askerî RP organizasyonunda görev aldınız mı?',
          placeholder: 'Varsa deneyimlerinizi yazın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q4',
          label: '4. Neden IA birimine katılmak istiyorsunuz?',
          fullQuestion: '4. Neden IA birimine katılmak istiyorsunuz?',
          placeholder: 'IA birimini tercih etme nedeninizi açıklayın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q5',
          label: '5. Kural ihlali yapan personele ne yaparsın?',
          fullQuestion: '5. Bir personelin kurum kurallarını ihlal ettiğini fark ederseniz nasıl hareket edersiniz?',
          placeholder: 'İzleyeceğiniz prosedürü açıklayın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
      ],
    },
    part2: {
      title: 'SMC | IA Başvurusu (2/2)',
      buttonLabel: '📋 2. Bölümü Tamamla',
      fields: [
        {
          id: 'q6',
          label: '6. Gizli kurum bilgilerini korur musunuz?',
          fullQuestion: '6. Gizli kurum bilgilerini koruyabilir misiniz?',
          placeholder: 'Gizlilik konusundaki yaklaşımınızı yazın...',
          style: TextInputStyle.Paragraph,
          maxLength: 400,
        },
        {
          id: 'q7',
          label: '7. Aktif olduğunuz saatler? (3-10 aralığı)',
          fullQuestion: '7. Günün hangi saatlerinde aktif olabilirsiniz? (3-10 aralık biçiminde)',
          placeholder: 'Örn: 14:00 - 20:00 (Günde 6 saat / 3-10 aralığı)',
          style: TextInputStyle.Short,
          maxLength: 100,
        },
      ],
    },
    waitingTitle: '🕵️ SMC — INTERNAL AFFAIRS COMMAND',
    waitingMessage:
      '**SMC — INTERNAL AFFAIRS COMMAND**\n\n' +
      '> ⏳ Başvurular yetkili **IA** personeli tarafından değerlendirilecektir.\n' +
      '> ⚠️ Başvurunun gönderilmesi doğrudan kabul edildiğiniz anlamına gelmez.',
    resolveApprovedRoles: () => [CONFIG.roles.ia],
    removeTakimsiz: true,
  },

  isd: {
    key: 'isd',
    name: 'ISD — İç Güvenlik Departmanı',
    emoji: '🔒',
    color: 0x2C3E50,
    headerTitle: '# 🔒 SMC | ISD BAŞVURUSU',
    headerSubtitle: '**INTERNAL SECURITY DEPARTMENT — PERSONNEL APPLICATION**',
    intro: 'SMC bünyesindeki İç Güvenlik Departmanına katılmak isteyen adayların aşağıdaki soruları eksiksiz yanıtlaması gerekmektedir.',
    selectQuestion: null,
    part1: {
      title: 'SMC | ISD Başvuru Formu',
      buttonLabel: '📝 ISD Başvuru Formunu Doldur',
      fields: [
        {
          id: 'q1',
          label: '1. Yaşınız kaçtır?',
          fullQuestion: '1. Yaşınız kaçtır? (Yalnızca yetkililer görebilir.)',
          placeholder: 'Örn: 17',
          style: TextInputStyle.Short,
          maxLength: 20,
        },
        {
          id: 'q2',
          label: '2. SCP-RP / askerî RP göreviniz oldu mu?',
          fullQuestion: '2. Daha önce herhangi bir SCP-RP veya askerî RP organizasyonunda görev aldınız mı?',
          placeholder: 'Varsa deneyimlerinizi belirtin...',
          style: TextInputStyle.Paragraph,
          maxLength: 500,
        },
        {
          id: 'q3',
          label: '3. Neden ISD birimine katılmak istiyorsunuz?',
          fullQuestion: '3. Neden ISD birimine katılmak istiyorsunuz?',
          placeholder: 'ISD birimine katılma nedeninizi açıklayın...',
          style: TextInputStyle.Paragraph,
          maxLength: 500,
        },
        {
          id: 'q4',
          label: '4. Tesiste güvenlik ihlalinde ne yaparsınız?',
          fullQuestion: '4. Bir tesiste güvenlik ihlali yaşandığında nasıl hareket edersiniz?',
          placeholder: 'Güvenlik ihlali müdahale adımlarınızı yazın...',
          style: TextInputStyle.Paragraph,
          maxLength: 500,
        },
        {
          id: 'q5',
          label: '5. Aktif olduğunuz saatler? (3-10 aralığı)',
          fullQuestion: '5. Günün hangi saatlerinde aktif olabilirsiniz? (3-10 aralık biçiminde)',
          placeholder: 'Örn: 16:00 - 22:00 (Günde 6 saat / 3-10 aralığı)',
          style: TextInputStyle.Short,
          maxLength: 100,
        },
      ],
    },
    part2: null,
    waitingTitle: '🔒 SMC — INTERNAL SECURITY DEPARTMENT',
    waitingMessage:
      '**SMC — INTERNAL SECURITY DEPARTMENT**\n\n' +
      '> ⏳ Başvurular yetkili **ISD** personeli tarafından değerlendirilecektir.\n' +
      '> ⚠️ Başvurunun gönderilmesi doğrudan kabul edildiğiniz anlamına gelmez.',
    resolveApprovedRoles: () => [CONFIG.roles.isd],
    removeTakimsiz: true,
  },

  rrt: {
    key: 'rrt',
    name: 'RRT — Hızlı Müdahale Ekibi',
    emoji: '🚨',
    color: 0xC0392B,
    headerTitle: '# 🚨 SMC | RRT BAŞVURUSU',
    headerSubtitle: '**RAPID RESPONSE TEAM — PERSONNEL APPLICATION**',
    intro: 'SMC bünyesindeki Hızlı Müdahale Ekibine katılmak isteyen adayların aşağıdaki soruları eksiksiz yanıtlaması gerekmektedir.',
    selectQuestion: null,
    part1: {
      title: 'SMC | RRT Başvurusu (1/2)',
      buttonLabel: '📝 1. Bölümü Doldur',
      fields: [
        {
          id: 'q1',
          label: '1. Yaşınız kaçtır?',
          fullQuestion: '1. Yaşınız kaçtır? (Yalnızca yetkililer görebilir.)',
          placeholder: 'Örn: 17',
          style: TextInputStyle.Short,
          maxLength: 20,
        },
        {
          id: 'q2',
          label: '2. SCP-RP / askerî RP göreviniz oldu mu?',
          fullQuestion: '2. Daha önce herhangi bir SCP-RP veya askerî RP organizasyonunda görev aldınız mı?',
          placeholder: 'Varsa deneyimlerinizi yazın...',
          style: TextInputStyle.Paragraph,
          maxLength: 500,
        },
        {
          id: 'q3',
          label: '3. Neden RRT birimine katılmak istiyorsunuz?',
          fullQuestion: '3. Neden RRT birimine katılmak istiyorsunuz?',
          placeholder: 'RRT ekibine katılma amacınızı açıklayın...',
          style: TextInputStyle.Paragraph,
          maxLength: 500,
        },
      ],
    },
    part2: {
      title: 'SMC | RRT Kişisel Yeterlilik (2/2)',
      buttonLabel: '📋 2. Bölüm: Kişisel Yeterlilik',
      fields: [
        {
          id: 'q4',
          label: '4. Hızlı karar & sorumluluğa güvenin nedir?',
          fullQuestion: '4. Hızlı karar verme ve sorumluluk alma konusunda kendinize güveniyor musunuz?',
          placeholder: 'Kriz anlarındaki karar alma sürecinizi açıklayın...',
          style: TextInputStyle.Paragraph,
          maxLength: 500,
        },
        {
          id: 'q5',
          label: '5. Stresli RP\'de sakin kalabilir misiniz?',
          fullQuestion: '5. Yoğun ve stresli RP senaryolarında sakin kalabilir misiniz?',
          placeholder: 'Baskı altındaki tutumunuzu belirtin...',
          style: TextInputStyle.Paragraph,
          maxLength: 500,
        },
        {
          id: 'q6',
          label: '6. Aktif olduğunuz saatler? (3-10 aralığı)',
          fullQuestion: '6. Günün hangi saatlerinde aktif olabilirsiniz? (3-10 aralık biçiminde)',
          placeholder: 'Örn: 17:00 - 23:00 (Günde 6 saat / 3-10 aralığı)',
          style: TextInputStyle.Short,
          maxLength: 100,
        },
      ],
    },
    waitingTitle: '🚨 SMC — RAPID RESPONSE TEAM COMMAND',
    waitingMessage:
      '**SMC — RAPID RESPONSE TEAM COMMAND**\n\n' +
      '> ⏳ Başvurular yetkili **RRT** personeli tarafından değerlendirilecektir.\n' +
      '> ⚠️ Başvurunun gönderilmesi doğrudan kabul edildiğiniz anlamına gelmez.',
    resolveApprovedRoles: () => [CONFIG.roles.rrt],
    removeTakimsiz: true,
  },

  org: {
    key: 'org',
    name: 'Organizasyon Takımları',
    emoji: '🌐',
    color: 0x16A085,
    headerTitle: '# 🌐 SMC | ORGANİZASYON BAŞVURUSU',
    headerSubtitle: '**I. TEMEL BİLGİLER & II. ORGANİZASYON VE RP**',
    intro: 'Katılmak istediğiniz organizasyonu aşağıdan seçerek başvuru formunu doldurunuz.',
    selectQuestion: {
      id: 'org_choice',
      label: '3. Hangi organizasyona katılmak istiyorsunuz?',
      placeholder: '🌐 Katılmak istediğiniz organizasyonu seçin...',
      options: [
        { value: 'KGK', label: 'KGK (GOC) – Küresel Gizli Koalisyon', description: 'Küresel Gizli Koalisyon Birliği', emoji: '🛡️' },
        { value: 'LHO', label: 'LHO – Leviathan Kafası Organizasyonu', description: 'Leviathan Kafası Organizasyonu', emoji: '🌊' },
        { value: 'TSH', label: 'TSH – Yılanın Eli', description: 'Yılanın Eli (The Serpent\'s Hand)', emoji: '🐍' },
      ],
    },
    part1: {
      title: 'SMC | Organizasyon Temel Bilgiler (1/2)',
      fields: [
        {
          id: 'q1',
          label: '1. Yaşınız kaçtır?',
          fullQuestion: '1. Yaşınız kaçtır? (Yalnızca yetkililer görebilir.)',
          placeholder: 'Örn: 17',
          style: TextInputStyle.Short,
          maxLength: 20,
        },
        {
          id: 'q2',
          label: '2. SCP-RP / askerî RP deneyiminiz oldu mu?',
          fullQuestion: '2. Daha önce SCP-RP veya askerî RP deneyiminiz oldu mu?',
          placeholder: 'Varsa deneyimlerinizi detaylandırın...',
          style: TextInputStyle.Paragraph,
          maxLength: 500,
        },
      ],
    },
    part2: {
      title: 'SMC | Organizasyon ve RP Formu (2/2)',
      buttonLabel: '📋 2. Bölüm: II. Organizasyon ve RP',
      fields: [
        {
          id: 'q4',
          label: '4. Neden bu organizasyon & neler biliyorsun?',
          fullQuestion: '4. Seçtiğiniz organizasyona neden katılmak istiyorsunuz ve hakkında neler biliyorsunuz?',
          placeholder: 'Organizasyon hakkında bilginizi ve motivasyonunuzu yazın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q5',
          label: '5. RP nedir & emir-komuta neden önemlidir?',
          fullQuestion: '5. Roleplay (RP) nedir ve emir-komuta düzeni neden önemlidir?',
          placeholder: 'RP anlayışınızı ve hiyerarşinin önemini açıklayın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q6',
          label: '6. İhlal / ekip anlaşmazlığında ne yaparsın?',
          fullQuestion: '6. Görev sırasında bir kural ihlali veya ekip içi anlaşmazlık yaşanırsa nasıl davranırsınız?',
          placeholder: 'Çözüm yaklaşımınızı yazın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q7',
          label: '7. Aktif olduğunuz saatler? (3-10 aralığı)',
          fullQuestion: '7. Günün hangi saatlerinde aktif olabilirsiniz? (3-10 aralık biçiminde)',
          placeholder: 'Örn: 15:00 - 21:00 (Günde 6 saat / 3-10 aralığı)',
          style: TextInputStyle.Short,
          maxLength: 100,
        },
        {
          id: 'q8',
          label: '8. Kurallara uymayı kabul ediyor musunuz?',
          fullQuestion: '8. SMC ve seçtiğiniz organizasyonun kurallarına uymayı kabul ediyor musunuz?',
          placeholder: 'Evet / Kabul ediyorum',
          style: TextInputStyle.Short,
          maxLength: 100,
        },
      ],
    },
    waitingTitle: '🌐 SMC — ORGANİZASYON KOMUTANLIĞI',
    waitingMessage:
      '**SMC — ORGANİZASYON KOMUTANLIĞI**\n\n' +
      '> ⏳ Başvurular yetkili personel tarafından değerlendirilecektir.\n' +
      '> ⚠️ Başvurunun gönderilmesi doğrudan kabul edildiğiniz anlamına gelmez.',
    resolveApprovedRoles: (app) => {
      const roleId = CONFIG.roles.org[app.selectedSubOption];
      return roleId ? [roleId] : [];
    },
    removeTakimsiz: true,
  },
};

/**
 * Bağımsız Başvuru Formları (Form 3: O5, Form 4: Subay, Form 5: Paşa, Form 6: Yetkili)
 */
const STANDALONE_FORMS = {
  o5: {
    key: 'o5',
    name: 'O5 Konseyi Başvurusu',
    emoji: '👁️',
    color: 0x8E44AD,
    panelChannelId: CONFIG.channels.panels.o5,
    logChannelId: CONFIG.channels.logs.o5,
    approvedRoles: [CONFIG.roles.o5],
    part1: {
      title: 'SMC | O5 Konseyi Başvurusu',
      fields: [
        {
          id: 'q1',
          label: '1. SMC içinde hangi görevlerde bulundun?',
          fullQuestion: '1. SMC içerisinde hangi görevlerde bulundun?',
          placeholder: 'Görev yaptığınız birim ve rütbeleri yazın...',
          style: TextInputStyle.Paragraph,
          maxLength: 500,
        },
        {
          id: 'q2',
          label: '2. Neden O5 Konseyi\'ne katılmak istiyorsun?',
          fullQuestion: '2. Neden O5 Konseyi\'ne katılmak istiyorsun?',
          placeholder: 'O5 Konseyi hedeflerinizi açıklayın...',
          style: TextInputStyle.Paragraph,
          maxLength: 500,
        },
        {
          id: 'q3',
          label: '3. O5 Konseyi\'nin sorumlulukları nelerdir?',
          fullQuestion: '3. O5 Konseyi\'nin sorumlulukları sence nelerdir?',
          placeholder: 'Konseyin görev ve yetki alanlarını açıklayın...',
          style: TextInputStyle.Paragraph,
          maxLength: 500,
        },
        {
          id: 'q4',
          label: '4. Görevini kötüye kullanan komutana tepkin?',
          fullQuestion: '4. Bir komutan görevini kötüye kullanırsa nasıl davranırsınız?',
          placeholder: 'Alacağınız aksiyonu ve prosedürü yazın...',
          style: TextInputStyle.Paragraph,
          maxLength: 500,
        },
        {
          id: 'q5',
          label: '5. Aktif olduğunuz saatler? (3-10 aralığı)',
          fullQuestion: '5. Günün hangi saatlerinde aktif olabilirsiniz? (3-10 aralık biçiminde)',
          placeholder: 'Örn: 15:00 - 22:00 (Günde 7 saat / 3-10 aralığı)',
          style: TextInputStyle.Short,
          maxLength: 100,
        },
      ],
    },
    part2: null,
    waitingTitle: '👁️ SMC — O5 COUNCIL COMMAND',
    waitingMessage:
      '**SMC — O5 COUNCIL COMMAND**\n\n' +
      '> ⏳ Başvurunuz **O5 Konseyi** ve üst yönetim tarafından incelenecektir.\n' +
      '> ⚠️ Başvurunun gönderilmesi doğrudan kabul edildiğiniz anlamına gelmez.',
  },

  subay: {
    key: 'subay',
    name: 'Subay Başvurusu',
    emoji: '🎖️',
    color: 0x2980B9,
    panelChannelId: CONFIG.channels.panels.subay,
    logChannelId: CONFIG.channels.logs.subay,
    approvedRoles: [CONFIG.roles.subay],
    part1: {
      title: 'SMC | Subay Başvurusu (1/2)',
      fields: [
        {
          id: 'q1',
          label: '1. Yaşınız kaçtır?',
          fullQuestion: '1. Yaşınız kaçtır? (Yalnızca yetkililer görebilir.)',
          placeholder: 'Örn: 18',
          style: TextInputStyle.Short,
          maxLength: 20,
        },
        {
          id: 'q2',
          label: '2. Subaylık / yönetim deneyiminiz oldu mu?',
          fullQuestion: '2. Daha önce subaylık veya yönetim deneyiminiz oldu mu?',
          placeholder: 'Önceki liderlik ve subaylık geçmişinizi yazın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q3',
          label: '3. Neden subay olmak istiyorsunuz?',
          fullQuestion: '3. Neden subay olmak istiyorsunuz?',
          placeholder: 'Subay olma motivasyonunuzu belirtin...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q4',
          label: '4. Bir subayın temel görevleri nelerdir?',
          fullQuestion: '4. Bir subayın temel görevleri nelerdir?',
          placeholder: 'Subayın sorumluluklarını özetleyin...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q5',
          label: '5. Personel disiplinini nasıl sağlarsınız?',
          fullQuestion: '5. Emrinizdeki personellerin disiplinini nasıl sağlarsınız?',
          placeholder: 'Disiplin ve düzen yaklaşımınızı açıklayın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
      ],
    },
    part2: {
      title: 'SMC | Subay Başvurusu (2/2)',
      buttonLabel: '📋 2. Bölümü Tamamla (Subay)',
      fields: [
        {
          id: 'q6',
          label: '6. Personel anlaşmazlığını nasıl çözersiniz?',
          fullQuestion: '6. Personeller arasında anlaşmazlık yaşanırsa nasıl çözersiniz?',
          placeholder: 'Arabuluculuk ve çözüm yönteminizi yazın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q7',
          label: '7. Organizasyona ne katkılar sağlarsınız?',
          fullQuestion: '7. Organizasyonunuza ne gibi katkılar sağlayabilirsiniz?',
          placeholder: 'Eğitim, aktiflik, düzen vb. katkılarınızı yazın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q8',
          label: '8. Günlük aktiflik süreniz ne kadar?',
          fullQuestion: '8. Günlük aktiflik süreniz ne kadar?',
          placeholder: 'Örn: Günde 4-6 saat',
          style: TextInputStyle.Short,
          maxLength: 100,
        },
      ],
    },
    waitingTitle: '🎖️ SMC — OFFICER COMMAND',
    waitingMessage:
      '**SMC — OFFICER COMMAND**\n\n' +
      '> ⏳ Başvurular ilgili organizasyonun üst yönetimi tarafından değerlendirilecektir.\n' +
      '> ⚠️ Başvurunun gönderilmesi doğrudan subay rütbesi kazanıldığı anlamına gelmez.',
  },

  pasa: {
    key: 'pasa',
    name: 'Üst Düzey Komutan (Paşa) Başvurusu',
    emoji: '⭐',
    color: 0xD4AF37,
    panelChannelId: CONFIG.channels.panels.pasa,
    logChannelId: CONFIG.channels.logs.pasa,
    approvedRoles: [CONFIG.roles.pasa],
    part1: {
      title: 'SMC | Üst Düzey Komutan Formu (1/2)',
      fields: [
        {
          id: 'q1',
          label: '1. Yaşınız kaçtır?',
          fullQuestion: '1. Yaşınız kaçtır? (Yalnızca üst yönetim görebilir.)',
          placeholder: 'Örn: 19',
          style: TextInputStyle.Short,
          maxLength: 20,
        },
        {
          id: 'q2',
          label: '2. Şu anki organizasyonunuz ve rütbeniz?',
          fullQuestion: '2. Şu anki organizasyonunuz ve rütbeniz nedir?',
          placeholder: 'Örn: LHO — Albay',
          style: TextInputStyle.Short,
          maxLength: 100,
        },
        {
          id: 'q3',
          label: '3. Önceki komutanlık / üst yönetim görevin?',
          fullQuestion: '3. Daha önce komutanlık veya üst düzey yönetim görevi yaptınız mı?',
          placeholder: 'Komutanlık geçmişinizi detaylandırın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q4',
          label: '4. Neden Paşa olmak istiyorsunuz?',
          fullQuestion: '4. Neden Paşa olmak istiyorsunuz?',
          placeholder: 'Üst düzey komutanlık vizyonunuzu yazın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q5',
          label: '5. Organizasyon yönetiminde öncelikleriniz?',
          fullQuestion: '5. Bir organizasyonu yönetirken nelere dikkat edersiniz?',
          placeholder: 'Yönetim prensiplerinizi açıklayın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
      ],
    },
    part2: {
      title: 'SMC | Üst Düzey Komutan Formu (2/2)',
      buttonLabel: '📋 2. Bölümü Tamamla (Paşa)',
      fields: [
        {
          id: 'q6',
          label: '6. Personel anlaşmazlığını nasıl çözersiniz?',
          fullQuestion: '6. Personeller arasında anlaşmazlık yaşanırsa nasıl çözersiniz?',
          placeholder: 'Tarafsız çözüm yaklaşımınızı anlatın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q7',
          label: '7. Organizasyon gelişimi için planlarınız?',
          fullQuestion: '7. Organizasyonun gelişmesi için hangi çalışmaları yapmayı planlıyorsunuz?',
          placeholder: 'Eğitim, operasyon, büyüme planlarınızı yazın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q8',
          label: '8. Aktif olmayan personelle nasıl ilgilenir?',
          fullQuestion: '8. Aktif olmayan veya görevlerini yerine getirmeyen personellerle nasıl ilgilenirsiniz?',
          placeholder: 'Takip ve yaptırım yaklaşımınızı açıklayın...',
          style: TextInputStyle.Paragraph,
          maxLength: 450,
        },
        {
          id: 'q9',
          label: '9. Günlük ve haftalık aktiflik süreniz?',
          fullQuestion: '9. Günlük ve haftalık ne kadar aktif olabilirsiniz?',
          placeholder: 'Örn: Günlük 4 saat / Haftalık 28 saat',
          style: TextInputStyle.Short,
          maxLength: 100,
        },
      ],
    },
    waitingTitle: '⭐ SMC — HIGH COMMAND',
    waitingMessage:
      '**SMC — HIGH COMMAND**\n\n' +
      '> ⏳ Başvurular **O5 Konseyi** ve yetkili üst yönetim tarafından değerlendirilecektir.\n' +
      '> ⚠️ Başvurunun gönderilmesi doğrudan Paşa rütbesi kazanıldığı anlamına gelmez.',
  },

  yetkili: {
    key: 'yetkili',
    name: 'Yetkili Başvurusu',
    emoji: '🛡️',
    color: 0xE74C3C,
    panelChannelId: CONFIG.channels.panels.yetkili,
    logChannelId: CONFIG.channels.logs.yetkili,
    approvedRoles: [CONFIG.roles.yetkili],
    part1: {
      title: 'SMC | Yetkili Başvuru Formu (1/2)',
      fields: [
        {
          id: 'q1',
          label: '1. Yaşınız kaçtır?',
          fullQuestion: '1. Yaşınız kaçtır? (Yalnızca üst yönetim görebilir.)',
          placeholder: 'Örn: 18',
          style: TextInputStyle.Short,
          maxLength: 20,
        },
        {
          id: 'q2',
          label: '2. SMC organizasyonunuz ve rütbeniz nedir?',
          fullQuestion: '2. SMC\'deki organizasyonunuz ve rütbeniz nedir?',
          placeholder: 'Örn: MTF E-11 — Kıdemli Operatör',
          style: TextInputStyle.Short,
          maxLength: 100,
        },
        {
          id: 'q3',
          label: '3. Daha önce yetkililik deneyiminiz oldu mu?',
          fullQuestion: '3. Daha önce yetkililik deneyiminiz oldu mu?',
          placeholder: 'Varsa moderasyon / yöneticilik tecrübeleriniz...',
          style: TextInputStyle.Paragraph,
          maxLength: 420,
        },
        {
          id: 'q4',
          label: '4. Neden SMC\'de yetkili olmak istiyorsunuz?',
          fullQuestion: '4. Neden SMC\'de yetkili olmak istiyorsunuz?',
          placeholder: 'Yetkili ekibine katılma motivasyonunuz...',
          style: TextInputStyle.Paragraph,
          maxLength: 420,
        },
        {
          id: 'q5',
          label: '5. Oyuncu kural ihlalinde nasıl davranırsın?',
          fullQuestion: '5. Bir oyuncu kural ihlali yaparsa nasıl hareket edersiniz?',
          placeholder: 'Kanıt, uyarı ve ceza prosedürünüzü yazın...',
          style: TextInputStyle.Paragraph,
          maxLength: 420,
        },
      ],
    },
    part2: {
      title: 'SMC | Yetkili Başvuru Formu (2/2)',
      buttonLabel: '📋 2. Bölümü Tamamla (Yetkili)',
      fields: [
        {
          id: 'q6',
          label: '6. İki personel anlaşmazlığını nasıl çözer?',
          fullQuestion: '6. İki personel arasında anlaşmazlık yaşanırsa nasıl çözersiniz?',
          placeholder: 'Tarafsız ve yapıcı çözüm yaklaşımınız...',
          style: TextInputStyle.Paragraph,
          maxLength: 420,
        },
        {
          id: 'q7',
          label: '7. Günlük ne kadar aktif olabilirsiniz?',
          fullQuestion: '7. Günlük ne kadar aktif olabilirsiniz?',
          placeholder: 'Örn: Günde 5 saat',
          style: TextInputStyle.Short,
          maxLength: 100,
        },
        {
          id: 'q8',
          label: '8. SMC yönetimine ne katkılar sağlarsınız?',
          fullQuestion: '8. SMC yönetimine ne gibi katkılar sağlayabilirsiniz?',
          placeholder: 'Sunucuya ve ekibe katacağınız değerler...',
          style: TextInputStyle.Paragraph,
          maxLength: 420,
        },
        {
          id: 'q9',
          label: '9. Yetkiyi kötüye kullanmamak için tavrın?',
          fullQuestion: '9. Yetkilerinizi kötüye kullanmamak için nasıl davranırsınız?',
          placeholder: 'Adalet, şeffaflık ve tarafsızlık anlayışınız...',
          style: TextInputStyle.Paragraph,
          maxLength: 420,
        },
        {
          id: 'q10',
          label: '10. Yönetim kuralları ve sınırları kabul mü?',
          fullQuestion: '10. SMC yönetim kurallarına ve yetki sınırlarına uymayı kabul ediyor musunuz?',
          placeholder: 'Evet / Kabul ediyorum',
          style: TextInputStyle.Short,
          maxLength: 100,
        },
      ],
    },
    waitingTitle: '🛡️ SMC — HIGH COMMAND & MANAGEMENT',
    waitingMessage:
      '**SMC — HIGH COMMAND & MANAGEMENT**\n\n' +
      '> ⏳ Başvurular **üst yönetim** tarafından değerlendirilecektir.\n' +
      '> ⚠️ Başvurunun gönderilmesi doğrudan yetkili olacağınız anlamına gelmez.',
  },
};

/**
 * Verilen form bölümü şemasından Discord ModalBuilder oluşturur.
 */
function buildModalFromSpec(customId, partSpec) {
  const modal = new ModalBuilder()
    .setCustomId(customId)
    .setTitle(partSpec.title);

  for (const field of partSpec.fields) {
    const input = new TextInputBuilder()
      .setCustomId(field.id)
      .setLabel(field.label)
      .setStyle(field.style)
      .setRequired(true);

    if (field.placeholder) input.setPlaceholder(field.placeholder);
    if (field.maxLength) input.setMaxLength(field.maxLength);

    modal.addComponents(new ActionRowBuilder().addComponents(input));
  }

  return modal;
}

module.exports = {
  TEAM_OPTIONS,
  TEAM_BRANCHES,
  STANDALONE_FORMS,
  buildModalFromSpec,
};
