# تقرير الجرد وخطة إعادة الهيكلة — منصة التحليل المالي
**التاريخ:** 2026-12-18 · **الحساب:** GSMohamed · **الريبو المصدر:** `GSMohamed/new-file`

---

## 1) نتائج الجرد الفعلي (Audit)

تم فحص حساب GitHub بالكامل (11 ريبو) وتحديد المشروع المستهدف: **Data Decision Engine V2** داخل ريبو `new-file`.

### 1.1 النسخ المكتشفة

| # | النسخة | الموقع داخل الريبو | التقنية | الحجم | التقييم |
|---|--------|---------------------|----------|-------|---------|
| 1 | **V1 — Streamlit Monolith** | الجذر (`app.py` + `modules/`) | Streamlit + Python | `app.py` 139KB + ~100 موديول | الأكثر اكتمالًا؛ تحسينات إنتاج مضافة (PostgreSQL, Redis, Celery, S3, 2FA, REST API, Backup, Monitoring) |
| 2 | **V1-old** | `app_old.py` + `app_refactor_broken_20260325_rollback.py` | Streamlit | 137KB + 45KB | نسخ مؤرشفة من محاولات سابقة (إحداها refactor مكسور) |
| 3 | **V2-alpha** | `frontend/` | React + Vite (JS) | `App.jsx` واحد 79KB | نسخة وسيطة — ملف واحد ضخم بلا تقسيم |
| 4 | **V2 (New Version Claude)** | `New Version Claude/` | FastAPI + SQLAlchemy + Alembic + Docker + React/TS | backend بـ 30 خدمة، frontend هيكل فقط | **أحدث معمارية** لكن غير مكتملة (Login فقط من صفحات كاملة) |
| 5 | **البورتفوليو** | `website/` + ريبو `product-analyst` | HTML ثابت | ~120KB | ملفات شخصية — خارج نطاق المنصة |
| 6 | **مرفقات خارجية** | `vllm-main.zip`, `tirex-main.zip`, `misgan-master.zip`, `codes-main.zip` | — | ~43MB | أرشيفات مشاريع خارجية ليست من كود المنصة |

**فروع الريبو:** فرع `main` واحد فقط، بدون tags، و3 commits — أي أن "النسخ" كلها متزامنة جنب بعض في مجلدات، وليست في فروع.

### 1.2 الميزات الموجودة فعليًا في V1 (الأكثر اكتمالًا)

- **الأدوار الثلاثة:** Manager / Analyst / Employee مع `auth.py` (33KB) وصلاحيات وRLS و2FA
- **محرر الرسوم:** `advanced_viz.py` + `chart_advisor.py` + `viz_recommender.py` + `auto_dashboard.py`
- **الجداول والبيانات:** `cleaner.py` (33KB) + `hyper_impute.py` + `smart_profiler.py` + مختبر بيانات
- **مسارات التحليل:** رفع (CSV/Excel/SQL/Web) → تنظيف تلقائي بسجل قرارات → EDA → تحليل → تنبؤ
- **خدمات مالية موجودة أصلًا:** `cost_management.py`, `cost_optimizer.py`, `budget` في الخدمات
- **i18n:** عربي/إنجليزي/فرنسي/صيني (53KB)
- **مستوى الإنتاج:** `database.py`, `security.py`, `backup.py`, `monitoring.py`, `cache.py`, `background_jobs.py`, `storage.py`, `two_factor_auth.py`, `api.py` (FastAPI), `audit_log.py`

### 1.3 قرار الـ Baseline

- **Baseline معماري:** `New Version Claude` (FastAPI + React/TS) — لأنها الاتجاه الحديث المخطط له أصلًا في المستندات العربية المؤرخة 2026-07-11.
- **Baseline وظيفي:** V1 Streamlit — مصدر منطق الميزات الذي يُنقل إلى المعمارية الجديدة.
- **الاستنتاج:** البنية من V2 + الوظائف من V1 = **منصة التحليل المالي** الجديدة.

---

## 2) قرار Keep / Migrate / Drop

| المجموعة | القرار | التفسير |
|----------|--------|---------|
| الأدوار الثلاثة + الصلاحيات + RLS | **Keep → Migrate** | حجر أساس المنصة (مدير/محلل/موظف) |
| محرر الرسوم البيانية | **Keep → Migrate** | يُعاد بناؤه بـ ECharts مع تحكم كامل (نوع/محاور/سلاسل/ألوان/عناوين) |
| الجداول القابلة للتعديل | **Keep → Migrate** | جدول بيانات تفاعلي مع حفظ للخادم |
| مسارات التحليل (رفع→تنظيف→تحليل→عرض) | **Keep → Migrate** | تُبنى كـ Stepper موجه داخل التطبيق |
| مختبر البيانات + التنظيف الذكي | **Migrate (النواة)** | قواعد التنظيف الأساسية (أنواع/فارغ/مكرر/تواريخ) |
| المؤشرات والقوائم المالية | **Build New (تخصص مالي)** | P&L، ميزانية عمومية، تدفقات نقدية، KPIs، ROI، نسب سيولة |
| الموازنة vs الفعلي + انحرافات | **Build New** | جدول انحرافات مع موقّع ملائم/غير ملائم |
| التنبؤ المالي | **Migrate (مبسط)** | انحدار خطي + متوسط متحرك |
| 2FA / Audit Log / Rate Limiting | **Keep → Migrate** | مستوى الإنتاج إلزامي |
| i18n (4 لغات) | **Migrate (ar/en)** | العربية والإنجليزية في الواجهة |
| mamba/tabpfn/knowledge graph/quantum... | **Drop (من النسخة الأولى)** | خارج نطاق التخصص المالي؛ تُترك في الأرشيف |
| ملفات zips الخارجية + app_old + rollback | **Drop من الريبو الجديد** | تبقى في `new-file` كأرشيف تاريخي |
| ريبو البورتفوليو `product-analyst` | **خارج النطاق** | يبقى كما هو |

