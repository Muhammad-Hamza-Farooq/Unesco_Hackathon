import type { Language } from "@/types/vora";

export type I18nKey =
  | "appTitle"
  | "appSubtitle"
  | "dropAudio"
  | "recordAudio"
  | "stopRecording"
  | "analyze"
  | "analyzing"
  | "online"
  | "offline"
  | "checkingConnection"
  | "simulateOffline"
  | "elderGuardMode"
  | "standardMode"
  | "oneTapVerify"
  | "urgencyMeter"
  | "manipulationTriggers"
  | "criticalThinkingCards"
  | "audioExplainer"
  | "playExplainer"
  | "pauseExplainer"
  | "queuedForAnalysis"
  | "offlineHeuristicLabel"
  | "localModelLabel"
  | "fullPipelineLabel"
  | "historyTitle"
  | "noHistory"
  | "languageLabel"
  | "english"
  | "urdu"
  | "uploadHint"
  | "processing"
  | "errorGeneric"
  | "retry"
  | "sampleClip"
  | "sourceLabel";

const strings: Record<Language, Record<I18nKey, string>> = {
  en: {
    appTitle: "VORA-Global",
    appSubtitle: "Voice-first MIL critical thinking coach",
    dropAudio: "Drop a voice note or tap to upload",
    recordAudio: "Record voice note",
    stopRecording: "Stop recording",
    analyze: "Analyze voice note",
    analyzing: "Analyzing…",
    online: "Online — full analysis available",
    offline: "Offline — using local guidance",
    checkingConnection: "Checking connection…",
    simulateOffline: "Simulate offline (demo)",
    elderGuardMode: "ElderGuard Mode",
    standardMode: "Standard Mode",
    oneTapVerify: "1-Tap 15s Voice Verification",
    urgencyMeter: "Urgency signals",
    manipulationTriggers: "Manipulation patterns to notice",
    criticalThinkingCards: "Critical Thinking Cards",
    audioExplainer: "15-second audio explainer",
    playExplainer: "Play explainer",
    pauseExplainer: "Pause",
    queuedForAnalysis: "Queued — full analysis will run when back online",
    offlineHeuristicLabel: "Offline guidance (heuristic only)",
    localModelLabel: "Local on-device model",
    fullPipelineLabel: "Full analysis",
    historyTitle: "Recent analyses",
    noHistory: "No saved analyses yet",
    languageLabel: "Language",
    english: "English",
    urdu: "Urdu",
    uploadHint: "MP3, WAV, M4A, WEBM up to 25MB",
    processing: "Processing your voice note…",
    errorGeneric: "Something went wrong. Please try again.",
    retry: "Retry",
    sampleClip: "Load demo clip",
    sourceLabel: "Result source",
  },
  ur: {
    appTitle: "VORA-Global",
    appSubtitle: "آواز پر مبنی MIL سوچ کا کوچ",
    dropAudio: "وائس نوٹ چھوڑیں یا اپ لوڈ کریں",
    recordAudio: "وائس نوٹ ریکارڈ کریں",
    stopRecording: "ریکارڈنگ بند کریں",
    analyze: "وائس نوٹ کا تجزیہ کریں",
    analyzing: "تجزیہ ہو رہا ہے…",
    online: "آن لائن — مکمل تجزیہ دستیاب",
    offline: "آف لائن — مقامی رہنمائی",
    checkingConnection: "کنکشن چیک ہو رہا ہے…",
    simulateOffline: "آف لائن کی نقل (ڈیمو)",
    elderGuardMode: "ElderGuard موڈ",
    standardMode: "معیاری موڈ",
    oneTapVerify: "1-ٹیپ 15 سیکنڈ آواز کی تصدیق",
    urgencyMeter: "فوری اشارے",
    manipulationTriggers: "غور کرنے والے ہیرا پھیری کے نمونے",
    criticalThinkingCards: "تنقیدی سوچ کارڈز",
    audioExplainer: "15 سیکنڈ آڈیو وضاحت",
    playExplainer: "وضاحت چلائیں",
    pauseExplainer: "روکیں",
    queuedForAnalysis: "قطار میں — آن لائن ہونے پر مکمل تجزیہ ہوگا",
    offlineHeuristicLabel: "آف لائن رہنمائی (صرف اندازہ)",
    localModelLabel: "مقامی آن-ڈیوائس ماڈل",
    fullPipelineLabel: "مکمل تجزیہ",
    historyTitle: "حالیہ تجزیے",
    noHistory: "ابھی کوئی محفوظ تجزیہ نہیں",
    languageLabel: "زبان",
    english: "انگریزی",
    urdu: "اردو",
    uploadHint: "MP3, WAV, M4A, WEBM — 25MB تک",
    processing: "آپ کا وائس نوٹ پروسیس ہو رہا ہے…",
    errorGeneric: "کچھ غلط ہو گیا۔ دوبارہ کوشش کریں۔",
    retry: "دوبارہ",
    sampleClip: "ڈیمو کلپ لوڈ کریں",
    sourceLabel: "نتیجے کا ذریعہ",
  },
};

export function t(language: Language, key: I18nKey): string {
  return strings[language][key] ?? strings.en[key];
}

export function getDirection(language: Language): "ltr" | "rtl" {
  return language === "ur" ? "rtl" : "ltr";
}
