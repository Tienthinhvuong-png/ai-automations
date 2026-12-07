'use strict';
// Sao lưu CSDL khi máy chủ đang chạy (an toàn với WAL): node server/backup.js [thư-mục-đích]
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const config = require('./config');

const dir = process.argv[2] || path.join(path.dirname(config.dbPath), 'backups');
fs.mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
const target = path.join(dir, `hongphuc-${stamp}.db`);
const db = new DatabaseSync(config.dbPath, { readOnly: true });
db.exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
db.close();
console.log('Đã sao lưu:', target, `(${(fs.statSync(target).size / 1024).toFixed(0)} KB)`);
