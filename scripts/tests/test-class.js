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
      <math-field id="mf1">\\class{integral}{\\int_{0}^{1} x \\, dx}</math-field>
      <script>
        const mf = document.getElementById('mf1');
        window.getLatex = () => mf.value;
      </script>
    </body>
    </html>
  `);

  await page.waitForSelector('math-field[class*="ML__mathlive"]', { timeout: 5000 }).catch(()=>null);
  await new Promise(r => setTimeout(r, 1000));

  // click inside and delete \int
  await page.evaluate(() => {
    const mf = document.getElementById('mf1');
    mf.focus();
    // Move to the \int
    mf.executeCommand('moveToMathFieldStart');
    mf.executeCommand('moveCursorNext'); // might select \int or move past it
    mf.executeCommand('deleteBackward');
  });

  const latex = await page.evaluate(() => window.getLatex());
  console.log("LaTeX after deleteBackward at start:", latex);

  await browser.close();
})();
