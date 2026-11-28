import type Database from 'better-sqlite3';


const SLOTS: string[] = [];
for (let h = 9; h <= 17; h++) {
  SLOTS.push(`${String(h).padStart(2, '0')}:00`);
  SLOTS.push(`${String(h).padStart(2, '0')}:30`);
}

const pad = (n: number) => String(n).padStart(2, '0');

function fmtDate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function fmtDateTime(d: Date) {
  return `${fmtDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function addDays(base: Date, days: number) {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

function parseDate(value: string) {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function slotMinutes(value: string) {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
}

function mulberry32(seed: number) {
  return function random() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DOCTORS = [
  { name: 'د. أحمد فتحي', specialty: 'باطنة', email: 'ahmed.fathy@careclinic.com', room: 'عيادة 101' },
  { name: 'د. منى عبدالله', specialty: 'أطفال', email: 'mona.abdullah@careclinic.com', room: 'عيادة 102' },
  { name: 'د. خالد حسن', specialty: 'جلدية', email: 'khaled.hassan@careclinic.com', room: 'عيادة 103' },
  { name: 'د. هالة مصطفى', specialty: 'نساء وتوليد', email: 'hala.mostafa@careclinic.com', room: 'عيادة 104' },
  { name: 'د. طارق سعيد', specialty: 'عظام', email: 'tarek.saeed@careclinic.com', room: 'عيادة 105' },
  { name: 'د. سارة إبراهيم', specialty: 'أسنان', email: 'sara.ibrahim@careclinic.com', room: 'عيادة 106' },
  { name: 'د. عمر الشريف', specialty: 'عيون', email: 'omar.elsherif@careclinic.com', room: 'عيادة 107' },
  { name: 'د. ياسر عبدالرحمن', specialty: 'أنف وأذن وحنجرة', email: 'yasser.abdelrahman@careclinic.com', room: 'عيادة 108' }
];

const MALE_NAMES = [
  'أحمد', 'محمد', 'محمود', 'مصطفى', 'علي', 'حسن', 'حسين', 'إبراهيم', 'يوسف', 'عمر',
  'خالد', 'طارق', 'سامي', 'هشام', 'كريم', 'عمرو', 'أشرف', 'شريف', 'وليد', 'ماجد',
  'ياسر', 'أيمن', 'سيد', 'رمضان', 'عبدالله', 'عبدالرحمن', 'إسلام', 'عماد', 'جمال', 'صلاح',
  'فتحي', 'مجدي', 'نبيل', 'رامي', 'زياد', 'مروان', 'بلال', 'أنس', 'فارس', 'حمزة',
  'آدم', 'مالك', 'عادل', 'عاطف', 'سمير'
];

const FEMALE_NAMES = [
  'فاطمة', 'عائشة', 'مريم', 'زينب', 'خديجة', 'سارة', 'نور', 'هبة', 'منى', 'سلمى',
  'ياسمين', 'دينا', 'رنا', 'ريم', 'هالة', 'سعاد', 'نادية', 'ليلى', 'أميرة', 'شيماء',
  'إيمان', 'أمل', 'حنان', 'وفاء', 'سمر', 'نهى', 'غادة', 'رانيا', 'نرمين', 'بسنت',
  'مروة', 'أسماء', 'صفاء', 'دعاء', 'إسراء', 'آلاء', 'بسمة', 'جنة', 'ملك', 'تالية',
  'جميلة', 'سوسن', 'ماجدة', 'نجلاء', 'عبير'
];

const LAST_NAMES = [
  'عبدالرحمن', 'عبدالله', 'محمد', 'أحمد', 'إبراهيم', 'السيد', 'حسن', 'حسين', 'علي', 'مصطفى',
  'محمود', 'فتحي', 'سعيد', 'عبدالعزيز', 'الشريف', 'الجندي', 'المصري', 'القاضي', 'العطار', 'النجار',
  'الحداد', 'الخولي', 'الشرقاوي', 'الغزالي', 'الديب', 'الشامي', 'الحلواني', 'سليمان', 'رمضان', 'عثمان',
  'زكي', 'لطفي', 'صبري', 'كامل', 'فهمي', 'شعبان', 'عرفة', 'سليم', 'عادل', 'منصور',
  'رشاد', 'فؤاد', 'توفيق', 'نجيب', 'حلمي'
];

const CITIES = [
  'القاهرة', 'الجيزة', 'الإسكندرية', 'المنصورة', 'طنطا', 'أسيوط', 'الزقازيق', 'المنيا',
  'سوهاج', 'الأقصر', 'بورسعيد', 'الإسماعيلية', 'الفيوم', 'بنها', 'دمياط'
];

const STREETS = [
  'شارع الجيش', 'شارع الهرم', 'شارع فيصل', 'شارع النيل', 'شارع الجمهورية',
  'شارع سعد زغلول', 'شارع التحرير', 'شارع العروبة', 'شارع المطار', 'شارع 26 يوليو'
];

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const ALLERGIES = [
  'حساسية من البنسلين', 'حساسية من الأسبرين', 'حساسية من المكسرات',
  'حساسية من الغبار', 'حساسية من الألبان', 'حساسية من المأكولات البحرية'
];

const CHRONIC_DISEASES = [
  'ارتفاع ضغط الدم', 'السكري من النوع الثاني', 'الربو الشعبي',
  'أمراض القلب', 'الغدة الدرقية', 'الفشل الكلوي المزمن'
];

const REASONS = [
  'متابعة ضغط الدم', 'ألم بالصدر', 'صداع متكرر', 'حرارة مرتفعة',
  'كحة وضيق تنفس', 'آلام بالبطن', 'فحص دوري', 'متابعة تحاليل',
  'ألم بالظهر', 'حساسية جلدية', 'التهاب الحلق', 'مشاكل في النظر',
  'ألم بالأسنان', 'متابعة حمل', 'تطعيمات', 'ألم بالمفاصل',
  'دوخة وإرهاق', 'سعال جاف'
];

const COMPLAINTS = [
  'صداع ودوخة', 'ألم في البطن', 'حرارة وكحة', 'ألم بالصدر',
  'حساسية جلدية', 'ألم بالأسنان', 'ضعف في النظر', 'التهاب الحلق',
  'ألم أسفل الظهر', 'متابعة دورية'
];

const DIAGNOSES = [
  'التهاب الحلق', 'نزلة برد', 'ارتفاع ضغط الدم', 'التهاب المعدة',
  'حساسية موسمية', 'التهاب الأذن الوسطى', 'صداع نصفي', 'التهاب الجيوب الأنفية',
  'نقص فيتامين د', 'التهاب اللوزتين', 'ألم عضلي', 'أنيميا'
];

const TREATMENTS = [
  'راحة تامة مع مضاد حيوي', 'مضاد هيستامين مع شراب', 'مسكنات عند اللزوم',
  'متابعة الضغط مع تعديل الدواء', 'كمادات باردة مع مرهم', 'إحالة لطبيب أسنان',
  'قطرة عين مضادة للالتهاب', 'غرغرة بمحلول مطهر'
];

const PRESCRIPTIONS = [
  'باراسيتامول 500 مجم - قرص كل 8 ساعات',
  'أوجمنتين 1 جم - قرص كل 12 ساعة',
  'كونجستال - قرص مرتين يوميًا',
  'فيتامين د 50000 - كبسولة أسبوعيًا',
  'أوميبرازول 20 مجم - كبسولة قبل الفطار',
  'شراب بروفين - 5 مل عند الحاجة',
  'قطرة أوتريفين - نقطتين بالأنف مرتين يوميًا',
  'كريم بيتاديرم - دهان مرتين يوميًا'
];

const BLOOD_PRESSURES = ['120/80', '130/85', '110/70', '140/90', '125/75', '135/88', '115/75', '150/95'];

const LAB_TESTS = [
  { name: 'صورة دم كاملة', category: 'أمراض الدم', range: '4.0 - 11.0 ألف/ميكرولتر' },
  { name: 'سكر صائم', category: 'كيمياء', range: '70 - 110 mg/dL' },
  { name: 'وظائف كبد', category: 'كيمياء', range: 'ALT 7 - 56 U/L' },
  { name: 'وظائف كلى', category: 'كيمياء', range: 'Creatinine 0.6 - 1.3 mg/dL' },
  { name: 'دهون', category: 'كيمياء', range: 'Cholesterol < 200 mg/dL' },
  { name: 'TSH', category: 'هرمونات', range: '0.4 - 4.0 mIU/L' },
  { name: 'فيتامين د', category: 'فيتامينات', range: '30 - 100 ng/mL' },
  { name: 'سكر تراكمي', category: 'كيمياء', range: '4.0 - 5.6 %' },
  { name: 'تحليل بول', category: 'تحليل بول', range: 'طبيعي' },
  { name: 'CRP', category: 'مناعة', range: '< 5 mg/L' },
  { name: 'ESR', category: 'مناعة', range: '0 - 20 mm/hr' },
  { name: 'أملاح', category: 'كيمياء', range: 'Sodium 135 - 145 mmol/L' },
  { name: 'هرمون حمل', category: 'هرمونات', range: '< 5 mIU/mL' },
  { name: 'PSA', category: 'أورام', range: '< 4 ng/mL' },
  { name: 'تحليل براز', category: 'طفيليات', range: 'طبيعي' }
];

const LAB_RESULTS = ['طبيعي', 'طبيعي', 'طبيعي', 'مرتفع قليلًا', 'منخفض قليلًا', 'يحتاج متابعة'];

const MEDICINES = [
  ['باراسيتامول', 'Paracetamol', 'أقراص', '500 مجم', 'مسكن وخافض حرارة'],
  ['أوجمنتين', 'Amoxicillin/Clavulanic Acid', 'أقراص', '1 جم', 'مضاد حيوي'],
  ['كونجستال', 'Paracetamol/Pseudoephedrine/Chlorpheniramine', 'أقراص', '500 مجم/5 مجم', 'نزلات برد'],
  ['كتافلام', 'Diclofenac Potassium', 'أقراص', '50 مجم', 'مسكن ومضاد التهاب'],
  ['فولتارين', 'Diclofenac Sodium', 'حقن', '75 مجم', 'مسكن ومضاد التهاب'],
  ['بروفين', 'Ibuprofen', 'شراب', '100 مجم/5 مل', 'مسكن وخافض حرارة'],
  ['أسبرين بروتكت', 'Aspirin', 'أقراص', '100 مجم', 'مضاد تجلط'],
  ['زيثروماكس', 'Azithromycin', 'أقراص', '500 مجم', 'مضاد حيوي'],
  ['فلاجيل', 'Metronidazole', 'أقراص', '500 مجم', 'مضاد حيوي وطفيليات'],
  ['لوزك', 'Omeprazole', 'كبسولات', '20 مجم', 'جهاز هضمي'],
  ['نيكسيوم', 'Esomeprazole', 'أقراص', '40 مجم', 'جهاز هضمي'],
  ['موتيليوم', 'Domperidone', 'أقراص', '10 مجم', 'جهاز هضمي'],
  ['بريمبران', 'Metoclopramide', 'أقراص', '10 مجم', 'جهاز هضمي'],
  ['زيرتك', 'Cetirizine', 'أقراص', '10 مجم', 'مضاد هيستامين'],
  ['كلاريتين', 'Loratadine', 'أقراص', '10 مجم', 'مضاد هيستامين'],
  ['تلفاست', 'Fexofenadine', 'أقراص', '180 مجم', 'مضاد هيستامين'],
  ['فينتولين', 'Salbutamol', 'شراب', '2 مجم/5 مل', 'جهاز تنفسي'],
  ['سينجولير', 'Montelukast', 'أقراص', '10 مجم', 'جهاز تنفسي'],
  ['إلتروكسين', 'Levothyroxine', 'أقراص', '50 ميكروجرام', 'غدد صماء'],
  ['جلوكوفاج', 'Metformin', 'أقراص', '850 مجم', 'سكري'],
  ['دياميكرون', 'Gliclazide', 'أقراص', '60 مجم', 'سكري'],
  ['لانتوس', 'Insulin Glargine', 'حقن', '100 وحدة/مل', 'سكري'],
  ['ليبيتور', 'Atorvastatin', 'أقراص', '20 مجم', 'قلب ودهون'],
  ['زوكور', 'Simvastatin', 'أقراص', '20 مجم', 'قلب ودهون'],
  ['كريستور', 'Rosuvastatin', 'أقراص', '10 مجم', 'قلب ودهون'],
  ['كونكور', 'Bisoprolol', 'أقراص', '5 مجم', 'قلب وضغط'],
  ['كوفرسيل', 'Perindopril', 'أقراص', '5 مجم', 'قلب وضغط'],
  ['لازيكس', 'Furosemide', 'أقراص', '40 مجم', 'مدر بولي'],
  ['ألداكتون', 'Spironolactone', 'أقراص', '25 مجم', 'مدر بولي'],
  ['بيتالوك', 'Metoprolol', 'أقراص', '50 مجم', 'قلب وضغط'],
  ['أسبجيك', 'Aspirin', 'أقراص', '75 مجم', 'مضاد تجلط'],
  ['بلافيكس', 'Clopidogrel', 'أقراص', '75 مجم', 'مضاد تجلط'],
  ['سيليبريكس', 'Celecoxib', 'كبسولات', '200 مجم', 'مسكن ومضاد التهاب'],
  ['روفيناك', 'Diclofenac Sodium', 'أقراص', '50 مجم', 'مسكن ومضاد التهاب'],
  ['نابروكسين', 'Naproxen', 'أقراص', '500 مجم', 'مسكن ومضاد التهاب'],
  ['ترامال', 'Tramadol', 'كبسولات', '50 مجم', 'مسكن قوي'],
  ['ليريكا', 'Pregabalin', 'كبسولات', '75 مجم', 'أعصاب'],
  ['نيورونتين', 'Gabapentin', 'كبسولات', '300 مجم', 'أعصاب'],
  ['تريبتيزول', 'Amitriptyline', 'أقراص', '25 مجم', 'نفسية وأعصاب'],
  ['بروزاك', 'Fluoxetine', 'كبسولات', '20 مجم', 'نفسية'],
  ['زولوفت', 'Sertraline', 'أقراص', '50 مجم', 'نفسية'],
  ['سيبرالكس', 'Escitalopram', 'أقراص', '10 مجم', 'نفسية'],
  ['ريسبردال', 'Risperidone', 'أقراص', '2 مجم', 'نفسية'],
  ['أولانزابين', 'Olanzapine', 'أقراص', '10 مجم', 'نفسية'],
  ['ليثيوم', 'Lithium Carbonate', 'أقراص', '300 مجم', 'نفسية'],
  ['ريفوتريل', 'Clonazepam', 'أقراص', '0.5 مجم', 'نفسية'],
  ['سومينال', 'Zolpidem', 'أقراص', '10 مجم', 'نفسية'],
  ['ميلاتونين', 'Melatonin', 'أقراص', '3 مجم', 'مكملات نوم'],
  ['ديفارول', 'Cholecalciferol', 'كبسولات', '50000 وحدة', 'فيتامينات'],
  ['كالسيوم د3', 'Calcium/Vitamin D3', 'أقراص', '500 مجم', 'فيتامينات'],
  ['فيروجلوبين', 'Ferrous Gluconate', 'كبسولات', '300 مجم', 'فيتامينات'],
  ['فوليك أسيد', 'Folic Acid', 'أقراص', '5 مجم', 'فيتامينات'],
  ['نيوروبيون', 'Vitamin B Complex', 'أقراص', 'فيتامينات متعددة', 'فيتامينات'],
  ['زنكوبلاس', 'Zinc', 'كبسولات', '50 مجم', 'فيتامينات'],
  ['أوميجا 3', 'Omega-3', 'كبسولات', '1000 مجم', 'مكملات'],
  ['بروبيوتيك', 'Probiotics', 'كبسولات', '10 مليار وحدة', 'مكملات'],
  ['أوتريفين', 'Oxymetazoline', 'نقط', '0.05%', 'أنف وأذن'],
  ['زايلين', 'Xylometazoline', 'نقط', '0.1%', 'أنف وأذن'],
  ['كانستين', 'Clotrimazole', 'كريم', '1%', 'جلدية'],
  ['دكتارين', 'Clotrimazole', 'كريم', '2%', 'جلدية'],
  ['لاميزيل', 'Terbinafine', 'كريم', '1%', 'جلدية'],
  ['إليميت', 'Permethrin', 'كريم', '5%', 'جلدية'],
  ['أسيكلوفير', 'Acyclovir', 'كريم', '5%', 'جلدية'],
  ['هيدروكورتيزون', 'Hydrocortisone', 'كريم', '1%', 'جلدية'],
  ['بيتاديرم', 'Betamethasone', 'كريم', '0.1%', 'جلدية'],
  ['فيوسيدين', 'Fusidic Acid', 'كريم', '2%', 'جلدية'],
  ['جاراميسين', 'Gentamicin', 'كريم', '0.1%', 'جلدية'],
  ['توبيكس', 'Fusidic Acid/Betamethasone', 'كريم', '20 مجم/1 مجم', 'جلدية'],
  ['بريدو', 'Prednisolone', 'أقراص', '5 مجم', 'كورتيزون'],
  ['كيتوفين', 'Ketoprofen', 'كبسولات', '100 مجم', 'مسكن ومضاد التهاب'],
  ['ميوفين', 'Mefenamic Acid', 'كبسولات', '250 مجم', 'مسكن'],
  ['ريلاكسون', 'Thiocolchicoside', 'كبسولات', '4 مجم', 'مرخي عضلات'],
  ['كولونا', 'Trimebutine', 'أقراص', '200 مجم', 'جهاز هضمي'],
  ['ديسفلاتيل', 'Simethicone', 'أقراص', '40 مجم', 'جهاز هضمي'],
  ['سايميتيدين', 'Cimetidine', 'أقراص', '400 مجم', 'جهاز هضمي'],
  ['أموكسيل', 'Amoxicillin', 'كبسولات', '500 مجم', 'مضاد حيوي'],
  ['سيبروفلوكس', 'Ciprofloxacin', 'أقراص', '500 مجم', 'مضاد حيوي'],
  ['فيبراميسين', 'Doxycycline', 'كبسولات', '100 مجم', 'مضاد حيوي'],
  ['كيتوكونازول', 'Ketoconazole', 'كريم', '2%', 'جلدية'],
  ['رينوكلار', 'Loratadine/Pseudoephedrine', 'أقراص', '5 مجم/120 مجم', 'أنف وأذن']
];

const NOTES = [
  { title: 'متابعة نتائج التحاليل', body: 'مراجعة نتائج تحاليل المرضى وإبلاغهم.', priority: 'مهمة' },
  { title: 'طلب مستلزمات العيادة', body: 'شراء قفازات ومحاليل تعقيم قبل نهاية الأسبوع.', priority: 'عادية' },
  { title: 'اتصال بالمريض', body: 'تأكيد موعد الغد مع المريض.', priority: 'عاجلة' },
  { title: 'مراجعة المخزون', body: 'فحص الأدوية القاربة على الانتهاء.', priority: 'مهمة' },
  { title: 'اجتماع الفريق الطبي', body: 'اجتماع أسبوعي لمناقشة الحالات.', priority: 'عادية' },
  { title: 'تحديث بيانات المرضى', body: 'مراجعة أرقام الهواتف والعناوين.', priority: 'عادية' },
  { title: 'متابعة مريض ضغط', body: 'الاتصال بمريض الضغط لمتابعة القياسات.', priority: 'عاجلة' },
  { title: 'صيانة جهاز الأشعة', body: 'تنسيق زيارة فني الصيانة.', priority: 'مهمة' },
  { title: 'تقرير شهري', body: 'إعداد تقرير الزيارات والإيرادات.', priority: 'عادية' },
  { title: 'تذكير بموعد عملية', body: 'تذكير المريض بموعد الإجراء.', priority: 'عاجلة' }
];

/** Loads deterministic Arabic demo data relative to today. Safe to call on a database with empty clinic tables. */
export function seedDemo(db: Database.Database): void {
  const rng = mulberry32(0x0c1a1c);
  const randInt = (n: number) => Math.floor(rng() * n);
  const pick = <T,>(arr: T[]): T => arr[randInt(arr.length)];
  const chance = (p: number) => rng() < p;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayStr = fmtDate(today);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const usedPhones = new Set();

  const uniquePhone = () => {
    let phone;
    do {
      const prefix = pick(['010', '011', '012', '015']);
      phone = prefix + String(randInt(100000000)).padStart(8, '0');
    } while (usedPhones.has(phone));
    usedPhones.add(phone);
    return phone;
  };

  const randomCreatedAt = () => {
    const millis = now.getTime() - randInt(365 * 24 * 60) * 60000;
    return fmtDateTime(new Date(millis));
  };

  const insertDoctor = db.prepare(`
    INSERT INTO doctors (name, specialty, phone, email, room, fee, status, created_at)
    VALUES (@name, @specialty, @phone, @email, @room, @fee, @status, @created_at)
  `);

  const insertPatient = db.prepare(`
    INSERT INTO patients (name, gender, birth_date, phone, address, blood_type, allergies, chronic_diseases, notes, created_at)
    VALUES (@name, @gender, @birth_date, @phone, @address, @blood_type, @allergies, @chronic_diseases, @notes, @created_at)
  `);

  const insertAppointment = db.prepare(`
    INSERT INTO appointments (patient_id, doctor_id, date, time, type, status, urgent, reason, notes, created_at)
    VALUES (@patient_id, @doctor_id, @date, @time, @type, @status, @urgent, @reason, @notes, @created_at)
  `);

  const insertRecord = db.prepare(`
    INSERT INTO medical_records (patient_id, doctor_id, appointment_id, date, complaint, diagnosis, treatment, prescription, weight, blood_pressure, temperature, next_visit, created_at)
    VALUES (@patient_id, @doctor_id, @appointment_id, @date, @complaint, @diagnosis, @treatment, @prescription, @weight, @blood_pressure, @temperature, @next_visit, @created_at)
  `);

  const insertLab = db.prepare(`
    INSERT INTO lab_tests (patient_id, doctor_id, test_name, category, date, status, result, normal_range, price, created_at)
    VALUES (@patient_id, @doctor_id, @test_name, @category, @date, @status, @result, @normal_range, @price, @created_at)
  `);

  const insertMedicine = db.prepare(`
    INSERT INTO medicines (name, generic_name, form, strength, category, stock, min_stock, price, expiry_date, created_at)
    VALUES (@name, @generic_name, @form, @strength, @category, @stock, @min_stock, @price, @expiry_date, @created_at)
  `);

  const insertNote = db.prepare(`
    INSERT INTO notes (title, body, date, patient_id, priority, done, created_at)
    VALUES (@title, @body, @date, @patient_id, @priority, @done, @created_at)
  `);

  const run = db.transaction(() => {
    const doctorIds: number[] = [];
    const patientIds: number[] = [];

    for (const doctor of DOCTORS) {
      const info = insertDoctor.run({
        name: doctor.name,
        specialty: doctor.specialty,
        phone: uniquePhone(),
        email: doctor.email,
        room: doctor.room,
        fee: 150 + randInt(251),
        status: doctorIds.length === DOCTORS.length - 1 ? 'في إجازة' : 'متاح',
        created_at: randomCreatedAt()
      });
      doctorIds.push(Number(info.lastInsertRowid));
    }

    for (let i = 0; i < 150; i++) {
      const gender = chance(0.5) ? 'ذكر' : 'أنثى';
      const firstName = pick(gender === 'ذكر' ? MALE_NAMES : FEMALE_NAMES);
      const lastName = pick(LAST_NAMES);
      const birthYear = 1950 + randInt(74);
      const birthMonth = 1 + randInt(12);
      const birthDay = 1 + randInt(28);
      const city = pick(CITIES);
      const street = pick(STREETS);
      const info = insertPatient.run({
        name: `${firstName} ${lastName}`,
        gender,
        birth_date: `${birthYear}-${pad(birthMonth)}-${pad(birthDay)}`,
        phone: uniquePhone(),
        address: `${randInt(200) + 1} ${street}، ${city}`,
        blood_type: pick(BLOOD_TYPES),
        allergies: chance(0.4) ? pick(ALLERGIES) : null,
        chronic_diseases: chance(0.3) ? pick(CHRONIC_DISEASES) : null,
        notes: chance(0.2) ? pick(['يفضل المواعيد الصباحية', 'مريض متابعة دورية', 'يحتاج توضيح الجرعات']) : null,
        created_at: randomCreatedAt()
      });
      patientIds.push(Number(info.lastInsertRowid));
    }

    const appointments = [];

    for (let offset = -60; offset <= 14; offset++) {
      const day = addDays(today, offset);
      const dateStr = fmtDate(day);
      const count = 5 + randInt(8);
      const used = new Set();

      for (let k = 0; k < count; k++) {
        let doctorId = pick(doctorIds);
        let slot = randInt(SLOTS.length);
        let key = `${doctorId}|${slot}`;
        let attempts = 0;

        while (used.has(key) && attempts < 100) {
          doctorId = pick(doctorIds);
          slot = randInt(SLOTS.length);
          key = `${doctorId}|${slot}`;
          attempts++;
        }

        if (used.has(key)) {
          search: for (let d = 0; d < doctorIds.length; d++) {
            for (let s = 0; s < SLOTS.length; s++) {
              const candidate = `${doctorIds[d]}|${s}`;
              if (!used.has(candidate)) {
                doctorId = doctorIds[d];
                slot = s;
                break search;
              }
            }
          }
        }

        used.add(`${doctorId}|${slot}`);

        const row = {
          patientId: pick(patientIds),
          doctorId,
          date: dateStr,
          time: SLOTS[slot],
          type: chance(0.62) ? 'كشف جديد' : 'متابعة',
          status: '' as string,
          urgent: 0,
          reason: pick(REASONS),
          offset,
          slot
        };

        if (offset < 0) {
          row.status = chance(0.85) ? 'تم الكشف' : 'ملغي';
        } else if (offset > 0) {
          row.status = 'قادم';
        }

        appointments.push(row);
      }
    }

    const todays = appointments.filter((a) => a.offset === 0).sort((a, b) => a.slot - b.slot);

    todays.forEach((appointment, index) => {
      if (index === 0) {
        appointment.status = 'تم الكشف';
      } else if (index === todays.length - 1) {
        appointment.status = 'قادم';
      } else if (index === 1) {
        appointment.status = 'ملغي';
      } else if (index === 2) {
        appointment.status = 'قيد الانتظار';
      } else if (slotMinutes(appointment.time) <= nowMinutes) {
        appointment.status = chance(0.7) ? 'تم الكشف' : (chance(0.5) ? 'ملغي' : 'قيد الانتظار');
      } else {
        appointment.status = chance(0.78) ? 'قادم' : 'قيد الانتظار';
      }
    });

    for (const appointment of appointments) {
      if ((appointment.status === 'قادم' || appointment.status === 'قيد الانتظار') && chance(0.06)) {
        appointment.urgent = 1;
      }
    }

    const finished = [];

    for (const appointment of appointments) {
      const appointmentDay = parseDate(appointment.date);
      const bookedDay = addDays(appointmentDay, -randInt(21));
      const info = insertAppointment.run({
        patient_id: appointment.patientId,
        doctor_id: appointment.doctorId,
        date: appointment.date,
        time: appointment.time,
        type: appointment.type,
        status: appointment.status,
        urgent: appointment.urgent,
        reason: appointment.reason,
        notes: null,
        created_at: `${fmtDate(bookedDay)} ${pad(8 + randInt(10))}:${pad(randInt(60))}:00`
      });

      if (appointment.status === 'تم الكشف') {
        finished.push({
          id: Number(info.lastInsertRowid),
          patientId: appointment.patientId,
          doctorId: appointment.doctorId,
          date: appointment.date,
          time: appointment.time
        });
      }
    }

    for (const appointment of finished) {
      if (!chance(0.45)) continue;

      const lines = [];
      const lineCount = 1 + randInt(3);
      for (let i = 0; i < lineCount; i++) {
        lines.push(pick(PRESCRIPTIONS));
      }

      insertRecord.run({
        patient_id: appointment.patientId,
        doctor_id: appointment.doctorId,
        appointment_id: appointment.id,
        date: appointment.date,
        complaint: pick(COMPLAINTS),
        diagnosis: pick(DIAGNOSES),
        treatment: pick(TREATMENTS),
        prescription: lines.join('\n'),
        weight: Math.round((45 + rng() * 55) * 10) / 10,
        blood_pressure: pick(BLOOD_PRESSURES),
        temperature: Math.round((36.2 + rng() * 3.3) * 10) / 10,
        next_visit: chance(0.45) ? fmtDate(addDays(parseDate(appointment.date), 7 + randInt(24))) : null,
        created_at: `${appointment.date} ${appointment.time}:00`
      });
    }

    for (let i = 0; i < 90; i++) {
      const test = pick(LAB_TESTS);
      const statusRoll = rng();
      const status = statusRoll < 0.5 ? 'جاهز' : (statusRoll < 0.8 ? 'قيد التحليل' : 'مطلوب');
      const date = fmtDate(addDays(today, -randInt(90)));
      const isReady = status === 'جاهز';

      insertLab.run({
        patient_id: pick(patientIds),
        doctor_id: chance(0.7) ? pick(doctorIds) : null,
        test_name: test.name,
        category: test.category,
        date,
        status,
        result: isReady ? pick(LAB_RESULTS) : null,
        normal_range: isReady ? test.range : null,
        price: 30 + randInt(271),
        created_at: `${date} ${pad(9 + randInt(8))}:${pad(randInt(60))}:00`
      });
    }

    for (let i = 0; i < MEDICINES.length; i++) {
      const [baseName, genericName, form, strength, category] = MEDICINES[i];
      const minStock = 10 + randInt(31);
      let stock: number;

      if (i < 4) {
        stock = 0;
      } else if (i < 13) {
        stock = 1 + randInt(Math.max(1, minStock - 1));
      } else {
        stock = minStock + randInt(200);
      }

      let expiryDate: string;
      if (i < 4) {
        expiryDate = fmtDate(addDays(today, -(1 + randInt(120))));
      } else if (i < 9) {
        expiryDate = fmtDate(addDays(today, 1 + randInt(30)));
      } else {
        expiryDate = fmtDate(addDays(today, 60 + randInt(661)));
      }

      insertMedicine.run({
        name: `${baseName} ${strength}`,
        generic_name: genericName,
        form,
        strength,
        category,
        stock,
        min_stock: minStock,
        price: Math.round((15 + rng() * 235) * 100) / 100,
        expiry_date: expiryDate,
        created_at: randomCreatedAt()
      });
    }

    for (let i = 0; i < NOTES.length; i++) {
      const note = NOTES[i];
      let date;
      if (i < 4) {
        date = todayStr;
      } else {
        const offset = (1 + randInt(7)) * (chance(0.5) ? 1 : -1);
        date = fmtDate(addDays(today, offset));
      }

      insertNote.run({
        title: note.title,
        body: note.body,
        date,
        patient_id: chance(0.6) ? pick(patientIds) : null,
        priority: note.priority,
        done: i % 3 === 0 ? 1 : 0,
        created_at: `${date} ${pad(9 + randInt(8))}:${pad(randInt(60))}:00`
      });
    }
  });

  run();
}

module.exports = seedDemo;
module.exports.seedDemo = seedDemo;
