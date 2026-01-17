import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";

const resources = {
  en: {
    translation: {
      "dashboard": "Dashboard",
      "monthly_reports": "Monthly Reports",
      "annual_reports": "Annual Reports",
      "stores": "Stores",
      "expenses": "Expenses",
      "distribution": "Distribution",
      "sign_out": "Sign Out",
      "management_console": "Management Console",
      "total_stores": "Total Stores",
      "collected_this_month": "Collected This Month",
      "expected_rent": "Expected Rent",
      "collection_rate": "Collection Rate",
      "recent_payments": "Recent Payments",
      "add_store": "Add Store",
      "store_name": "Store Name",
      "tenant": "Tenant",
      "location": "Location",
      "monthly_rent": "Monthly Rent",
      "status": "Status",
      "actions": "Actions",
      "id": "ID"
    }
  },
  ar: {
    translation: {
      "dashboard": "لوحة القيادة",
      "monthly_reports": "التقارير الشهرية",
      "annual_reports": "التقارير السنوية",
      "stores": "المتاجر",
      "expenses": "المصاريف",
      "distribution": "التوزيع",
      "sign_out": "تسجيل الخروج",
      "management_console": "لوحة التحكم",
      "total_stores": "إجمالي المتاجر",
      "collected_this_month": "المحصل هذا الشهر",
      "expected_rent": "الإيجار المتوقع",
      "collection_rate": "معدل التحصيل",
      "recent_payments": "المدفوعات الأخيرة",
      "add_store": "إضافة متجر",
      "store_name": "اسم المتجر",
      "tenant": "المستأجر",
      "location": "الموقع",
      "monthly_rent": "الإيجار الشهري",
      "status": "الحالة",
      "actions": "الإجراءات",
      "id": "المعرف"
    }
  }
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: "en",
    interpolation: {
      escapeValue: false
    }
  });

export default i18n;
