require('dotenv').config();

if (!process.env.JWT_SECRET) {
  console.error('Missing JWT_SECRET. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const app = require('./app');
const port = process.env.PORT || 3000;
app.listen(port, () => console.log('ResolveIT running on http://localhost:' + port));
