import { createApp } from './app';
import { getBundle } from './bundle';

const port = Number(process.env.PORT || 4747);
createApp().listen(port, '127.0.0.1', () => {
  console.log(`Feem Studio → http://127.0.0.1:${port}`);
  getBundle().catch(e => console.error('bundle failed', e)); // warm up so the first render starts fast
});
