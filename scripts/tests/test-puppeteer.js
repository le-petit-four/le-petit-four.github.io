import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();

  await page.setContent(`
    <!DOCTYPE html>
    <html>
    <head>
      <script src="https://unpkg.com/mathlive"></script>
    </head>
    <body>
      <math-field id="mf">\\log_2(x)</math-field>
      <math-field id="mf2">\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}</math-field>
      <math-field id="mf3">x^2 + \\sin(x)</math-field>
      <math-field id="mf4">2x</math-field>
    </body>
    </html>
  `);

  await page.waitForFunction('!!document.getElementById("mf").getValue');

  const getJSON = async (id) => {
    return await page.evaluate((id) => {
      const mf = document.getElementById(id);
      return mf.getValue('math-json');
    }, id);
  };

  console.log("log_2(x):", await getJSON('mf'));
  console.log("matrix:", await getJSON('mf2'));
  console.log("x^2 + sin(x):", await getJSON('mf3'));
  console.log("2x:", await getJSON('mf4'));

  await browser.close();
})();
