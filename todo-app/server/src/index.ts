import { createApp } from './app';
import { config } from './config';

createApp().listen(config.port, () => {
  console.log(`todo-app server listening on http://localhost:${config.port}`);
});
