import React, { createContext, useContext, useState } from "react";

export type AppLang = "en" | "hi" | "gu";

const TRANSLATIONS: Record<AppLang, Record<string, string>> = {
  en: {
    hiPrefix: "Hi",
    tonight: "Tonight",
    searchPlaceholder: "Search shelters, areas, blankets...",
    urgentNeeds: "Urgent Needs",
    openBeds: "Open Beds",
    bundles: "Bundles",
    findShelter: "Find Shelter",
    reportSpot: "Report Spot",
    donate: "Donate",
    todayPickups: "Today's Pickups",
    nearbyShelters: "Nearby Shelters",
    coldAlertsTitle: "Cold & Fog Alerts",
    spotPinTitle: "Spot & Pin Cold Help",
    speakHelp: "Speak in EN / HI / GU",
    listening: "Listening...",
    routeOnMap: "3D Route",
    shareWhatsApp: "Share Dispatch",
    reportOfflineQueued: "Saved offline — auto-syncs on signal",
  },
  hi: {
    hiPrefix: "नमस्ते",
    tonight: "आज रात",
    searchPlaceholder: "शेल्टर, इलाका या कंबल खोजें...",
    urgentNeeds: "तुरंत ज़रूरत",
    openBeds: "खाली बिस्तर",
    bundles: "बंडल",
    findShelter: "शेल्टर खोजें",
    reportSpot: "मदद पिन करें",
    donate: "दान करें",
    todayPickups: "आज के पिकअप",
    nearbyShelters: "नज़दीकी शेल्टर",
    coldAlertsTitle: "शीतलहर और कोहरा अलर्ट",
    spotPinTitle: "सर्दी मदद स्पॉट पिन",
    speakHelp: "बोलकर भरें (हिं / गु / EN)",
    listening: "सुन रहे हैं...",
    routeOnMap: "3D रास्ता",
    shareWhatsApp: "WhatsApp भेजें",
    reportOfflineQueued: "ऑफ़लाइन सेव — नेटवर्क आते ही सिंक होगा",
  },
  gu: {
    hiPrefix: "નમસ્તે",
    tonight: "આજે રાત્રે",
    searchPlaceholder: "શેલ્ટર, વિસ્તાર કે ધબડો શોધો...",
    urgentNeeds: "તાત્કાલિક જરૂર",
    openBeds: "ખાલી પથારી",
    bundles: "બંડલ",
    findShelter: "શેલ્ટર શોધો",
    reportSpot: "મદદ પિન કરો",
    donate: "દાન કરો",
    todayPickups: "આજના પિકઅપ",
    nearbyShelters: "નજીકના શેલ્ટર",
    coldAlertsTitle: "ઠંડી અને ધુમ્મસ એલર્ટ",
    spotPinTitle: "ઠંડી મદદ સ્પોટ પિન",
    speakHelp: "બોલીને ભરો (ગુ / હિं / EN)",
    listening: "સાંભળી રહ્યા છીએ...",
    routeOnMap: "3D રસ્તો",
    shareWhatsApp: "WhatsApp મોકલો",
    reportOfflineQueued: "ઓફલાઈન સેવ — નેટવર્ક આવતા સિંક થશે",
  },
};

interface LanguageContextValue {
  lang: AppLang;
  setLang: (lang: AppLang) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => undefined,
  t: (k) => k,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLang>(() => {
    const saved = localStorage.getItem("bcc-lang");
    return saved === "hi" || saved === "gu" ? saved : "en";
  });

  const setLang = (next: AppLang) => {
    setLangState(next);
    localStorage.setItem("bcc-lang", next);
  };

  const t = (key: string) =>
    TRANSLATIONS[lang][key] || TRANSLATIONS.en[key] || key;

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
