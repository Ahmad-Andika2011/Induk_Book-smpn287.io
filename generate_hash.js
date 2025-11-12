// generate_hash.js
const bcrypt = require("bcrypt");
const SALT_ROUNDS = 10;

// GANTI DENGAN PASSWORD YANG INGIN ANDA GUNAKAN UNTUK LOGIN
// password admin 1
const passwordAdminAnda1 = "12345a1";
bcrypt.hash(passwordAdminAnda1, SALT_ROUNDS, function (err, hash) {
 if (err) throw err;
 console.log("==========================================");
 console.log("SALIN DAN GUNAKAN HASH DI BAWAH INI UNTUK DATABASE:");
 console.log(hash);
 console.log("==========================================");
});

// password admin 2
const passwordAdminAnda2 = "12345a2";
bcrypt.hash(passwordAdminAnda2, SALT_ROUNDS, function (err, hash) {
  if (err) throw err;
  console.log("==========================================");
  console.log("SALIN DAN GUNAKAN HASH DI BAWAH INI UNTUK DATABASE:");
  console.log(hash);
  console.log("==========================================");
});

