// Genereer een bcrypt-hash voor een nieuw wachtlijst-beheerderswachtwoord.
// Gebruik: node scripts/waitlist-admin-hash.mjs "NieuwWachtwoord"
// Zet de uitvoer daarna als WAITLIST_ADMIN_PASSWORD_HASH in je omgevingsvariabelen.
import bcrypt from 'bcryptjs';

const password = process.argv[2];
if (!password) {
  console.error('Gebruik: node scripts/waitlist-admin-hash.mjs "NieuwWachtwoord"');
  process.exit(1);
}
console.log(await bcrypt.hash(password, 12));
