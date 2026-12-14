const serverless = require('serverless-http');
const { app, dbReady } = require('../../server');

let handler;

module.exports.handler = async (event, context) => {
  await dbReady;
  if (!handler) handler = serverless(app);
  return handler(event, context);
};
