import crypto from 'node:crypto';

const password = process.argv[2];

if (!password) {
  console.error('Usage: npm run admin:hash -- "<password>"');
  process.exit(1);
}

if (password.length < 8 || password.length > 128) {
  console.error('Password must be between 8 and 128 characters.');
  process.exit(1);
}

const salt = crypto.randomBytes(16).toString('hex');
const derived = crypto.scryptSync(password, salt, 64).toString('hex');
console.log(`${salt}:${derived}`);
