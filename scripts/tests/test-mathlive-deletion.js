import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch({
    userDataDir: '/tmp/puppeteer_test_28795_' + Math.random().toString(36).substring(7),
    args: ['--no-sandbox']
  });
  const page = await browser.newPage();

  await page.setContent(`
    <!DOCTYPE html>
    <html>
    <head>
      <script type='module' src='https://unpkg.com/mathlive'></script>
    </head>
    <body>
      <math-field id='mf1'>\\log_{}</math-field>
      <math-field id='mf2'>\\mathrm{log}_{}</math-field>
      <script>
        window.getLatex1 = () => document.getElementById('mf1').value;
        window.getLatex2 = () => document.getElementById('mf2').value;
      </script>
    </body>
    </html>
  `);

  await page.waitForSelector('math-field[class*="ML__mathlive"]', { timeout: 5000 }).catch(()=>null);
  await new Promise(r => setTimeout(r, 1000));

  // Test 1: Native \log_{}. Press Backspace from outside the subscript
  await page.evaluate(() => {
    const mf = document.getElementById('mf1');
    mf.focus();
    mf.executeCommand('moveToMathFieldEnd');
    // If inside subscript, move out
    mf.executeCommand('moveCursorNext');
    mf.executeCommand('deleteBackward');
  });
  console.log('Native \\log + Backspace from outside:', await page.evaluate(() => window.getLatex1()));

  // Test 2: \\mathrm{log}_{}. Press Backspace from outside the subscript
  await page.evaluate(() => {
    const mf = document.getElementById('mf2');
    mf.focus();
    mf.executeCommand('moveToMathFieldEnd');
    mf.executeCommand('moveCursorNext');
    mf.executeCommand('deleteBackward');
  });
  console.log('\\mathrm{log} + Backspace from outside:', await page.evaluate(() => window.getLatex2()));

  // Test 3: \int_{0}^{1}. Inside empty bound backspace.
  await page.evaluate(() => {
    const mf = document.getElementById('mf1');
    mf.value = '\\int_{}^{1} x \\, dx';
    mf.focus();
    mf.executeCommand('moveToMathFieldStart');
    // move right into lower bound
    mf.executeCommand('moveCursorNext');
    // now inside empty lower bound. press backspace.
    mf.executeCommand('deleteBackward');
  });
  console.log('Native \\int empty bound inner backspace:', await page.evaluate(() => window.getLatex1()));

  await browser.close();
})();
