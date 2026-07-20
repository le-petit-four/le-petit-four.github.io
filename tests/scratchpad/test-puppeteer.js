import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  
  await page.setContent(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <script type="module">
        import 'https://unpkg.com/mathlive?module';
        const mf = document.querySelector('math-field');
        mf.macros = {
            ...(mf.macros || {}),
            'myint': { def: '\\\\int_{#1}^{#2}', args: 2 }
        };
        mf.inlineShortcuts = {
            ...(mf.inlineShortcuts || {}),
            'int': '\\\\myint'
        };
        window.mf = mf;
      </script>
    </head>
    <body>
      <math-field style="width: 100%; padding: 8px; border: 1px solid black;"></math-field>
    </body>
    </html>
  `, { waitUntil: 'networkidle0' });

  // Wait for Mathlive to initialize
  await new Promise(r => setTimeout(r, 1000));

  // Type 'int'
  await page.focus('math-field');
  await page.keyboard.type('int');
  
  // Wait a bit
  await new Promise(r => setTimeout(r, 500));

  // Get the value
  const value = await page.evaluate(() => window.mf.value);
  console.log("Value after typing int:", value);
  
  // Press backspace
  await page.keyboard.press('Backspace');
  await new Promise(r => setTimeout(r, 500));
  
  const value2 = await page.evaluate(() => window.mf.value);
  console.log("Value after backspace:", value2);

  await browser.close();
})();
