import '../config/env.js';
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { emitKeypressEvents } from 'node:readline';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { connectDB, isDbReady } from '../config/db.js';

async function askHidden(question) {
  stdout.write(question);
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    throw new Error('Run this command in a terminal so the password can be entered privately.');
  }
  emitKeypressEvents(stdin);
  stdin.setRawMode(true);
  stdin.resume();
  return new Promise((resolve, reject) => {
    let value = '';
    const onKeypress = (character, key = {}) => {
      if (key.ctrl && key.name === 'c') {
        cleanup();
        reject(new Error('Admin setup cancelled.'));
      } else if (key.name === 'return' || key.name === 'enter') {
        cleanup();
        stdout.write('\n');
        resolve(value);
      } else if (key.name === 'backspace') {
        value = value.slice(0, -1);
      } else if (!key.ctrl && character) {
        value += character;
      }
    };
    const cleanup = () => {
      stdin.off('keypress', onKeypress);
      stdin.setRawMode(false);
    };
    stdin.on('keypress', onKeypress);
  });
}

const input = readline.createInterface({ input: stdin, output: stdout });
try {
  const name = (await input.question('Admin display name: ')).trim();
  const email = (await input.question('Admin email: ')).trim().toLowerCase();
  input.close();

  if (name.length < 2 || name.length > 80) throw new Error('Name must be between 2 and 80 characters.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');

  const password = await askHidden('Admin password (12–128 characters; input hidden): ');
  if (password.length < 12 || password.length > 128) throw new Error('Use a password between 12 and 128 characters.');

  await connectDB();
  if (!isDbReady()) throw new Error('Admin accounts require MongoDB. Configure MONGODB_URI and try again.');
  if (await User.exists({ email }))
    throw new Error(
      'That email already has an account. Choose another email; this command never promotes existing accounts.'
    );

  await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12), role: 'admin' });
  console.log(`Admin account created for ${email}. Sign in at /login.`);
} catch (error) {
  console.error(error.message || 'Could not create the admin account.');
  process.exitCode = 1;
} finally {
  input.close();
  const mongoose = await import('mongoose');
  if (mongoose.default.connection.readyState) await mongoose.default.disconnect();
}
