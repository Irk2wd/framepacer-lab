import './build.js';
import { serve } from './server.js';

const server = await serve(Number(process.env.PORT ?? 4173));
console.log('FramePacer Lab · http://127.0.0.1:' + server.address().port);