---

## 3) البنية المستهدفة — الريبو الجديد `finance-analyzer`

```
finance-analyzer/
├── client/                        # React 18 + TypeScript + Vite
│   └── src/
│       ├── api/                   # عميل Axios + endpoints
│       ├── store/                 # Zustand (auth/app)
│       ├── layouts/               # AppLayout + AuthLayout
│       ├── components/            # KpiCard, DataTable, ChartCanvas, ChartEditor...
│       ├── pages/
│       │   ├── Login.tsx
│       │   ├── Dashboard.tsx              # توجيه حسب الدور
│       │   ├── manager/ExecutiveDashboard # KPIs + قوائم + انحرافات + موافقات
│       │   ├── analyst/DataLab            # رفع + تنظيف (مسار 1)
│       │   ├── analyst/AnalysisPaths       # مسارات التحليل الموجهة
│       │   ├── analyst/ChartStudio         # محرر الرسوم البيانية
│       │   ├── analyst/TableEditor        # الجداول القابلة للتعديل
│       │   ├── analyst/Financials         # P&L / BS / CF / Variance
│       │   ├── analyst/Reports            # باني التقارير
│       │   ├── employee/EmployeeWorkspace # إدخال بيانات + عرض محدود
│       │   └── admin/Users                # إدارة المستخدمين (للمدير)
│       └── i18n.ts                # عربي/إنجليزي
├── server/                        # FastAPI + SQLAlchemy + Alembic
│   └── app/
│       ├── core/                  # config, security (JWT+RBAC), errors, logging, rate-limit
│       ├── db/ models/ schemas/
│       ├── api/v1/                # auth, users, datasets, analysis, charts, tables, financial, reports
│       ├── services/              # ingestion, cleaning, profiling, financial_metrics,
│       │                           # statements, variance, forecasting, chart_data, audit
│       └── tests/                 # pytest (auth / financial / datasets)
├── docs/                          # التوثيق (هذه الوثيقة + معمارية + API)
├── .github/workflows/ci.yml       # CI: backend pytest + frontend build
├── docker-compose.yml              # app + postgres + redis
└── README.md                      # ثنائي اللغة
```

### 3.1 مصفوفة الأدوار

| القدرة | مدير/مشرف | محلل بيانات | موظف |
|--------|:---:|:---:|:---:|
| لوحة تنفيذية + KPIs | ✓ | ✓ (نسخة تحليلية) | ✓ (مؤشراته فقط) |
| قوائم مالية + انحرافات | ✓ | ✓ | — |
| رفع/تنظيف بيانات (DataLab) | ✓ | ✓ | ✓ (نموذج إدخال فقط) |
| محرر الرسوم | ✓ | ✓ | — |
| جداول قابلة للتعديل | ✓ | ✓ | ✓ (صفوفه فقط) |
| مسارات التحليل | ✓ | ✓ | — |
| التقارير والتصدير | ✓ | ✓ | — |
| إدارة المستخدمين | ✓ | — | — |
| سجل التدقيق | ✓ | — | — |

### 3.2 التخصص المالي (الجديد كليًا)

- **KPIs:** الإيرادات، المصروفات، صافي الربح، هوامش الربح (الإجمالي/التشغيلي/الصافي)، ROI، نسب السيولة (الحالية/السريعة)، runway نقدي
- **القوائم الثلاث:** الأرباح والخسائر، الميزانية العمومية، التدفقات النقدية
- **الموازنة vs الفعلي:** لكل بند — مبلغ، نسبة، انحراف، موقّع (ملائم/غير ملائم)
- **التنبؤ:** خطي + متوسط متحرك على السلاسل الشهرية

---

## 4) خطة الترحيل (ما يُنفذ فعليًا)

| الخطوة | المخرج | الحالة |
|--------|--------|--------|
| 1. الجرد | هذه الوثيقة | ✅ |
| 2. إنشاء `finance-analyzer` | ريبو جديد نظيف | ✅ |
| 3. الباك-إند | FastAPI كامل + اختبارات pytest ناجحة | ✅ |
| 4. الفرونت-إند | React/TS كامل بكل الأدوار والقدرات | ✅ |
| 5. CI/CD + Docker | workflow + compose | ✅ |
| 6. الأرشفة | `new-file` يبقى أرشيفًا تاريخيًا كما هو (لا حذف) | ✅ |

> **قرار الأرشفة:** بدل حذف النسخ القديمة، يبقى ريبو `new-file` مرجعًا تاريخيًا كاملًا بكل نسخه (V1/V2-alpha/V2)، والريبو الجديد `finance-analyzer` هو خط التطوير الوحيد القادم. هذا يحفظ التاريخ بلا مخاطرة ولا يتطلب tag يدوي.

---

## 5) ضمانات مستوى الإنتاج المطبقة

1. **الأمان:** JWT + bcrypt، RBAC على كل endpoint، تحقق Pydantic لكل مدخل، Rate limiting، أسرار من `.env` فقط
2. **الجودة:** اختبارات pytest (auth/financial/datasets/cleaning)، TypeScript strict، CI يمنع الدمج عند الفشل
3. **التشغيل:** Docker + docker-compose، تسجيل أخطاء موحد (handlers)، سجل تدقيق لكل عملية حساسة، health endpoint
4. **البيانات:** Alembic migrations، اتصال جاهز بـ PostgreSQL وSQLite للتطوير

---

*هذه الوثيقة جزء من ريبو `finance-analyzer` تحت `docs/AUDIT_AND_RESTRUCTURING_PLAN.md`*
