import routesContract from '../packages/contracts/routes.json' with { type: 'json' };
import { createApp, listRegisteredRoutes } from '../apps/api/src/app.js';

function main() {
  const app = createApp();
  const registered = listRegisteredRoutes(app);

  if (registered.length !== routesContract.length) {
    console.error(
      `Contract mismatch: registered ${registered.length} routes, expected ${routesContract.length}`
    );
    process.exit(1);
  }

  for (let i = 0; i < routesContract.length; i++) {
    const exp = routesContract[i];
    const act = registered[i];
    if (act.method !== exp.method || act.path !== exp.path) {
      console.error(
        `Route #${exp.num} mismatch: expected ${exp.method} ${exp.path}, got ${act.method} ${act.path}`
      );
      process.exit(1);
    }
  }

  console.log(`contract-check: OK (${registered.length} routes match routes.json)`);
}

main();
