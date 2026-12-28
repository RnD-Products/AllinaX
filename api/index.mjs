// Vercel function. vercel.json sends every /api/* request here.
import { handle } from '../server/handler.mjs';
export default { fetch: handle };
