export type Lang = 'en' | 'kn' | 'hi';
const D: Record<string, Record<Lang, string>> = {
  dashboard: { en: 'Dashboard', kn: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್', hi: 'डैशबोर्ड' }, billing: { en: 'Billing', kn: 'ಬಿಲ್ಲಿಂಗ್', hi: 'बिलिंग' },
  inventory: { en: 'Inventory', kn: 'ದಾಸ್ತಾನು', hi: 'इन्वेंटरी' }, purchases: { en: 'Purchases', kn: 'ಖರೀದಿಗಳು', hi: 'खरीदारी' },
  customers: { en: 'Customers & Khata', kn: 'ಗ್ರಾಹಕರು ಮತ್ತು ಖಾತಾ', hi: 'ग्राहक और खाता' }, sales: { en: 'Sales history', kn: 'ಮಾರಾಟ ಇತಿಹಾಸ', hi: 'बिक्री इतिहास' },
  expenses: { en: 'Expenses', kn: 'ವೆಚ್ಚಗಳು', hi: 'खर्चे' }, reports: { en: 'Reports', kn: 'ವರದಿಗಳು', hi: 'रिपोर्ट' }, ai: { en: 'Vyapari AI', kn: 'ವ್ಯಾಪಾರಿ AI', hi: 'व्यापारी AI' },
  employees: { en: 'Employees', kn: 'ಉದ್ಯೋಗಿಗಳು', hi: 'कर्मचारी' }, settings: { en: 'Settings', kn: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು', hi: 'सेटिंग्स' },
  orders: { en: 'Orders', kn: 'ಆರ್ಡರ್‌ಗಳು', hi: 'ऑर्डर' },
  suppliers: { en: 'Suppliers', kn: 'ಸರಬರಾಜುದಾರರು', hi: 'आपूर्तिकर्ता' }, activity: { en: 'Activity log', kn: 'ಚಟುವಟಿಕೆ ದಾಖಲೆ', hi: 'गतिविधि लॉग' }, account: { en: 'Change password', kn: 'ಪಾಸ್‌ವರ್ಡ್ ಬದಲಿಸಿ', hi: 'पासवर्ड बदलें' },
  signout: { en: 'Sign out', kn: 'ಸೈನ್ ಔಟ್', hi: 'साइन आउट' },
};
export const t = (l: Lang, k: string) => D[k]?.[l] ?? k;
