import type { SupportedLocale } from "@/lib/demoData";

export interface AuthCopySet {
  loginTitle: string;
  loginSubtitle: string;
  loginTab: string;
  signupTab: string;
  mobileLabel: string;
  mobileInvalid: string;
  useDemoNumber: string;
  agreePrefix: string;
  agreeAnd: string;
  terms: string;
  privacy: string;
  agreeRequired: string;
  continue: string;
  sendSmsCode: string;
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
  editDetails: string;
  deleteKey: string;
  footerAgree: string;
  noAccountPrompt: string;
  createAccountLink: string;
  haveAccountPrompt: string;
  logInLink: string;
  // Sign up fields
  signupTitle: string;
  signupSubtitle: string;
  personalSection: string;
  cardBranchSection: string;
  fullNameLabel: string;
  fullNamePlaceholder: string;
  fullNameInvalid: string;
  emailLabel: string;
  emailPlaceholder: string;
  emailInvalid: string;
  birthdateLabel: string;
  birthdateInvalid: string;
  cardNumberLabel: string;
  cardNumberPlaceholder: string;
  cardNumberHint: string;
  cardNumberInvalid: string;
  addressLabel: string;
  addressPlaceholder: string;
  branchLabel: string;
  optionalTag: string;
  // SMS OTP verification
  otpTitle: string;
  otpResetTitle: string;
  otpSubtitle: string;
  otpSending: string;
  otpSentLive: string;
  otpDemoSender: string;
  otpDemoBodyPrefix: string;
  otpDemoAutofill: string;
  otpVerifyCta: string;
  otpVerifying: string;
  otpResend: string;
  otpResendIn: string;
  otpExpiresIn: string;
  otpExpired: string;
  otpInvalidFormat: string;
  otpWrongCode: string;
  otpVerifiedBadge: string;
  stepOf: string;
}

