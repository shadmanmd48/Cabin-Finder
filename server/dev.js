import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });
dotenv.config();

const { default: app } = await import('./app.js');

const PORT = Number(process.env.API_PORT || 3005);

app.listen(PORT, () => {
  console.log(`SRM Faculty Finder API listening on http://localhost:${PORT}`);
});
