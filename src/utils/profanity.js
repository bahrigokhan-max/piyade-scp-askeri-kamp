/**
 * Türkçe ve genel küfür / argo filtresi.
 * SADECE Form 1'deki "Ad" alanı için kullanılır (Roblox kullanıcı adı için kullanılmaz!).
 * Normal Türkçe isimlerde yanlış pozitif (false positive) üretmeyecek şekilde tasarlanmıştır.
 */

// Tam kelime (veya boşluksuz tam eşleşme) olarak engellenen kısa argo/küfürler
const EXACT_WORDS = new Set([
  'amk', 'aq', 'amq', 'mk', 'mq', 'oc', 'sg', 'sk', 'am', 'pic',
  'got', 'sik', 'bok', 'mal', 'salak', 'aptal', 'ezik', 'ibne',
  'pust', 'gavat', 'lavuk', 'hiyar', 'kasar', 'kahpe', 'surtuk',
  'kaltak', 'fahise', 'orospu', 'pezevenk', 'yavsak', 'dallama',
  'dangalak', 'gerizekali', 'serefsiz', 'namussuz', 'haysiyetsiz',
  'alcak', 'kopek', 'it', 'esek', 'okuz', 'domuz', 'zibidi',
  'yarrak', 'yarak', 'tasak', 'tassak', 'amcik', 'amcuk', 'gotelek',
  'gotveren', 'ibnetor', 'piç', 'sikik', 'siktir', 'sikis', 'sikerim',
  'sikeyim', 'sikerler', 'sktr', 'sktir', 'hassiktir', 'hasiktir',
  'ananin', 'anani', 'bacini', 'bacinin', 'avradini', 'ceddini',
  'sokuk', 'sokarım', 'sokarim', 'zikkim', 'geber', 'oç', 'o.c',
  'fuck', 'shit', 'bitch', 'dick', 'pussy', 'cunt', 'whore', 'slut',
  'bastard', 'asshole', 'motherfucker', 'nigger', 'nigga', 'faggot',
]);

// Uzun / kök bazlı küfürler (kelime veya bitişik metin içinde geçse dahi engellenir)
const ROOT_PATTERNS = [
  'orospu', 'pezevenk', 'yavsak', 'siktir', 'hassiktir', 'hasiktir',
  'sikerim', 'sikeyim', 'sikik', 'sikis', 'amcik', 'amcuk', 'yarrak',
  'tassak', 'gotveren', 'gotelek', 'serefsiz', 'gerizekali', 'dangalak',
  'namussuz', 'haysiyetsiz', 'fahise', 'surtuk', 'kaltak', 'kahpe',
  'dallama', 'ibnetor', 'ananisik', 'anansik', 'bacini', 'avradini',
  'motherfuck', 'asshole', 'nigger', 'faggot', 'bitch', 'fuck',
];

function normalizeTurkish(str) {
  return String(str || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');
}

function deLeet(str) {
  return str
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    .replace(/!/g, 'i');
}

function collapseRepeats(str) {
  return str.replace(/(.)\1+/g, '$1');
}

/**
 * Verilen "Ad" metninde küfür veya argo olup olmadığını kontrol eder.
 * @returns {{ flagged: boolean, reason: string | null }}
 */
function checkProfanity(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return { flagged: false, reason: null };

  const normalized = normalizeTurkish(text);
  const leetFixed = deLeet(normalized);

  // 1. Kelime bazlı kontrol (noktalama ile ayrılmış parçalar)
  const words = leetFixed
    .split(/[^a-z]+/)
    .filter(Boolean);

  for (const w of words) {
    const collapsed = collapseRepeats(w);
    if (EXACT_WORDS.has(w) || EXACT_WORDS.has(collapsed)) {
      return { flagged: true, reason: 'Ad bölümünde uygunsuz/küfür veya argo ifade tespit edildi.' };
    }
    // Türkçe ek almış net küfürler (örn. "siktirgit", "orospucocugu", "picler", "gotunu")
    for (const root of ROOT_PATTERNS) {
      if (w.includes(root) || collapsed.includes(collapseRepeats(root))) {
        return { flagged: true, reason: 'Ad bölümünde uygunsuz/küfür veya argo ifade tespit edildi.' };
      }
    }
  }

  // 2. Harflerin arasına boşluk veya sembol koyarak gizleme kontrolü ("a m k", "o.ç", "s.i.k", "p i ç")
  const compact = leetFixed.replace(/[^a-z]/g, '');
  const compactCollapsed = collapseRepeats(compact);

  if (EXACT_WORDS.has(compact) || EXACT_WORDS.has(compactCollapsed)) {
    return { flagged: true, reason: 'Ad bölümünde uygunsuz/küfür veya argo ifade tespit edildi.' };
  }

  // Bitişik yazılmış uzun kök küfürler ("amkçocuğu", "s2kerim" vb.)
  for (const root of ROOT_PATTERNS) {
    if (compact.includes(root) || compactCollapsed.includes(collapseRepeats(root))) {
      return { flagged: true, reason: 'Ad bölümünde uygunsuz/küfür veya argo ifade tespit edildi.' };
    }
  }

  // "s2k", "s2m" gibi rakamlı kısaltmalar
  if (/(?:^|[^a-z])s2[km](?:[^a-z]|$)/i.test(normalized) || /^s2[km]/.test(normalized.replace(/[^a-z0-9]/g, ''))) {
    return { flagged: true, reason: 'Ad bölümünde uygunsuz/küfür veya argo ifade tespit edildi.' };
  }

  // Kısa 2-3 harfli küfürlerin tamamı tek harf boşluklu yazılmışsa ("a m k", "o c", "p i c", "g o t", "s i k")
  if (words.length >= 2 && words.every(w => w.length === 1)) {
    const joined = words.join('');
    if (EXACT_WORDS.has(joined) || EXACT_WORDS.has(collapseRepeats(joined))) {
      return { flagged: true, reason: 'Ad bölümünde uygunsuz/küfür veya argo ifade tespit edildi.' };
    }
  }

  return { flagged: false, reason: null };
}

module.exports = { checkProfanity, normalizeTurkish };
