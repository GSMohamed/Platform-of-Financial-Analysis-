# Finance Analyzer — محلل المالية
**منصة تحليل مالي متخصصة قائمة على الأدوار — جاهزة للإنتاج**

Role-based financial analysis platform: upload ledger data, auto-clean it, compute financial statements & KPIs, analyze budget variance, forecast, build charts in an interactive studio, edit data tables in place, and compose reports — all with three permission-aware experiences.

---

## الأدوار | Roles

| القدرة | مدير Manager | محلل Analyst | موظف Employee |
|---|:---:|:---:|:---:|
| لوحة تنفيذية + KPIs | ✅ | ✅ | مؤشراته فقط |
| قوائم مالية (P&L / BS / CF) | ✅ | ✅ | — |
| الموازنة vs الفعلي + الانحرافات | ✅ | ✅ | — |
| التنبؤ المالي | ✅ | ✅ | — |
| مختبر البيانات (رفع + تنظيف + إحصاءات) | ✅ | ✅ | — |
| مسارات التحليل الموجهة | ✅ | ✅ | — |
| استوديو الرسوم (محرر تفاعلي) | ✅ | ✅ | — |
| الجداول القابلة للتعديل | ✅ | ✅ | ✅ (بياناته) |
| التقارير والتصدير | ✅ | ✅ | — |
| إدارة المستخدمين + سجل التدقيق | ✅ | — | — |

## الميزات | Features

- **Data Lab** — رفع CSV/XLSX، تنظيف تلقائي بقواعد مطبقة (مثلًا: إزالة التكرار، توحيد الأنواع، معالجة الفراغات) مع تقرير قرارات كامل، وإحصاءات لكل عمود.
- **Analysis Paths** — 4 مسارات موجهة: مختبر البيانات ← القوائم المالية ← انحرافات الموازنة ← التنبؤ؛ كل خطوة تُسجَّل مع نتائجها.
- **Financial engine** — P&L، ميزانية عمومية متحققة التوازن، تدفقات نقدية، مؤشرات (هوامش، ROI، نسب سيولة، مدة النقد) + تحليل انحرافات بموقفِع ملائم/غير ملائم + تنبؤ خطي/متحرك.
- **Chart Studio** — محرر رسوم كامل (line/bar/area/pie/scatter، محاور، سلاسل متعددة، تجميع، فلتر فئة، ألوان، تكديس) بمعاينة حية وحفظ/تحديث.
- **Table Editor** — جدول بيانات قابل للتعديل خلية-خلية مع إضافة/حذف صفوف وحفظ مباشر.
- **Reports** — باني تقارير بأقسام ونصوص ورسوم مرفقة + عرض جاهز للطباعة/PDF.
- **Production hardening** — JWT + bcrypt، RBAC على كل endpoint، rate limiting، تحقق Pydantic، سجل تدقيق، معالجة أخطاء موحدة، 22 اختبار pytest، CI على GitHub Actions، Docker Compose (API + Web + PostgreSQL).

## التشغيل السريع | Quick start (development)

```bash
# 1) Backend
cd server
python -m venv venv && source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000         # docs: http://localhost:8000/api/docs

# 2) Frontend (new terminal)
cd client
npm install
npm run dev                                       # http://localhost:5173
```

**حسابات تجريبية** (تُزرع تلقائيًا أول تشغيل): `manager@demo.com` / `analyst@demo.com` / `employee@demo.com` — كلمة المرور `Demo@1234`.

## التشغيل بالإنتاج | Production (Docker Compose)

```bash
export SECRET_KEY="a-long-random-string"
export POSTGRES_PASSWORD="a-strong-password"
docker compose up --build
# API: http://localhost:8000 · Web: http://localhost:5173
```

## هيكل الريبو | Structure

```
finance-analyzer/
├── client/            React 18 + TypeScript + Vite + ECharts + Zustand
│   └── src/pages/{manager,analyst,employee}/   role-based UIs
├── server/            FastAPI + SQLAlchemy 2
│   └── app/{api/v1,services,models,schemas,core} + tests/ (pytest)
├── docs/              Audit & restructuring plan + architecture
├── .github/workflows/ci.yml
└── docker-compose.yml
```

## الصيغة المالية المدعومة | Supported data format

أي دفتر بصيغة أعمدة: `period, item, category, actual, budget` — والفئات المعروفة تلقائيًا:
`revenue, cogs, opex, other_income, tax, cash, inventory, current_asset, non_current_asset, current_liability, non_current_liability, equity, cash_inflow/outflow_operating/investing/financing`.

ملفات غير منتظمة؟ مختبر البيانات ينظفها، والمسارات تخبرك بما ينقص.

## الرخصة | License
MIT.
