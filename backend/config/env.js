import dotenv from 'dotenv';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendEnv = path.resolve(__dirname, '../.env');
const rootEnv = path.resolve(__dirname, '../../.env');

if (existsSync(backendEnv)) dotenv.config({ path: backendEnv });
else if (existsSync(rootEnv)) dotenv.config({ path: rootEnv });
else dotenv.config();
