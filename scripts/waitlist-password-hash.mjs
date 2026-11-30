// Create a bcrypt hash for a new waitlist-account password.
// Usage: node scripts/waitlist-password-hash.mjs "NewPassword"
// Then set the output as WAITLIST_ADMIN_PASSWORD_HASH in the hosting settings.
import bcrypt from 'bcryptjs';

const password = process.argv[2];
if (!password) {
  console.error('Usage: node scripts/waitlist-password-hash.mjs "NewPassword"');
  process.exit(1);
}
console.log(await bcrypt.hash(password, 12));
