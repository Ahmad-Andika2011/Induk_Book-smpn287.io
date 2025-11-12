const express = require("express");
const mysql = require("mysql");
const cors = require("cors");
const path = require("path");
const session = require("express-session");
const bcrypt = require("bcrypt"); // PENTING: Pastikan sudah di-install

const app = express();
const PORT = 3000;
const SALT_ROUNDS = 10;

// ----------------------------------------------------------------------------------
// --- 1. Koneksi Database ---
// ----------------------------------------------------------------------------------

const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "",
  database: "db_sekolah",
});

db.connect((err) => {
  if (err) {
    console.error("Gagal terhubung ke database:", err);
  } else {
    console.log("Terhubung ke database MySQL!");
  }
});

// ----------------------------------------------------------------------------------
// --- 2. Middleware Global & Konfigurasi Sesi ---
// ----------------------------------------------------------------------------------

// Konfigurasi CORS
app.use(
  cors({
    origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
    credentials: true,
  })
);

// Body Parsers (Membaca data dari request)
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Konfigurasi Session
app.use(
  session({
    secret: "kunci_rahasia_admin_yang_kuat_dan_unik",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: false,
      maxAge: 1000 * 60 * 60 * 24, // 1 hari
    },
  })
);

// ----------------------------------------------------------------------------------
// --- 3. Middleware Otorisasi ---
// ----------------------------------------------------------------------------------

const checkAdmin = (req, res, next) => {
  if (req.session.loggedin) {
    next();
  } else {
    res.status(403).json({
      success: false,
      message: "Akses ditolak. Anda harus login sebagai admin.",
    });
  }
};

// ----------------------------------------------------------------------------------
// --- 4. Routing Otentikasi ---
// ----------------------------------------------------------------------------------

// ♦ API Login Admin (Menggunakan bcrypt.compare)
app.post("/api/login", (req, res) => {
  const { username, password } = req.body;

  db.query(
    "SELECT * FROM admin WHERE username = ?",
    [username],
    (err, results) => {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ success: false, message: "Terjadi kesalahan pada server." });
      }

      if (results.length > 0) {
        const admin = results[0];

        // Bandingkan password (Pastikan password di DB sudah di-hash!)
        bcrypt.compare(password, admin.password, (err, isMatch) => {
          if (err)
            return res
              .status(500)
              .json({ success: false, message: "Kesalahan otentikasi." });

          if (isMatch) {
            req.session.loggedin = true;
            req.session.username = username;
            res.json({ success: true, message: "Login berhasil!" });
          } else {
            res.status(401).json({
              success: false,
              message: "Username atau password salah.",
            });
          }
        });
      } else {
        res
          .status(401)
          .json({ success: false, message: "Username atau password salah." });
      }
    }
  );
});

// ♦ Endpoint Cek Status Login
app.get("/api/status", (req, res) => {
  if (req.session.loggedin) {
    res.json({ loggedIn: true, username: req.session.username, role: "admin" });
  } else {
    res.json({ loggedIn: false, role: "viewer" });
  }
});

// ♦ Logout
app.get("/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error("Gagal menghancurkan sesi:", err);
      return res.status(500).send("Gagal logout.");
    }
    res.redirect("/menu/login.html");
  });
});

// ----------------------------------------------------------------------------------
// --- 5. Routing Data Siswa (CRUD) ---
// ----------------------------------------------------------------------------------

// ♦ READ: Ambil semua data siswa (DENGAN FITUR SEARCH)
app.get("/api/siswa", (req, res) => {
  const searchTerm = req.query.search;

  let sql = "SELECT id, nama, kelas, NIS, NISN, Lengkap FROM siswa";
  const params = [];

  if (searchTerm) {
    sql += " WHERE nama LIKE ?";
    params.push(`%${searchTerm}%`);
  }

  sql += " ORDER BY nama ASC";

  db.query(sql, params, (err, result) => {
    if (err)
      return res.status(500).json({
        success: false,
        message: "Gagal mengambil data.",
        error: err.message,
      });
    res.json(result);
  });
});

// ♦ READ: Ambil data 1 siswa berdasarkan ID
app.get("/api/siswa/:id", (req, res) => {
  const { id } = req.params;

  const sql = "SELECT id, nama, kelas, NIS, NISN FROM siswa WHERE id = ?";

  db.query(sql, [id], (err, result) => {
    if (err) {
      console.error(err);
      return res.status(500).json({
        success: false,
        message: "Gagal mengambil data siswa dari database.",
      });
    }

    if (result.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Siswa tidak ditemukan." });
    }

    res.json(result[0]);
  });
});

// ♦ CREATE: Tambah siswa
app.post("/api/siswa", checkAdmin, (req, res) => {
  const { nama, kelas, NIS, NISN } = req.body;
  const lengkap = "info lengkap";

  const sql = "INSERT INTO siswa (nama, kelas, NIS, NISN, Lengkap) VALUES (?, ?, ?, ?, ?)";
  db.query(sql, [nama, kelas, NIS, NISN, lengkap], (err) => {
    if (err)
      return res.status(500).json({
        success: false,
        message: "Gagal menambahkan data.",
        error: err.message,
      });
    res.json({ success: true, message: "Data siswa berhasil ditambahkan!" });
  });
});

// ♦ UPDATE: Edit siswa
app.put("/api/siswa/:id", checkAdmin, (req, res) => {
  const { id } = req.params;
  const { nama, kelas, NIS, NISN } = req.body;

  if (!nama) {
    // Cek Nama saja, Kelas boleh null/kosong
    return res
      .status(400)
      .json({ success: false, message: "Nama wajib diisi." });
  }

  const sql = "UPDATE siswa SET nama = ?, kelas = ?, NIS = ?, NISN = ? WHERE id = ?";

  db.query(sql, [nama, kelas, NIS, NISN, id], (err, result) => {
    if (err) {
      console.error(err);
      return res.status(500).json({
        success: false,
        message: "Gagal mengupdate data.",
        error: err.message,
      });
    }

    if (result.affectedRows === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Data siswa tidak ditemukan." });
    }

    res.json({ success: true, message: "Data siswa berhasil diupdate!" });
  });
});

// ♦ DELETE: Hapus siswa
app.delete("/api/siswa/:id", checkAdmin, (req, res) => {
  const { id } = req.params;
  const sql = "DELETE FROM siswa WHERE id = ?";
  db.query(sql, [id], (err) => {
    if (err)
      return res.status(500).json({
        success: false,
        message: "Gagal menghapus data.",
        error: err.message,
      });
    res.json({ success: true, message: "Data siswa berhasil dihapus!" });
  });
});

// ----------------------------------------------------------------------------------
// --- 6. Layanan File Statis & HTML (Mengatasi Masalah URL) ---
// ----------------------------------------------------------------------------------

// Layani file static dari folder public
app.use(express.static(path.join(__dirname, "public")));
app.use("/public", express.static(path.join(__dirname, "public")));

// Layani file lain di luar public (CSS, Gambar, menu, javascript)
app.use("/style", express.static(path.join(__dirname, "style")));
app.use("/img", express.static(path.join(__dirname, "img")));
app.use("/menu", express.static(path.join(__dirname, "menu")));
app.use("/JS", express.static(path.join(__dirname, "JS")));

// Layani index.html
app.get(["/", "/index.html"], (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// ----------------------------------------------------------------------------------
// --- 7. Jalankan Server ---
// ----------------------------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});
