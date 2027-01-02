import { mkdirSync } from 'fs';
import path from 'path';

import { app } from 'electron';

// NoraX keeps the userData directory used by the original Nora build
// (%APPDATA%/nora, ~/.config/nora, ~/Library/Application Support/nora) so existing
// libraries, settings, databases and logs are preserved after the rebrand.
app.setName('NoraX');
const uatUserData = process.env.NORAX_UAT_USER_DATA;
if (uatUserData) {
  const directory = path.resolve(uatUserData);
  mkdirSync(directory, { recursive: true });
  app.setPath('userData', directory);
} else {
  app.setPath('userData', path.join(app.getPath('appData'), 'nora'));
}

// This module is evaluated before the database import in main.ts. A second
// process must exit here: PGlite cannot safely open the same data directory twice.
if (!app.requestSingleInstanceLock()) {
  console.warn('Another NoraX instance is already active. Exiting before database initialization.');
  app.exit(0);
}
