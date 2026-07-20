import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();

  await page.setContent(`
    <!DOCTYPE html>
    <html>
    <head>
      <script type="module" src="https://unpkg.com/mathlive"></script>
    </head>
    <body>
      <math-field id="mf1"></math-field>
      <script>
        const mf = document.getElementById('mf1');
        mf.inlineShortcuts = {
            'log': '\\\\mathrm{log}',
        };
      </script>
    </body>
    </html>
  `);

  await page.waitForSelector('math-field[class*="ML__mathlive"]', { timeout: 5000 }).catch(()=>null);
  await new Promise(r => setTimeout(r, 1000));

  async function typeAndGet(text) {
      await page.evaluate(() => {
          const mf = document.getElementById('mf1');
          mf.value = '';
          mf.focus();
      });
      for (const char of text) {
          if (char === '_') {
              await page.keyboard.press('_');
          } else if (char === '(') {
              await page.keyboard.press('(');
          } else if (char === ')') {
              await page.keyboard.press(')');
          } else {
              await page.keyboard.press(char);
          }
      }
      return await page.evaluate(() => document.getElementById('mf1').value);
  }

  console.log("log x =>", await typeAndGet("log x"));
  console.log("log_10 x =>", await typeAndGet("log_10 x"));
  console.log("log(x) =>", await typeAndGet("log(x)"));
  console.log("log_10(x) =>", await typeAndGet("log_10(x)"));
  console.log("Log x =>", await typeAndGet("Log x"));

  await browser.close();
})();
