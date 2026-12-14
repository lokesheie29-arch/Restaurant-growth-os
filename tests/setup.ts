import { config } from 'dotenv';
import path from 'node:path';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

config({ path: path.resolve(process.cwd(), '.env.local') });
config({ path: path.resolve(process.cwd(), '.env') });
