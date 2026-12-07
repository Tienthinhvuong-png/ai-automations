'use strict';
const { bad } = require('./http');

/**
 * Cộng/trừ ví người dùng và ghi sổ giao dịch. Gọi bên trong transaction.
 * amount > 0: cộng, amount < 0: trừ. Ném lỗi nếu số dư không đủ.
 */
function walletChange(db, userId, amount, kind, ref = null, note = null) {
  const u = db.prepare('SELECT wallet FROM users WHERE id = ?').get(userId);
  if (!u) throw bad('Người dùng không tồn tại');
  const after = u.wallet + amount;
  if (after < 0) throw bad(`Số dư ví không đủ (cần ${-amount}, hiện có ${u.wallet})`);
  db.prepare('UPDATE users SET wallet = ? WHERE id = ?').run(after, userId);
  db.prepare('INSERT INTO wallet_tx (user_id, amount, balance_after, kind, ref, note) VALUES (?,?,?,?,?,?)')
    .run(userId, amount, after, kind, ref, note);
  return after;
}

module.exports = { walletChange };
