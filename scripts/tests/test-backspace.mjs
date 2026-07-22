import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch({
    headless: true,
    userDataDir: '/tmp/puppeteer_test_right_' + Math.random().toString(36).substring(2) + '_' + Date.now(),
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();

  await page.setContent(`
    <!DOCTYPE html>
    <html>
    <head>
      <script type="module" src="https://unpkg.com/mathlive"></script>
    </head>
    <body>
      <math-field id="mf1">\\int^{\\placeholder{}}_{\\placeholder{}} x</math-field>
    </body>
    </html>
  `);

  await page.waitForFunction('!!document.getElementById("mf1").getValue');
  await new Promise(r => setTimeout(r, 1000));

  // Focus and move to end (after x)
  await page.evaluate(() => {
    const mf = document.getElementById('mf1');
    mf.focus();
    mf.executeCommand('moveToMathFieldEnd');
  });

  // Backspace 1: deletes 'x'. Caret is now right after integral.
  await page.keyboard.press('Backspace');

  // Inspect caret position in shadow DOM
  const caretInfo = await page.evaluate(() => {
    const mf = document.getElementById('mf1');
    const shadow = mf.shadowRoot;
    const caret = shadow.querySelector('.ML__caret, .ML__contains-caret');
    return {
      caretTag: caret ? caret.tagName : null,
      caretClass: caret ? caret.className : null,
      parentClass: caret && caret.parentElement ? caret.parentElement.className : null,
      prevClass: caret && caret.previousElementSibling ? caret.previousElementSibling.className : null,
      insideSup: caret ? !!caret.closest('.ML__sup') : false,
      insideSub: caret ? !!caret.closest('.ML__sub') : false,
    };
  });

  console.log("=== CARET POSITION AFTER DELETING X ===");
  console.log(JSON.stringify(caretInfo, null, 2));

  // Test executing moveToSuperscript command
  const testCmd = await page.evaluate(() => {
    const mf = document.getElementById('mf1');
    mf.executeCommand('moveToSuperscript');
    const caret = mf.shadowRoot.querySelector('.ML__caret, .ML__contains-caret');
    return {
      insideSup: caret ? !!caret.closest('.ML__sup') : false,
      insideSub: caret ? !!caret.closest('.ML__sub') : false,
      value: mf.value
    };
  });

  console.log("=== AFTER moveToSuperscript COMMAND ===");
  console.log(JSON.stringify(testCmd, null, 2));

  await browser.close();
})();
