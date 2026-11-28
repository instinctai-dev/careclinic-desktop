import type { Migration } from '../migrations';

/** Clinic schema: doctors, patients, appointments, medical records, notes, medicines, lab tests + read views. */
export const m002: Migration = {
  id: 2,
  name: 'clinic tables and views',
  up(db) {
    db.exec(`
      CREATE TABLE doctors (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        specialty TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        room TEXT,
        fee REAL NOT NULL DEFAULT 0 CHECK (fee >= 0),
        status TEXT NOT NULL DEFAULT 'متاح' CHECK (status IN ('متاح','في إجازة','غير متاح')),
        created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );

      CREATE TABLE patients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        gender TEXT NOT NULL DEFAULT 'ذكر' CHECK (gender IN ('ذكر','أنثى')),
        birth_date TEXT,
        phone TEXT,
        national_id TEXT,
        address TEXT,
        blood_type TEXT,
        allergies TEXT,
        chronic_diseases TEXT,
        notes TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );
      CREATE INDEX idx_patients_name ON patients(name);
      CREATE INDEX idx_patients_phone ON patients(phone);

      CREATE TABLE appointments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
        doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
        date TEXT NOT NULL,
        time TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'كشف جديد' CHECK (type IN ('كشف جديد','متابعة')),
        status TEXT NOT NULL DEFAULT 'قادم' CHECK (status IN ('قادم','قيد الانتظار','تم الكشف','ملغي')),
        urgent INTEGER NOT NULL DEFAULT 0 CHECK (urgent IN (0,1)),
        reason TEXT,
        notes TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );
      CREATE INDEX idx_appt_date ON appointments(date, time);
      CREATE INDEX idx_appt_patient ON appointments(patient_id);
      CREATE INDEX idx_appt_doctor ON appointments(doctor_id, date, time);

      CREATE TABLE medical_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
        doctor_id INTEGER REFERENCES doctors(id) ON DELETE SET NULL,
        appointment_id INTEGER REFERENCES appointments(id) ON DELETE SET NULL,
        date TEXT NOT NULL,
        complaint TEXT,
        diagnosis TEXT NOT NULL,
        treatment TEXT,
        prescription TEXT,
        weight REAL,
        blood_pressure TEXT,
        temperature REAL,
        next_visit TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );
      CREATE INDEX idx_rec_patient ON medical_records(patient_id, date);

      CREATE TABLE notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        body TEXT,
        date TEXT NOT NULL,
        patient_id INTEGER REFERENCES patients(id) ON DELETE SET NULL,
        priority TEXT NOT NULL DEFAULT 'عادية' CHECK (priority IN ('عادية','مهمة','عاجلة')),
        done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0,1)),
        created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );
      CREATE INDEX idx_notes_date ON notes(date);

      CREATE TABLE medicines (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        generic_name TEXT,
        form TEXT NOT NULL DEFAULT 'أقراص',
        strength TEXT,
        category TEXT,
        stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
        min_stock INTEGER NOT NULL DEFAULT 10 CHECK (min_stock >= 0),
        price REAL NOT NULL DEFAULT 0 CHECK (price >= 0),
        expiry_date TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );
      CREATE INDEX idx_med_name ON medicines(name);

      CREATE TABLE lab_tests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
        doctor_id INTEGER REFERENCES doctors(id) ON DELETE SET NULL,
        test_name TEXT NOT NULL,
        category TEXT,
        date TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'مطلوب' CHECK (status IN ('مطلوب','قيد التحليل','جاهز')),
        result TEXT,
        normal_range TEXT,
        price REAL NOT NULL DEFAULT 0 CHECK (price >= 0),
        created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );
      CREATE INDEX idx_lab_patient ON lab_tests(patient_id);

      CREATE VIEW v_appointments AS
        SELECT a.*, p.name AS patient_name, p.phone AS patient_phone, p.gender AS patient_gender,
               d.name AS doctor_name, d.specialty AS doctor_specialty
        FROM appointments a JOIN patients p ON p.id = a.patient_id JOIN doctors d ON d.id = a.doctor_id;
      CREATE VIEW v_records AS
        SELECT m.*, p.name AS patient_name, d.name AS doctor_name
        FROM medical_records m JOIN patients p ON p.id = m.patient_id LEFT JOIN doctors d ON d.id = m.doctor_id;
      CREATE VIEW v_lab AS
        SELECT l.*, p.name AS patient_name, d.name AS doctor_name
        FROM lab_tests l JOIN patients p ON p.id = l.patient_id LEFT JOIN doctors d ON d.id = l.doctor_id;
      CREATE VIEW v_medicines AS
        SELECT m.*, CASE WHEN m.stock <= m.min_stock THEN 1 ELSE 0 END AS is_low FROM medicines m;
      CREATE VIEW v_notes AS
        SELECT n.*, p.name AS patient_name FROM notes n LEFT JOIN patients p ON p.id = n.patient_id;
    `);
  }
};
