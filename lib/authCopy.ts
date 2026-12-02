import type { SupportedLocale } from "@/lib/demoData";

export const AUTH_COPY: Record<
  SupportedLocale,
  {
    loginTitle: string;
    loginSubtitle: string;
    mobileLabel: string;
    mobileInvalid: string;
    agreePrefix: string;
    agreeAnd: string;
    terms: string;
    privacy: string;
    agreeRequired: string;
    continue: string;
    demoNote: string;
    createTitle: string;
    createSubtitle: string;
    confirmTitle: string;
    confirmSubtitle: string;
    mismatch: string;
    enterTitle: string;
    enterSubtitle: string;
    welcomeBack: string;
    wrongPin: string;
    cooldown: string;
    forgot: string;
    notYou: string;
    changeNumber: string;
    deleteKey: string;
    footerAgree: string;
  }
> = {
  en: {
    loginTitle: "Log in to eLhui",
    loginSubtitle: "Enter your mobile number to continue.",
    mobileLabel: "Mobile Number",
    mobileInvalid: "Enter a valid PH mobile number (09XX XXX XXXX).",
    agreePrefix: "I agree to the",
    agreeAnd: "and",
    terms: "Terms and Conditions",
    privacy: "Privacy Policy",
    agreeRequired: "Please accept the Terms and Privacy Policy to continue.",
    continue: "Continue",
    demoNote: "Demo login. No SMS or real account is used.",
    createTitle: "Create your MPIN",
    createSubtitle: "Choose a 4-digit MPIN. You'll use it every time you open eLhui.",
    confirmTitle: "Confirm your MPIN",
    confirmSubtitle: "Enter the same 4 digits again.",
    mismatch: "MPINs didn't match. Please create it again.",
    enterTitle: "Enter your MPIN",
    enterSubtitle: "Enter your 4-digit MPIN to open eLhui.",
    welcomeBack: "Welcome back",
    wrongPin: "Wrong MPIN. {left} tries left.",
    cooldown: "Too many wrong tries. Try again in {sec}s.",
    forgot: "Forgot MPIN?",
    notYou: "Not you? Log in with another number",
    changeNumber: "Change number",
    deleteKey: "Delete",
    footerAgree: "By continuing, you agree to eLhui's",
  },
  tl: {
    loginTitle: "Mag-log in sa eLhui",
    loginSubtitle: "Ilagay ang mobile number mo para magpatuloy.",
    mobileLabel: "Mobile Number",
    mobileInvalid: "Maglagay ng tamang PH mobile number (09XX XXX XXXX).",
    agreePrefix: "Sumasang-ayon ako sa",
    agreeAnd: "at",
    terms: "Terms and Conditions",
    privacy: "Privacy Policy",
    agreeRequired: "Paki-accept ang Terms at Privacy Policy para magpatuloy.",
    continue: "Magpatuloy",
    demoNote: "Demo login lang. Walang SMS o totoong account na ginagamit.",
    createTitle: "Gumawa ng MPIN",
    createSubtitle: "Pumili ng 4-digit MPIN. Gagamitin mo ito tuwing bubuksan ang eLhui.",
    confirmTitle: "Kumpirmahin ang MPIN",
    confirmSubtitle: "Ilagay ulit ang parehong 4 na digit.",
    mismatch: "Hindi nagtugma ang MPIN. Gumawa ulit.",
    enterTitle: "Ilagay ang MPIN",
    enterSubtitle: "Ilagay ang 4-digit MPIN mo para buksan ang eLhui.",
    welcomeBack: "Welcome back",
    wrongPin: "Maling MPIN. May {left} subok ka pa.",
    cooldown: "Masyadong maraming maling subok. Subukan ulit sa {sec}s.",
    forgot: "Nakalimutan ang MPIN?",
    notYou: "Hindi ikaw? Mag-log in gamit ang ibang number",
    changeNumber: "Palitan ang number",
    deleteKey: "Burahin",
    footerAgree: "Sa pagpapatuloy, sumasang-ayon ka sa",
  },
  ceb: {
    loginTitle: "Mag-log in sa eLhui",
    loginSubtitle: "Ibutang ang imong mobile number aron mopadayon.",
    mobileLabel: "Mobile Number",
    mobileInvalid: "Ibutang ang sakto nga PH mobile number (09XX XXX XXXX).",
    agreePrefix: "Mouyon ko sa",
    agreeAnd: "ug",
    terms: "Terms and Conditions",
    privacy: "Privacy Policy",
    agreeRequired: "Palihug dawata ang Terms ug Privacy Policy aron mopadayon.",
    continue: "Padayon",
    demoNote: "Demo login ra. Walay SMS o tinuod nga account nga gigamit.",
    createTitle: "Paghimo og MPIN",
    createSubtitle: "Pili og 4-digit MPIN. Gamiton nimo kini matag abli sa eLhui.",
    confirmTitle: "Kumpirmaha ang MPIN",
    confirmSubtitle: "Ibutang pag-usab ang parehas nga 4 ka digit.",
    mismatch: "Wala nagtugma ang MPIN. Paghimo pag-usab.",
    enterTitle: "Ibutang ang MPIN",
    enterSubtitle: "Ibutang ang imong 4-digit MPIN aron maablihan ang eLhui.",
    welcomeBack: "Welcome back",
    wrongPin: "Sayop nga MPIN. {left} pa ka sulay.",
    cooldown: "Daghan na kaayo nga sayop. Sulayi pag-usab sulod sa {sec}s.",
    forgot: "Nakalimtan ang MPIN?",
    notYou: "Dili ikaw? Mag-log in gamit ang laing number",
    changeNumber: "Ilisi ang number",
    deleteKey: "Papasa",
    footerAgree: "Sa pagpadayon, mouyon ka sa",
  },
};
