import app from './app.js';
import { connectDB } from './config/db.js';

const port = Number(process.env.PORT || 4000);

// Connect to the database first, then accept requests.
connectDB().then(() => {
  app.listen(port, '0.0.0.0', () => {
    console.log(`OnTrack Server running on http://localhost:${port}`);
  });
});
