import { prefs, usePrefs } from "./prefs";

/**
 * English and Arabic for the first start and the first-time tips. The rest of the app is English
 * for now. Arabic text here needs a check by a native speaker before launch.
 */
const en = {
  "lang.title": "Choose your language",
  "lang.sub": "You can change it later in Settings.",
  "lang.continue": "Continue",
  "welcome.tagline": "Meet anyone. Catch up anytime.",
  "welcome.line": "Discover local businesses and people, see real reviews, and stay in touch: follow, chat, order and see what's new.",
  "welcome.start": "Get started",
  "welcome.have": "I already have an account",
  "intro.skip": "Skip",
  "intro.next": "Next",
  "intro.done": "Continue",
  "intro.1.title": "Discover what's around you",
  "intro.1.text": "Shops, home businesses, markets and events near you.",
  "intro.2.title": "Reviews you can trust",
  "intro.2.text": "Only people who really visited can rate, so nothing is fake.",
  "intro.3.title": "Don't just find them, connect",
  "intro.3.text": "Follow, chat, order or send a partner request.",
  "intro.4.title": "Met them in person? Keep it",
  "intro.4.text": "Scan once to connect, and save the moment with a selfie, voice note or the price.",
  "role.title": "What brings you here?",
  "role.sub": "You can add another profile later.",
  "role.personal": "Personal",
  "role.personal.text": "Connect with people and businesses you've met.",
  "role.business": "Business",
  "role.business.text": "A shop, brand, studio or company.",
  "role.home": "Home business",
  "role.home.text": "Sell from home, no licence needed to start.",
  "role.continue": "Continue",
  "signin.title": "Your real network starts here",
  "signin.sub": "Enter your email. We'll send a 6-digit code, no password.",
  "tip.got": "Got it",
  "tip.scanner": "Point at a business's QR or a person's code. Paper business cards work too.",
  "tip.moment": "Selfie, voice note, video or the price. Only you see it unless you choose.",
  "tip.audience": "Only me, me and them, or everyone. Public photos show on a business page after the owner approves.",
  "tip.feeling": "How did the visit feel? Businesses see the overall share, never your name.",
  "tip.wallet": "Everyone you've met in person lives here, with your moments.",
  "tip.ordering": "Ask for something from this page. The business replies here with price and delivery.",
  "tip.orders": "New orders land here. Reply with a price, delivery fee and your payment link.",
  "tip.posts": "Choose who sees it: people you met, your followers, or everyone.",
  "tip.postsPersonal": "Choose who sees it: only you, your followers, or everyone. It starts as only you.",
  "tip.paper": "Hold a printed card flat. English and Arabic both work.",
  "tip.partner": "Propose working together with another business.",
};

type Key = keyof typeof en;

const ar: Record<Key, string> = {
  "lang.title": "اختر لغتك",
  "lang.sub": "يمكنك تغييرها لاحقاً من الإعدادات.",
  "lang.continue": "متابعة",
  "welcome.tagline": "تعرّف على أي شخص. وابقَ على تواصل دائماً.",
  "welcome.line": "اكتشف الأعمال المحلية والأشخاص من حولك، واطّلع على تقييمات حقيقية، وابقَ على تواصل: تابع، تحدّث، اطلب، وتعرّف على كل جديد.",
  "welcome.start": "ابدأ الآن",
  "welcome.have": "لدي حساب بالفعل",
  "intro.skip": "تخطّي",
  "intro.next": "التالي",
  "intro.done": "متابعة",
  "intro.1.title": "اكتشف ما حولك",
  "intro.1.text": "متاجر، ومشاريع منزلية، وأسواق، وفعاليات قريبة منك.",
  "intro.2.title": "تقييمات تثق بها",
  "intro.2.text": "فقط من زار المكان فعلاً يمكنه التقييم، فلا توجد تقييمات مزيّفة.",
  "intro.3.title": "لا تكتفِ بالبحث، تواصل",
  "intro.3.text": "تابع، تحدّث، اطلب، أو أرسل طلب شراكة.",
  "intro.4.title": "التقيتم وجهاً لوجه؟ احتفظ باللحظة",
  "intro.4.text": "امسح الرمز مرة واحدة للتواصل، واحفظ اللحظة بصورة سيلفي أو رسالة صوتية أو السعر.",
  "role.title": "ما الذي جاء بك إلى هنا؟",
  "role.sub": "يمكنك إضافة ملف آخر لاحقاً.",
  "role.personal": "شخصي",
  "role.personal.text": "تواصل مع الأشخاص والأعمال التي التقيت بها.",
  "role.business": "نشاط تجاري",
  "role.business.text": "متجر، أو علامة تجارية، أو استوديو، أو شركة.",
  "role.home": "مشروع منزلي",
  "role.home.text": "بِع من منزلك، ولا تحتاج إلى رخصة للبدء.",
  "role.continue": "متابعة",
  "signin.title": "شبكتك الحقيقية تبدأ هنا",
  "signin.sub": "أدخل بريدك الإلكتروني. سنرسل لك رمزاً من 6 أرقام، بدون كلمة مرور.",
  "tip.got": "فهمت",
  "tip.scanner": "وجّه الكاميرا إلى رمز QR لنشاط تجاري أو رمز شخص. بطاقات العمل الورقية تعمل أيضاً.",
  "tip.moment": "سيلفي، أو رسالة صوتية، أو فيديو، أو السعر. لا يراها أحد غيرك إلا إذا اخترت ذلك.",
  "tip.audience": "أنا فقط، أو أنا وهم، أو الجميع. تظهر الصور العامة في صفحة النشاط بعد موافقة صاحبه.",
  "tip.feeling": "كيف كان شعورك بالزيارة؟ يرى أصحاب الأعمال النسبة الإجمالية فقط، ولا يرون اسمك أبداً.",
  "tip.wallet": "كل من التقيت بهم وجهاً لوجه موجودون هنا، مع لحظاتك.",
  "tip.ordering": "اطلب شيئاً من هذه الصفحة. سيرد صاحب النشاط هنا بالسعر وطريقة التوصيل.",
  "tip.orders": "تصل الطلبات الجديدة إلى هنا. رُدّ بالسعر ورسوم التوصيل ورابط الدفع.",
  "tip.posts": "اختر من يرى المنشور: من التقيت بهم، أو متابعوك، أو الجميع.",
  "tip.postsPersonal": "اختر من يرى المنشور: أنت فقط، أو متابعوك، أو الجميع. يبدأ لك وحدك.",
  "tip.paper": "ضع البطاقة المطبوعة بشكل مستوٍ. العربية والإنجليزية تعملان.",
  "tip.partner": "اقترح العمل مع نشاط تجاري آخر.",
};

export type Lang = "en" | "ar";
const DICTS: Record<Lang, Record<Key, string>> = { en, ar };

/** The phone's language decides the first suggestion. */
export function phoneLang(): Lang {
  const langs = typeof navigator === "undefined" ? [] : (navigator.languages ?? [navigator.language]);
  return langs.some((l) => l?.toLowerCase().startsWith("ar")) ? "ar" : "en";
}

export function useLang() {
  const p = usePrefs();
  const lang: Lang = p.lang ?? phoneLang();
  return {
    lang,
    chosen: !!p.lang,
    dir: lang === "ar" ? ("rtl" as const) : ("ltr" as const),
    t: (k: Key) => DICTS[lang][k] ?? en[k],
    setLang: (l: Lang) => prefs.set({ lang: l }),
  };
}

export type TKey = Key;
export const dictionaries = DICTS;
