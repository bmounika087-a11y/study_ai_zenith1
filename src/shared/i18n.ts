import type { AppLanguage, ContentType, MasteryBand } from './catalog';

export const UI_LABELS: Record<
  AppLanguage,
  {
    navDashboard: string;
    navSubjects: string;
    navAssistant: string;
    navVisual: string;
    navQuiz: string;
    navMemoryBooster: string;
    navFlashcards: string;
    navDocuments: string;
    navContent: string;
    navRoadmap: string;
    navAnalytics: string;
    navVoice: string;
    navProfile: string;
    navSettings: string;
    navGroupMain: string;
    navGroupAssessment: string;
    navGroupTools: string;
    navGroupAccount: string;
    newQuiz: string;
    weak: string;
    average: string;
    strong: string;
    languageLabel: string;
  }
> = {
  en: {
    navDashboard: 'Dashboard',
    navSubjects: 'My Learning',
    navAssistant: 'AI Tutor',
    navVisual: 'Visual Lab',
    navQuiz: 'Assessments',
    navMemoryBooster: 'Memory Booster',
    navFlashcards: 'Flashcards',
    navDocuments: 'Notes & Documents',
    navContent: 'Content Studio',
    navRoadmap: 'Study Planner',
    navAnalytics: 'Performance Analytics',
    navVoice: 'Voice Studio',
    navProfile: 'Student Profile',
    navSettings: 'Settings',
    navGroupMain: 'Main Menu',
    navGroupAssessment: 'Assessment & Progress',
    navGroupTools: 'Learning Tools',
    navGroupAccount: 'Account',
    newQuiz: 'New Quiz',
    weak: 'Weak',
    average: 'Average',
    strong: 'Strong',
    languageLabel: 'Language',
  },
  te: {
    navDashboard: 'డాష్‌బోర్డ్',
    navSubjects: 'నా అభ్యాసం',
    navAssistant: 'AI ట్యూటర్',
    navVisual: 'విజువల్ ల్యాబ్',
    navQuiz: 'అసెస్‌మెంట్స్',
    navMemoryBooster: 'మెమొరీ బూస్టర్',
    navFlashcards: 'ఫ్లాష్‌కార్డులు',
    navDocuments: 'నోట్స్ & డాక్యుమెంట్లు',
    navContent: 'కంటెంట్ స్టూడియో',
    navRoadmap: 'స్టడీ ప్లానర్',
    navAnalytics: 'పనితీరు విశ్లేషణ',
    navVoice: 'వాయిస్ స్టూడియో',
    navProfile: 'విద్యార్థి ప్రొఫైల్',
    navSettings: 'సెట్టింగ్‌లు',
    navGroupMain: 'ప్రధాన మెనూ',
    navGroupAssessment: 'అసెస్‌మెంట్ & పురోగతి',
    navGroupTools: 'అభ్యాస సాధనాలు',
    navGroupAccount: 'ఖాతా',
    newQuiz: 'కొత్త క్విజ్',
    weak: 'బలహీన అంశం',
    average: 'సగటు',
    strong: 'బలమైన అంశం',
    languageLabel: 'భాష',
  },
  hi: {
    navDashboard: 'डैशबोर्ड',
    navSubjects: 'मेरी पढ़ाई',
    navAssistant: 'AI ट्यूटर',
    navVisual: 'विज़ुअल लैब',
    navQuiz: 'आकलन',
    navMemoryBooster: 'मेमोरी बूस्टर',
    navFlashcards: 'फ़्लैशकार्ड',
    navDocuments: 'नोट्स व दस्तावेज़',
    navContent: 'कंटेंट स्टूडियो',
    navRoadmap: 'स्टडी प्लानर',
    navAnalytics: 'प्रदर्शन विश्लेषण',
    navVoice: 'वॉइस स्टूडियो',
    navProfile: 'छात्र प्रोफ़ाइल',
    navSettings: 'सेटिंग्स',
    navGroupMain: 'मुख्य मेनू',
    navGroupAssessment: 'आकलन व प्रगति',
    navGroupTools: 'सीखने के उपकरण',
    navGroupAccount: 'खाता',
    newQuiz: 'नया क्विज़',
    weak: 'कमज़ोर',
    average: 'औसत',
    strong: 'मज़बूत',
    languageLabel: 'भाषा',
  },
  ta: {
    navDashboard: 'டாஷ்போர்டு',
    navSubjects: 'எனது கற்றல்',
    navAssistant: 'AI ஆசிரியர்',
    navVisual: 'காட்சி ஆய்வகம்',
    navQuiz: 'மதிப்பீடுகள்',
    navMemoryBooster: 'நினைவாற்றல் பூஸ்டர்',
    navFlashcards: 'ஃபிளாஷ்கார்டுகள்',
    navDocuments: 'குறிப்புகள் & ஆவணங்கள்',
    navContent: 'உள்ளடக்க ஸ்டுடியோ',
    navRoadmap: 'படிப்பு திட்டமிடுபவர்',
    navAnalytics: 'செயல்திறன் பகுப்பாய்வு',
    navVoice: 'குரல் ஸ்டுடியோ',
    navProfile: 'மாணவர் சுயவிவரம்',
    navSettings: 'அமைப்புகள்',
    navGroupMain: 'முதன்மை மெனு',
    navGroupAssessment: 'மதிப்பீடு & முன்னேற்றம்',
    navGroupTools: 'கற்றல் கருவிகள்',
    navGroupAccount: 'கணக்கு',
    newQuiz: 'புதிய வினாடி வினா',
    weak: 'பலவீனம்',
    average: 'சராசரி',
    strong: 'வலிமை',
    languageLabel: 'மொழி',
  },
};

export function getMasteryLabel(band: MasteryBand, lang: AppLanguage): string {
  return UI_LABELS[lang][band];
}

export const CONTENT_TYPE_LABELS: Record<
  ContentType,
  { en: string; te: string; hi: string; ta: string; desc: string }
> = {
  notes: {
    en: 'Study Notes',
    te: 'స్టడీ నోట్స్',
    hi: 'अध्ययन नोट्स',
    ta: 'படிப்புக் குறிப்புகள்',
    desc: 'Structured lecture-ready notes with headings and key takeaways.',
  },
  summary: {
    en: 'Quick Summary',
    te: 'సంక్షిప్త సారాంశం',
    hi: 'त्वरित सारांश',
    ta: 'விரைவு சுருக்கம்',
    desc: 'High-yield bullet recap for fast pre-class review.',
  },
  question_paper: {
    en: 'Question Paper',
    te: 'ప్రశ్నపత్రం',
    hi: 'प्रश्न पत्र',
    ta: 'வினாத்தாள்',
    desc: 'Model exam with MCQs, short answers, long answers, and answer key.',
  },
  explanation: {
    en: 'Simple Explanation',
    te: 'సులభ వివరణ',
    hi: 'सरल व्याख्या',
    ta: 'எளிய விளக்கம்',
    desc: 'Beginner-friendly breakdown with analogies and worked examples.',
  },
  revision_sheet: {
    en: 'Revision Sheet',
    te: 'రివిజన్ షీట్',
    hi: 'रिवीज़न शीट',
    ta: 'திருப்புதல் தாள்',
    desc: 'Compact cheat sheet with core terms, rules, and Q&A recall pairs.',
  },
};
