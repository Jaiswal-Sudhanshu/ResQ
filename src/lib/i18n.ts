export type UiLanguage = "en" | "hi";

export interface UiCopy {
  brandTitle: string;
  tagline: string;
  skipToMain: string;
  emergencyPreBannerTitle: string;
  emergencyPreBannerText: string;
  callEmergencyNow: string;
  prototypeNotice: string;
  navWorkspace: string;
  navEvaluation: string;
  intakeHeading: string;
  primaryTextLabel: string;
  locationLabel: string;
  analyzeButton: string;
  analyzingButton: string;
  cancelButton: string;
  resetButton: string;
  privacyNotice: string;
  intelligenceHeading: string;
  actionCenterHeading: string;
  reassessHeading: string;
}

const EN_COPY: UiCopy = {
  brandTitle: "RESQ",
  tagline: "From chaos to action.",
  skipToMain: "Skip to main content",
  emergencyPreBannerTitle: "Immediate Life-Safety Priority",
  emergencyPreBannerText:
    "If anyone is in immediate danger, unconscious, or severely injured, call emergency services now. Do not wait for AI analysis.",
  callEmergencyNow: "Call Emergency",
  prototypeNotice:
    "RESQ is a decision-support prototype. No responders are automatically dispatched.",
  navWorkspace: "Operations Workspace",
  navEvaluation: "Evaluation & Telemetry",
  intakeHeading: "1. Multimodal Evidence Intake",
  primaryTextLabel: "Describe the situation (messy notes, voice transcript, or urgent request)",
  locationLabel: "Location hint (landmark, street, or city — leave blank if unknown)",
  analyzeButton: "Analyze & Generate Action Plan",
  analyzingButton: "Analyzing Evidence...",
  cancelButton: "Cancel Request",
  resetButton: "Reset / Wipe Incident",
  privacyNotice:
    "Privacy: Submitted text and files are sent to the server for Gemini analysis and are not persisted in browser storage.",
  intelligenceHeading: "2. Verified Incident Intelligence",
  actionCenterHeading: "3. Action Center & Human Handoff",
  reassessHeading: "Reassess with Updated Evidence",
};

const HI_COPY: UiCopy = {
  brandTitle: "RESQ",
  tagline: "अव्यवस्था से सुरक्षित कार्रवाई तक।",
  skipToMain: "मुख्य सामग्री पर जाएँ",
  emergencyPreBannerTitle: "तत्काल जीवन-रक्षा प्राथमिकता",
  emergencyPreBannerText:
    "यदि कोई व्यक्ति तत्काल खतरे में है, बेहोश है, या गंभीर रूप से घायल है, तो तुरंत आपातकालीन सेवा को कॉल करें। AI विश्लेषण की प्रतीक्षा न करें।",
  callEmergencyNow: "आपातकालीन कॉल",
  prototypeNotice:
    "RESQ एक निर्णय-सहायता प्रोटोटाइप है। कोई भी आपातकालीन सेवा स्वचालित रूप से नहीं भेजी जाती।",
  navWorkspace: "ऑपरेशंस कार्यक्षेत्र",
  navEvaluation: "मूल्यांकन और स्थिति",
  intakeHeading: "1. मल्टीमॉडल साक्ष्य इनपुट",
  primaryTextLabel: "स्थिति का विवरण लिखें (नोट्स, संदेश या आपातकालीन अनुरोध)",
  locationLabel: "स्थान का संकेत (लैंडमार्क, सड़क या शहर — अज्ञात हो तो खाली छोड़ें)",
  analyzeButton: "विश्लेषण करें और कार्य-योजना बनाएँ",
  analyzingButton: "साक्ष्य का विश्लेषण जारी...",
  cancelButton: "अनुरोध रद्द करें",
  resetButton: "रीसेट / डेटा साफ़ करें",
  privacyNotice:
    "गोपनीयता: दिया गया विवरण केवल सर्वर पर Gemini विश्लेषण के लिए भेजा जाता है और ब्राउज़र स्टोरेज में सहेजा नहीं जाता।",
  intelligenceHeading: "2. सत्यापित घटना विश्लेषण",
  actionCenterHeading: "3. कार्य केंद्र और मानव अनुमोदन",
  reassessHeading: "नए साक्ष्य के साथ पुनः मूल्यांकन",
};

export function getUiCopy(language: UiLanguage): UiCopy {
  return language === "hi" ? HI_COPY : EN_COPY;
}
