import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();

  await page.setContent(`
    <!DOCTYPE html>
    <html>
    <head>
      <script src="https://unpkg.com/@cortex-js/compute-engine"></script>
      <script src="https://unpkg.com/mathlive"></script>
    </head>
    <body>
      <math-field id="mf">\\log_2(x)</math-field>
      <script>
        const mf = document.getElementById('mf');
        mf.smartMode = true;
        mf.smartFence = true;
        window.MathfieldElement.computeEngine = new window.ComputeEngine.ComputeEngine();
      </script>
    </body>
    </html>
  `);

  await page.waitForFunction('!!document.getElementById("mf").getValue');
  await new Promise(r => setTimeout(r, 500));

  // Focus and press right arrow to go to the end, then left to enter the base
  await page.evaluate(() => {
    const mf = document.getElementById('mf');
    mf.focus();
  });

  await page.keyboard.press('ArrowRight'); // End of field
  await page.keyboard.press('ArrowLeft'); // Inside (x)
  await page.keyboard.press('ArrowLeft'); // Before (x)
  await page.keyboard.press('ArrowLeft'); // Inside base '2'

  let val1 = await page.evaluate(() => document.getElementById('mf').value);
  console.log("Initial:", val1);

  await page.keyboard.press('Backspace');

  let val2 = await page.evaluate(() => document.getElementById('mf').value);
  console.log("After 1 Backspace:", val2);

  await page.keyboard.press('Backspace');

  let val3 = await page.evaluate(() => document.getElementById('mf').value);
  console.log("After 2 Backspaces:", val3);

  await browser.close();
})();
