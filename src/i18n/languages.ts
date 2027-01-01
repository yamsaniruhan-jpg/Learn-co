export interface AppLanguage {
  code: string;
  name: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
  speechLang: string;
}

const RTL_NAME_PATTERN = /arabic|hebrew|urdu|persian|farsi|pashto|sindhi|uyghur|yiddish|kurdish.*sorani|dhivehi/i;

export const SUPPORTED_LANGUAGES: AppLanguage[] = [
  { code: 'en', name: 'English', nativeName: 'English', dir: 'ltr', speechLang: 'en-US' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', dir: 'ltr', speechLang: 'es-ES' },
  { code: 'fr', name: 'French', nativeName: 'Français', dir: 'ltr', speechLang: 'fr-FR' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', dir: 'ltr', speechLang: 'de-DE' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', dir: 'ltr', speechLang: 'pt-BR' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', dir: 'ltr', speechLang: 'it-IT' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', dir: 'ltr', speechLang: 'nl-NL' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', dir: 'ltr', speechLang: 'pl-PL' },
  { code: 'sv', name: 'Swedish', nativeName: 'Svenska', dir: 'ltr', speechLang: 'sv-SE' },
  { code: 'da', name: 'Danish', nativeName: 'Dansk', dir: 'ltr', speechLang: 'da-DK' },
  { code: 'no', name: 'Norwegian', nativeName: 'Norsk', dir: 'ltr', speechLang: 'nb-NO' },
  { code: 'fi', name: 'Finnish', nativeName: 'Suomi', dir: 'ltr', speechLang: 'fi-FI' },
  { code: 'cs', name: 'Czech', nativeName: 'Čeština', dir: 'ltr', speechLang: 'cs-CZ' },
  { code: 'sk', name: 'Slovak', nativeName: 'Slovenčina', dir: 'ltr', speechLang: 'sk-SK' },
  { code: 'hu', name: 'Hungarian', nativeName: 'Magyar', dir: 'ltr', speechLang: 'hu-HU' },
  { code: 'ro', name: 'Romanian', nativeName: 'Română', dir: 'ltr', speechLang: 'ro-RO' },
  { code: 'bg', name: 'Bulgarian', nativeName: 'Български', dir: 'ltr', speechLang: 'bg-BG' },
  { code: 'hr', name: 'Croatian', nativeName: 'Hrvatski', dir: 'ltr', speechLang: 'hr-HR' },
  { code: 'sr', name: 'Serbian', nativeName: 'Српски', dir: 'ltr', speechLang: 'sr-RS' },
  { code: 'sl', name: 'Slovenian', nativeName: 'Slovenščina', dir: 'ltr', speechLang: 'sl-SI' },
  { code: 'ca', name: 'Catalan', nativeName: 'Català', dir: 'ltr', speechLang: 'ca-ES' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', dir: 'ltr', speechLang: 'ru-RU' },
  { code: 'uk', name: 'Ukrainian', nativeName: 'Українська', dir: 'ltr', speechLang: 'uk-UA' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', dir: 'ltr', speechLang: 'tr-TR' },
  { code: 'el', name: 'Greek', nativeName: 'Ελληνικά', dir: 'ltr', speechLang: 'el-GR' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', dir: 'rtl', speechLang: 'ar-SA' },
  { code: 'he', name: 'Hebrew', nativeName: 'עברית', dir: 'rtl', speechLang: 'he-IL' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', dir: 'rtl', speechLang: 'ur-PK' },
  { code: 'fa', name: 'Persian', nativeName: 'فارسی', dir: 'rtl', speechLang: 'fa-IR' },
  { code: 'ps', name: 'Pashto', nativeName: 'پښتو', dir: 'rtl', speechLang: 'ps-AF' },
  { code: 'sd', name: 'Sindhi', nativeName: 'سنڌي', dir: 'rtl', speechLang: 'sd-PK' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr', speechLang: 'hi-IN' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', dir: 'ltr', speechLang: 'te-IN' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', dir: 'ltr', speechLang: 'ta-IN' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', dir: 'ltr', speechLang: 'kn-IN' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', dir: 'ltr', speechLang: 'ml-IN' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', dir: 'ltr', speechLang: 'bn-IN' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', dir: 'ltr', speechLang: 'mr-IN' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', dir: 'ltr', speechLang: 'gu-IN' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', dir: 'ltr', speechLang: 'pa-IN' },
  { code: 'or', name: 'Odia', nativeName: 'ଓଡ଼ିଆ', dir: 'ltr', speechLang: 'or-IN' },
  { code: 'ne', name: 'Nepali', nativeName: 'नेपाली', dir: 'ltr', speechLang: 'ne-NP' },
  { code: 'si', name: 'Sinhala', nativeName: 'සිංහල', dir: 'ltr', speechLang: 'si-LK' },
  { code: 'zh', name: 'Chinese (Simplified)', nativeName: '简体中文', dir: 'ltr', speechLang: 'zh-CN' },
  { code: 'zh-TW', name: 'Chinese (Traditional)', nativeName: '繁體中文', dir: 'ltr', speechLang: 'zh-TW' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', dir: 'ltr', speechLang: 'ja-JP' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', dir: 'ltr', speechLang: 'ko-KR' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', dir: 'ltr', speechLang: 'id-ID' },
  { code: 'ms', name: 'Malay', nativeName: 'Bahasa Melayu', dir: 'ltr', speechLang: 'ms-MY' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', dir: 'ltr', speechLang: 'vi-VN' },
  { code: 'th', name: 'Thai', nativeName: 'ไทย', dir: 'ltr', speechLang: 'th-TH' },
  { code: 'tl', name: 'Filipino', nativeName: 'Filipino', dir: 'ltr', speechLang: 'fil-PH' },
  { code: 'my', name: 'Burmese', nativeName: 'မြန်မာ', dir: 'ltr', speechLang: 'my-MM' },
  { code: 'km', name: 'Khmer', nativeName: 'ខ្មែរ', dir: 'ltr', speechLang: 'km-KH' },
  { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili', dir: 'ltr', speechLang: 'sw-KE' },
  { code: 'am', name: 'Amharic', nativeName: 'አማርኛ', dir: 'ltr', speechLang: 'am-ET' },
  { code: 'ha', name: 'Hausa', nativeName: 'Hausa', dir: 'ltr', speechLang: 'ha-NG' },
  { code: 'yo', name: 'Yoruba', nativeName: 'Yorùbá', dir: 'ltr', speechLang: 'yo-NG' },
  { code: 'zu', name: 'Zulu', nativeName: 'isiZulu', dir: 'ltr', speechLang: 'zu-ZA' },
  { code: 'af', name: 'Afrikaans', nativeName: 'Afrikaans', dir: 'ltr', speechLang: 'af-ZA' },
  { code: 'uz', name: 'Uzbek', nativeName: 'Oʻzbekcha', dir: 'ltr', speechLang: 'uz-UZ' },
  { code: 'kk', name: 'Kazakh', nativeName: 'Қазақша', dir: 'ltr', speechLang: 'kk-KZ' },
];

export const LANGUAGE_MAP = new Map<string, AppLanguage>(
  SUPPORTED_LANGUAGES.map((l) => [l.code, l])
);

export function isRtlLanguageName(nameOrCode: string): boolean {
  const known = LANGUAGE_MAP.get(nameOrCode);
  if (known) return known.dir === 'rtl';
  return RTL_NAME_PATTERN.test(nameOrCode);
}

export function resolveLanguage(code: string): AppLanguage {
  const clean = code.trim();
  const known = LANGUAGE_MAP.get(clean);
  if (known) return known;
  if (!clean) return SUPPORTED_LANGUAGES[0];
  return {
    code: clean,
    name: clean,
    nativeName: clean,
    dir: isRtlLanguageName(clean) ? 'rtl' : 'ltr',
    speechLang: 'en-US',
  };
}
