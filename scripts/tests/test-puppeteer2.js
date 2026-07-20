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
      <math-field id="mf2">\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}</math-field>
      <math-field id="mf3">x^2 + \\sin(x)</math-field>
      <math-field id="mf4">2x</math-field>
      <math-field id="mf5">\\int_0^1 x^2 dx</math-field>
      <math-field id="mf6">\\ln(x)</math-field>
    </body>
    </html>
  `);

  await page.waitForFunction('!!document.getElementById("mf").getValue');
  await new Promise(r => setTimeout(r, 1000)); //(1000); // give CE time to load

  const getJSON = async (id) => {
    return await page.evaluate((id) => {
      const mf = document.getElementById(id);
      return mf.expression ? mf.expression.json : mf.getValue('math-json');
    }, id);
  };

  console.log("log_2(x):", JSON.stringify(await getJSON('mf')));
  console.log("matrix:", JSON.stringify(await getJSON('mf2')));
  console.log("x^2 + sin(x):", JSON.stringify(await getJSON('mf3')));
  console.log("2x:", JSON.stringify(await getJSON('mf4')));
  console.log("integral:", JSON.stringify(await getJSON('mf5')));
  console.log("ln(x):", JSON.stringify(await getJSON('mf6')));

  await browser.close();
})();
