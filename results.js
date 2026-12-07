const HASIL = {
 "01_import": [
  {
   "judul": "Membuat tabel dan memuat CSV",
   "sql": "CREATE DATABASE IF NOT EXISTS credit_risk;\nUSE credit_risk;\nDROP TABLE IF EXISTS raw_loans;\nCREATE TABLE raw_loans (\n  person_age INT, person_income INT, person_home_ownership VARCHAR(20),\n  person_emp_length DECIMAL(5,1) NULL, loan_intent VARCHAR(30), loan_grade CHAR(1),\n  loan_amnt INT, loan_int_rate DECIMAL(5,2) NULL, loan_status TINYINT,\n  loan_percent_income DECIMAL(4,2), cb_person_default_on_file CHAR(1),\n  cb_person_cred_hist_length INT\n);\nLOAD DATA LOCAL INFILE 'data/credit_risk_dataset.csv' INTO TABLE raw_loans\nFIELDS TERMINATED BY ',' LINES TERMINATED BY '\\n' IGNORE 1 LINES\n(person_age, person_income, person_home_ownership, @emp, loan_intent, loan_grade,\n loan_amnt, @rate, loan_status, loan_percent_income, cb_person_default_on_file, @hist)\nSET person_emp_length = NULLIF(@emp, ''),\n    loan_int_rate = NULLIF(@rate, ''),\n    cb_person_cred_hist_length = TRIM(TRAILING '\\r' FROM @hist);\n"
  }
 ],
 "02_cek_kualitas": [
  {
   "judul": "Jumlah baris dan data kosong",
   "sql": "SELECT COUNT(*) AS total_baris,\n  SUM(person_emp_length IS NULL) AS lama_kerja_kosong,\n  SUM(loan_int_rate IS NULL) AS bunga_kosong\nFROM raw_loans;",
   "kolom": [
    "total_baris",
    "lama_kerja_kosong",
    "bunga_kosong"
   ],
   "baris": [
    [
     "32581",
     "895",
     "3116"
    ]
   ]
  },
  {
   "judul": "Baris duplikat (kelebihan salinan)",
   "sql": "SELECT COUNT(*) - (SELECT COUNT(*) FROM (SELECT DISTINCT * FROM raw_loans) u) AS baris_duplikat\nFROM raw_loans;",
   "kolom": [
    "baris_duplikat"
   ],
   "baris": [
    [
     "165"
    ]
   ]
  },
  {
   "judul": "Nilai tidak wajar",
   "sql": "SELECT SUM(person_age > 100) AS umur_di_atas_100,\n  SUM(person_emp_length > person_age - 14) AS lama_kerja_mustahil,\n  MAX(person_age) AS umur_maks, MAX(person_emp_length) AS lama_kerja_maks\nFROM raw_loans;",
   "kolom": [
    "umur_di_atas_100",
    "lama_kerja_mustahil",
    "umur_maks",
    "lama_kerja_maks"
   ],
   "baris": [
    [
     "5",
     "2",
     "144",
     "123.0"
    ]
   ]
  }
 ],
 "03_pembersihan": [
  {
   "judul": "Membuat tabel bersih",
   "sql": "USE credit_risk;\nDROP TABLE IF EXISTS loans;\n-- Hapus duplikat identik, umur > 100, dan lama kerja yang mustahil.\n-- Nilai kosong dibiarkan NULL agar tidak mengarang data.\nCREATE TABLE loans AS\nSELECT DISTINCT * FROM raw_loans\nWHERE person_age <= 100\n  AND (person_emp_length IS NULL OR person_emp_length <= person_age - 14);"
  },
  {
   "judul": "Baris sebelum dan sesudah pembersihan",
   "sql": "SELECT (SELECT COUNT(*) FROM raw_loans) AS sebelum,\n       (SELECT COUNT(*) FROM loans) AS sesudah,\n       (SELECT COUNT(*) FROM raw_loans) - (SELECT COUNT(*) FROM loans) AS dibuang;",
   "kolom": [
    "sebelum",
    "sesudah",
    "dibuang"
   ],
   "baris": [
    [
     "32581",
     "32409",
     "172"
    ]
   ]
  }
 ],
 "04_analisis": [
  {
   "judul": "KPI utama",
   "sql": "SELECT COUNT(*) AS jumlah_pinjaman, SUM(loan_amnt) AS total_pinjaman,\n  SUM(loan_status) AS gagal_bayar,\n  ROUND(AVG(loan_status) * 100, 2) AS default_rate_persen,\n  ROUND(SUM(loan_amnt * loan_status) / SUM(loan_amnt) * 100, 2) AS nilai_default_persen\nFROM loans;",
   "kolom": [
    "jumlah_pinjaman",
    "total_pinjaman",
    "gagal_bayar",
    "default_rate_persen",
    "nilai_default_persen"
   ],
   "baris": [
    [
     "32409",
     "310882900",
     "7088",
     "21.87",
     "24.75"
    ]
   ]
  },
  {
   "judul": "Default rate per grade pinjaman",
   "sql": "SELECT loan_grade AS grade, COUNT(*) AS jumlah,\n  ROUND(AVG(loan_int_rate), 2) AS rata_bunga_persen,\n  ROUND(AVG(loan_status) * 100, 2) AS default_rate_persen\nFROM loans GROUP BY loan_grade ORDER BY loan_grade;",
   "kolom": [
    "grade",
    "jumlah",
    "rata_bunga_persen",
    "default_rate_persen"
   ],
   "baris": [
    [
     "A",
     "10702",
     "7.33",
     "9.96"
    ],
    [
     "B",
     "10384",
     "11.00",
     "16.32"
    ],
    [
     "C",
     "6436",
     "13.46",
     "20.76"
    ],
    [
     "D",
     "3619",
     "15.36",
     "59.05"
    ],
    [
     "E",
     "963",
     "17.01",
     "64.49"
    ],
    [
     "F",
     "241",
     "18.61",
     "70.54"
    ],
    [
     "G",
     "64",
     "20.25",
     "98.44"
    ]
   ]
  },
  {
   "judul": "Default rate per rasio pinjaman terhadap penghasilan",
   "sql": "SELECT CASE\n    WHEN loan_amnt < 0.10 * person_income THEN '1. di bawah 10%'\n    WHEN loan_amnt < 0.20 * person_income THEN '2. 10% - <20%'\n    WHEN loan_amnt < 0.30 * person_income THEN '3. 20% - <30%'\n    WHEN loan_amnt < 0.40 * person_income THEN '4. 30% - <40%'\n    ELSE '5. 40% ke atas' END AS rasio,\n  COUNT(*) AS jumlah, ROUND(AVG(loan_status) * 100, 2) AS default_rate_persen\nFROM loans GROUP BY rasio ORDER BY rasio;",
   "kolom": [
    "rasio",
    "jumlah",
    "default_rate_persen"
   ],
   "baris": [
    [
     "1. di bawah 10%",
     "9426",
     "11.55"
    ],
    [
     "2. 10% - <20%",
     "12149",
     "14.60"
    ],
    [
     "3. 20% - <30%",
     "6696",
     "21.43"
    ],
    [
     "4. 30% - <40%",
     "2836",
     "64.17"
    ],
    [
     "5. 40% ke atas",
     "1302",
     "74.50"
    ]
   ]
  },
  {
   "judul": "Default rate per status tempat tinggal",
   "sql": "SELECT person_home_ownership AS tempat_tinggal, COUNT(*) AS jumlah,\n  ROUND(AVG(loan_status) * 100, 2) AS default_rate_persen\nFROM loans GROUP BY person_home_ownership ORDER BY default_rate_persen DESC;",
   "kolom": [
    "tempat_tinggal",
    "jumlah",
    "default_rate_persen"
   ],
   "baris": [
    [
     "RENT",
     "16374",
     "31.61"
    ],
    [
     "OTHER",
     "106",
     "31.13"
    ],
    [
     "MORTGAGE",
     "13366",
     "12.62"
    ],
    [
     "OWN",
     "2563",
     "7.49"
    ]
   ]
  },
  {
   "judul": "Peringkat risiko per tujuan pinjaman",
   "sql": "SELECT RANK() OVER (ORDER BY AVG(loan_status) DESC) AS peringkat, loan_intent AS tujuan,\n  COUNT(*) AS jumlah, ROUND(AVG(loan_status) * 100, 2) AS default_rate_persen\nFROM loans GROUP BY loan_intent ORDER BY peringkat;",
   "kolom": [
    "peringkat",
    "tujuan",
    "jumlah",
    "default_rate_persen"
   ],
   "baris": [
    [
     "1",
     "DEBTCONSOLIDATION",
     "5189",
     "28.68"
    ],
    [
     "2",
     "MEDICAL",
     "6042",
     "26.76"
    ],
    [
     "3",
     "HOMEIMPROVEMENT",
     "3594",
     "26.15"
    ],
    [
     "4",
     "PERSONAL",
     "5496",
     "19.89"
    ],
    [
     "5",
     "EDUCATION",
     "6409",
     "17.26"
    ],
    [
     "6",
     "VENTURE",
     "5679",
     "14.86"
    ]
   ]
  },
  {
   "judul": "Riwayat gagal bayar sebelumnya",
   "sql": "SELECT cb_person_default_on_file AS pernah_gagal_bayar, COUNT(*) AS jumlah,\n  ROUND(AVG(loan_status) * 100, 2) AS default_rate_persen\nFROM loans GROUP BY cb_person_default_on_file;",
   "kolom": [
    "pernah_gagal_bayar",
    "jumlah",
    "default_rate_persen"
   ],
   "baris": [
    [
     "N",
     "26680",
     "18.44"
    ],
    [
     "Y",
     "5729",
     "37.86"
    ]
   ]
  },
  {
   "judul": "Segmentasi risiko gabungan",
   "sql": "WITH segmen AS (\n  SELECT loan_amnt, loan_status,\n    CASE\n      WHEN loan_grade IN ('D','E','F','G') OR loan_amnt >= 0.30 * person_income THEN '3. Tinggi'\n      WHEN loan_grade = 'C' OR person_home_ownership = 'RENT' THEN '2. Sedang'\n      ELSE '1. Rendah' END AS risiko\n  FROM loans\n)\nSELECT risiko, COUNT(*) AS jumlah,\n  ROUND(AVG(loan_status) * 100, 2) AS default_rate_persen,\n  ROUND(SUM(loan_status) / SUM(SUM(loan_status)) OVER () * 100, 1) AS porsi_dari_semua_default_persen,\n  SUM(loan_amnt * loan_status) AS nilai_default\nFROM segmen GROUP BY risiko ORDER BY risiko;",
   "kolom": [
    "risiko",
    "jumlah",
    "default_rate_persen",
    "porsi_dari_semua_default_persen",
    "nilai_default"
   ],
   "baris": [
    [
     "1. Rendah",
     "10198",
     "5.17",
     "7.4",
     "4067600"
    ],
    [
     "2. Sedang",
     "14075",
     "10.76",
     "21.4",
     "9715975"
    ],
    [
     "3. Tinggi",
     "8136",
     "62.03",
     "71.2",
     "63150100"
    ]
   ]
  }
 ]
};
