const fs = require('node:fs');
const path = require('node:path');
const {tmpdir} = require('node:os');

// Use the project's Playwright installation (or NODE_PATH in a shared runtime).
function launch(options = {}) {
  const {chromium} = require('playwright');
  const executablePath = process.env.CUBE_CHROME;
  return chromium.launch(executablePath ? {...options, executablePath} : options);
}

// Keep screenshots, test downloads and generated reports out of dist and source control.
let directory;
function artifact(name) {
  if (!directory) {
    const root = process.env.CUBE_QA_DIR || tmpdir();
    fs.mkdirSync(root, {recursive:true});
    directory = fs.mkdtempSync(path.join(root, 'cube-qa-'));
    console.log('QA artifacts:', directory);
  }
  return path.join(directory, name);
}

module.exports = {launch, artifact};