export const AUTH_COPY: Record<SupportedLocale, AuthCopySet> = {
  en: {
    loginTitle: "Log in to eLhui",
    loginSubtitle: "Enter your mobile number to continue.",
    loginTab: "Log In",
    signupTab: "Sign Up",
    mobileLabel: "Mobile Number",
    mobileInvalid: "Enter a valid PH mobile number (09XX XXX XXXX).",
    useDemoNumber: "Use demo number",
    agreePrefix: "I agree to the",
    agreeAnd: "and",
    terms: "Terms and Conditions",
    privacy: "Privacy Policy",
    agreeRequired: "Please accept the Terms and Privacy Policy to continue.",
    continue: "Continue",
    sendSmsCode: "Send SMS Code",
    demoNote: "Hybrid SMS verification: real SMS when configured, or instant Demo OTP.",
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
    editDetails: "Edit details",
    deleteKey: "Delete",
    footerAgree: "By continuing, you agree to eLhui's",
    noAccountPrompt: "New to eLhui?",
    createAccountLink: "Create an account",
    haveAccountPrompt: "Already have an account?",
    logInLink: "Log in",
    signupTitle: "Create your eLhui account",
    signupSubtitle: "Set up your profile, link your 24K card, and verify via SMS.",
    personalSection: "PERSONAL DETAILS",
    cardBranchSection: "24K CARD & BRANCH PROFILE",
    fullNameLabel: "Full Name",
    fullNamePlaceholder: "e.g. Juan Dela Cruz",
    fullNameInvalid: "Enter your full name (at least 2 characters).",
    emailLabel: "Email Address",
    emailPlaceholder: "you@example.com",
    emailInvalid: "Enter a valid email address.",
    birthdateLabel: "Date of Birth",
    birthdateInvalid: "Enter a valid birthdate (must be 18 or older).",
    cardNumberLabel: "24K Card Number",
    cardNumberPlaceholder: "24K-8841 or 16-digit card number",
    cardNumberHint: "Leave blank to auto-link a demo 24K Rewards Card (24K-8841).",
    cardNumberInvalid: "Enter a valid 24K card ID (e.g. 24K-8841) or 8-16 digit card number.",
    addressLabel: "Home Address",
    addressPlaceholder: "Barangay, City",
    branchLabel: "Preferred Branch",
    optionalTag: "Optional",
    otpTitle: "Verify your mobile number",
    otpResetTitle: "Verify SMS to reset MPIN",
    otpSubtitle: "Enter the 6-digit SMS code sent to",
    otpSending: "Sending SMS code...",
    otpSentLive: "SMS code sent to {mobile}",
    otpDemoSender: "eLhui SMS • Demo",
    otpDemoBodyPrefix: "Your verification code is",
    otpDemoAutofill: "Autofill",
    otpVerifyCta: "Verify Code",
    otpVerifying: "Verifying...",
    otpResend: "Resend SMS",
    otpResendIn: "Resend in {sec}s",
    otpExpiresIn: "Code expires in {time}",
    otpExpired: "Code expired. Request a new SMS code.",
    otpInvalidFormat: "Enter all 6 digits of your SMS code.",
    otpWrongCode: "Wrong SMS code. {left} tries left.",
    otpVerifiedBadge: "SMS Verified",
    stepOf: "Step {step} of {total}",
  },
  tl: {
    loginTitle: "Mag-log in sa eLhui",
    loginSubtitle: "Ilagay ang mobile number mo para magpatuloy.",
    loginTab: "Log In",
    signupTab: "Sign Up",
    mobileLabel: "Mobile Number",
    mobileInvalid: "Maglagay ng tamang PH mobile number (09XX XXX XXXX).",
    useDemoNumber: "Gamitin ang demo number",
    agreePrefix: "Sumasang-ayon ako sa",
    agreeAnd: "at",
    terms: "Terms and Conditions",
    privacy: "Privacy Policy",
    agreeRequired: "Paki-accept ang Terms at Privacy Policy para magpatuloy.",
    continue: "Magpatuloy",
    sendSmsCode: "Ipadala ang SMS Code",
    demoNote: "Hybrid SMS verification: totoong SMS kapag naka-configure, o instant Demo OTP.",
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
    editDetails: "Baguhin ang detalye",
    deleteKey: "Burahin",
    footerAgree: "Sa pagpapatuloy, sumasang-ayon ka sa",
    noAccountPrompt: "Bago sa eLhui?",
    createAccountLink: "Gumawa ng account",
    haveAccountPrompt: "May account ka na?",
    logInLink: "Mag-log in",
    signupTitle: "Gumawa ng eLhui account",
    signupSubtitle: "Ilagay ang profile mo, i-link ang 24K card, at mag-verify gamit ang SMS.",
    personalSection: "PERSONAL NA DETALYE",
    cardBranchSection: "24K CARD AT BRANCH PROFILE",
    fullNameLabel: "Buong Pangalan",
    fullNamePlaceholder: "hal. Juan Dela Cruz",
    fullNameInvalid: "Ilagay ang buong pangalan mo (at least 2 letters).",
    emailLabel: "Email Address",
    emailPlaceholder: "ikaw@example.com",
    emailInvalid: "Maglagay ng tamang email address.",
    birthdateLabel: "Petsa ng Kapanganakan",
    birthdateInvalid: "Maglagay ng tamang birthdate (dapat 18 taong gulang pataas).",
    cardNumberLabel: "24K Card Number",
    cardNumberPlaceholder: "24K-8841 o 16-digit card number",
    cardNumberHint: "Iwanang blangko para awtomatikong ma-link ang demo 24K Card (24K-8841).",
    cardNumberInvalid: "Maglagay ng tamang 24K card ID (hal. 24K-8841) o 8-16 digit card number.",
    addressLabel: "Tirahan (Address)",
    addressPlaceholder: "Barangay, Lungsod",
    branchLabel: "Preferred Branch",
    optionalTag: "Optional",
    otpTitle: "I-verify ang mobile number",
    otpResetTitle: "Mag-SMS verify para i-reset ang MPIN",
    otpSubtitle: "Ilagay ang 6-digit SMS code na ipinadala sa",
    otpSending: "Ipinapadala ang SMS code...",
    otpSentLive: "Naipadala ang SMS code sa {mobile}",
    otpDemoSender: "eLhui SMS • Demo",
    otpDemoBodyPrefix: "Ang verification code mo ay",
    otpDemoAutofill: "I-autofill",
    otpVerifyCta: "I-verify ang Code",
    otpVerifying: "Vini-verify...",
    otpResend: "Ipadala ulit ang SMS",
    otpResendIn: "Ipadala ulit sa {sec}s",
    otpExpiresIn: "Mag-e-expire ang code sa {time}",
    otpExpired: "Nag-expire na ang code. Magpadala ng bagong SMS code.",
    otpInvalidFormat: "Ilagay ang lahat ng 6 na digit ng SMS code.",
    otpWrongCode: "Maling SMS code. May {left} subok ka pa.",
    otpVerifiedBadge: "SMS Verified",
    stepOf: "Step {step} ng {total}",
  },
  ceb: {
    loginTitle: "Mag-log in sa eLhui",
    loginSubtitle: "Ibutang ang imong mobile number aron mopadayon.",
    loginTab: "Log In",
    signupTab: "Sign Up",
    mobileLabel: "Mobile Number",
    mobileInvalid: "Ibutang ang sakto nga PH mobile number (09XX XXX XXXX).",
    useDemoNumber: "Gamita ang demo number",
    agreePrefix: "Mouyon ko sa",
    agreeAnd: "ug",
    terms: "Terms and Conditions",
    privacy: "Privacy Policy",
    agreeRequired: "Palihug dawata ang Terms ug Privacy Policy aron mopadayon.",
    continue: "Padayon",
    sendSmsCode: "Ipadala ang SMS Code",
    demoNote: "Hybrid SMS verification: tinuod nga SMS kon naka-setup, o instant Demo OTP.",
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
    editDetails: "Usba ang detalye",
    deleteKey: "Papasa",
    footerAgree: "Sa pagpadayon, mouyon ka sa",
    noAccountPrompt: "Bag-o sa eLhui?",
    createAccountLink: "Paghimo og account",
    haveAccountPrompt: "Naa na kay account?",
    logInLink: "Mag-log in",
    signupTitle: "Paghimo og eLhui account",
    signupSubtitle: "Ibutang ang imong profile, i-link ang 24K card, ug i-verify pinaagi sa SMS.",
    personalSection: "PERSONAL NGA DETALYE",
    cardBranchSection: "24K CARD UG BRANCH PROFILE",
    fullNameLabel: "Tibuok Ngalan",
    fullNamePlaceholder: "pan. Juan Dela Cruz",
    fullNameInvalid: "Ibutang ang imong tibuok ngalan (labing menos 2 ka letra).",
    emailLabel: "Email Address",
    emailPlaceholder: "ikaw@example.com",
    emailInvalid: "Ibutang ang sakto nga email address.",
    birthdateLabel: "Petsa sa Natawhan",
    birthdateInvalid: "Ibutang ang sakto nga birthdate (18 anyos pataas).",
    cardNumberLabel: "24K Card Number",
    cardNumberPlaceholder: "24K-8841 o 16-digit card number",
    cardNumberHint: "Biyai nga blangko aron awtomatik nga ma-link ang demo 24K Card (24K-8841).",
    cardNumberInvalid: "Ibutang ang sakto nga 24K card ID (pan. 24K-8841) o 8-16 digit card number.",
    addressLabel: "Pinuy-anan (Address)",
    addressPlaceholder: "Barangay, Dakbayan",
    branchLabel: "Preferred Branch",
    optionalTag: "Optional",
    otpTitle: "I-verify ang mobile number",
    otpResetTitle: "SMS verify aron ma-reset ang MPIN",
    otpSubtitle: "Ibutang ang 6-digit SMS code nga gipadala sa",
    otpSending: "Nagpadala og SMS code...",
    otpSentLive: "Napadala ang SMS code sa {mobile}",
    otpDemoSender: "eLhui SMS • Demo",
    otpDemoBodyPrefix: "Ang imong verification code kay",
    otpDemoAutofill: "I-autofill",
    otpVerifyCta: "I-verify ang Code",
    otpVerifying: "Gi-verify...",
    otpResend: "Ipadala pag-usab ang SMS",
    otpResendIn: "Ipadala pag-usab sulod sa {sec}s",
    otpExpiresIn: "Mo-expire ang code sulod sa {time}",
    otpExpired: "Na-expire na ang code. Pangayo og bag-ong SMS code.",
    otpInvalidFormat: "Ibutang ang tanang 6 ka digit sa SMS code.",
    otpWrongCode: "Sayop nga SMS code. {left} pa ka sulay.",
    otpVerifiedBadge: "SMS Verified",
    stepOf: "Step {step} sa {total}",
  },
};
