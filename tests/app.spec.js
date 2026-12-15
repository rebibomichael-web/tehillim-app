const { test, expect } = require('@playwright/test');
const fs = require('fs');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.removeItem('thl-splash');
  });
  await page.reload();
  const splash = page.locator('#splash');
  if (await splash.isVisible()) await splash.click();
});

test('splash shows the graveside title, then the form', async ({ page }) => {
  await page.evaluate(() => sessionStorage.removeItem('thl-splash'));
  await page.goto('/');
  const splash = page.locator('#splash');
  await expect(splash).toBeVisible();
  await expect(splash.locator('.splash-he')).toHaveText('תהילים לאמירה על יד הקבר');
  await expect(splash.locator('.splash-en')).toHaveText('Tehillim to Say at the Graveside');
  await expect(splash.locator('.splash-ded')).toHaveText('הוקדש לעילוי נשמת הרב דוד יעיש בן אסתר');
  await expect(page.locator('.cover .ded')).toHaveCount(0);
  await splash.click();
  await expect(splash).toHaveCount(0);
  await page.locator('#name').fill('דוד');
  await expect(page.locator('#name')).toHaveValue('דוד');
  await expect(page.locator('#name')).toBeFocused();
});

test('splash shows once per fresh session, including after a reload', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL' });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('#splash')).toBeVisible();
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 4000 });
  await expect(page.locator('#name')).toBeVisible();
  await page.reload();
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('#name')).toBeVisible();
  await context.close();
});

test('splash shows once when a new service worker takes control', async ({ browser }) => {
  test.setTimeout(30000);
  const swPath = require('path').join(__dirname, '..', 'sw.js');
  const original = fs.readFileSync(swPath, 'utf8');
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL' });
  const page = await context.newPage();
  await page.addInitScript(() => {
    sessionStorage.setItem('thl-boots', String(Number(sessionStorage.getItem('thl-boots') || '0') + 1));
  });
  try {
    await page.goto('/');
    await page.locator('#splash').click();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise((resolve) => {
          navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
        });
      }
    });
    fs.writeFileSync(swPath, original.replace(/var CACHE = '[^']+';/, "var CACHE = 'tehillim-v31-update-test';"));
    await page.evaluate(() => {
      sessionStorage.removeItem('thl-splash');
      sessionStorage.setItem('thl-boots', '0');
    });
    await page.goto('/?open=2');
    await expect(page.locator('#splash')).toBeVisible();
    await expect(page.locator('#splash')).toHaveCount(0, { timeout: 4000 });
    await expect(page.locator('#name')).toBeVisible();
    await page.waitForTimeout(2500);
    const boots = await page.evaluate(() => sessionStorage.getItem('thl-boots'));
    expect(boots).toBe('1');
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(page.locator('#name')).toBeVisible();
  } finally {
    fs.writeFileSync(swPath, original);
    await context.close();
  }
});

test('opens in Hebrew, right to left', async ({ page }) => {
  await expect(page.locator('html')).toHaveAttribute('lang', 'he');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('#s1')).toBeVisible();
  await expect(page.locator('#s1 .ttl .he')).toHaveText('לְעִלּוּי נִשְׁמַת');
  await expect(page.locator('#s1 .ttl .gloss')).toHaveText('In Memory Of');
  await expect(page.locator('#name')).toHaveAttribute('placeholder', 'דָּוִד יָעִישׁ');
  for (const id of ['name', 'title', 'father', 'mother']) {
    const field = page.locator('#' + id);
    await expect(field).toHaveAttribute('type', 'text');
    await expect(field).not.toHaveAttribute('lang');
    await expect(field).not.toHaveAttribute('inputmode');
    await expect(field).not.toHaveAttribute('autocomplete');
    await expect(field).not.toHaveAttribute('autocorrect');
    await expect(field).not.toHaveAttribute('autocapitalize');
  }
  await expect(page.locator('#s1 .en')).toHaveCount(0);
  await expect(page.locator('#title')).toBeVisible();
  await expect(page.locator('label[for="title"] .gloss')).toHaveText('Title (optional, e.g. HaRav)');
  await expect(page.locator('#father')).toBeHidden();
  await expect(page.locator('#mother')).toBeHidden();
  await expect(page.locator('#name-lab .he')).toHaveText('שם הנפטר');
  await expect(page.locator('#name-lab .gloss')).toHaveText("Deceased's Name");
  await expect(page.locator('.opt.sel')).toHaveCount(0);
  await expect(page.locator('.base .lab .he')).toHaveText('שם בלבד');
  await expect(page.locator('.base .lab .gloss')).toHaveText('Name Only');
  await expect(page.locator('.base')).toHaveJSProperty('tagName', 'DIV');
  await expect(page.locator('.opt[data-k="father"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#ver-lab .he')).toHaveText('תפילה ותהילים: בחרו נוסח');
  await expect(page.locator('#ver-lab .gloss')).toHaveText('Prayers and Tehillim: choose a version');
  await expect(page.locator('#next1 .gloss')).toHaveText('Begin Tehillim');
  await expect(page.locator('#gender button[data-g="m"] .gloss')).toHaveText('Male');
  await expect(page.locator('#gender button[data-g="f"] .gloss')).toHaveText('Female');
  await expect(page.locator('.base .cue .he')).toHaveText('0 פרקים · ~8 דקות');
  await expect(page.locator('.base .cue .gloss')).toHaveText('0 sections · ~8 min');
  await expect(page.locator('.opt[data-k="father"] .cue .he')).toHaveText('0 פרקים · ~8 דקות');
  await expect(page.locator('.opt[data-k="mother"] .cue .he')).toHaveText('0 פרקים · ~8 דקות');
  await expect(page.locator('.opt[data-k="both"] .cue .he')).toHaveText('0 פרקים · ~8 דקות');
  await expect(page.locator('.opt[data-k="both"] .cue .gloss')).toHaveText('0 sections · ~8 min');
  await expect(page.locator('.opt[data-k="father"]')).toBeEnabled();
  await expect(page.locator('.opt[data-k="mother"]')).toBeEnabled();
  await expect(page.locator('.opt[data-k="both"]')).toBeEnabled();
  await page.locator('.opt[data-k="mother"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.opt[data-k="mother"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.opt[data-k="father"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#mother')).toBeVisible();
  await page.locator('.opt[data-k="mother"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.opt[data-k="mother"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#mother')).toBeHidden();
  await expect(page.locator('#spell')).toBeHidden();
  await page.getByRole('button', { name: 'נְקֵבָה' }).click();
  await expect(page.locator('#name-lab .he')).toHaveText('שם הנפטרת');
  await expect(page.locator('#name-lab .gloss')).toHaveText("Deceased's Name");
  await page.getByRole('button', { name: 'זָכָר' }).click();
  await expect(page.locator('#name-lab .he')).toHaveText('שם הנפטר');
});

test('explains the parent-name choice', async ({ page }) => {
  const info = page.locator('#info');
  const box = await info.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await expect(info).toHaveAttribute('aria-label', 'הסבר: שם האב או שם האם');
  await expect(page.locator('#info-pop')).toBeHidden();

  await info.click();
  await expect(page.locator('#info-pop')).toBeVisible();
  await expect(page.locator('#info')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#info-title')).toHaveText('שם האב או שם האם?');
  await expect(page.locator('.info-he p').nth(0)).toHaveText('אשכנזים: שם האב. לפי גשר החיים (ח״א פרק ל״א), אשכנזים מזכירים את הנפטר בשם אביו.');
  await expect(page.locator('.info-he p').nth(1)).toHaveText('ספרדים: שם האם. ספרדים מזכירים בשם אמו, על פי הזוהר (כף החיים או״ח רפ״ד:ל״ז).');
  await expect(page.locator('.info-he p').nth(2)).toHaveText('שני ההורים: יש קהילות המזכירות את שניהם (בצל החכמה ח״ג צ״א).');
  await expect(page.locator('.info-he .info-sum')).toHaveText('לפרק קי״ט עצמו, גשר החיים מביא רק את אותיות שם הנפטר ואותיות נשמה. לכן כל אפשרות כאן כשרה; נהגו כמנהג משפחתכם.');
  await expect(page.locator('.info-en h2')).toHaveText("Father's or mother's name?");
  await expect(page.locator('.info-en p').nth(0)).toHaveText("Ashkenazim: father's name. Gesher HaChaim (I:31) says Ashkenazim name the deceased with the father's name.");
  await expect(page.locator('.info-en p').nth(1)).toHaveText("Sephardim: mother's name. Sephardim use the mother's name, based on the Zohar (Kaf HaChaim 284:37).");
  await expect(page.locator('.info-en p').nth(2)).toHaveText('Both parents: some communities name both (Betzel HaChochma III:91).');
  await expect(page.locator('.info-en .info-sum')).toHaveText("For Psalm 119 itself, Gesher HaChaim lists only the letters of the name and נשמה. So any option here is fine; follow your family's custom.");

  await page.keyboard.press('Escape');
  await expect(page.locator('#info-pop')).toBeHidden();
  await expect(page.locator('#info')).toHaveAttribute('aria-expanded', 'false');

  await info.click();
  await page.locator('#info-x').click();
  await expect(page.locator('#info-pop')).toBeHidden();

  await info.click();
  await page.locator('#info-pop').click({ position: { x: 8, y: 8 } });
  await expect(page.locator('#info-pop')).toBeHidden();
});

test('hints when בן or בת is its own word', async ({ page }) => {
  await expect(page.locator('#h-name')).toBeHidden();
  await page.locator('#name').fill('דוד בן יוסף');
  await expect(page.locator('#h-name')).toBeVisible();
  await expect(page.locator('#h-name .he')).toHaveText('רק שם הנפטר/ת, בלי בן/בת ושם ההורה. שם ההורה מתווסף למטה.');
  await expect(page.locator('#h-name .gloss')).toHaveText("Enter only the deceased's own name, without ben/bat or the parent's name. You can add the parent below.");
  await expect(page.locator('#name')).not.toHaveClass(/bad/);

  await page.locator('#name').fill('בנימין');
  await expect(page.locator('#h-name')).toBeHidden();
  await page.locator('#name').fill('בתיה');
  await expect(page.locator('#h-name')).toBeHidden();

  const compounds = ['בן ציון', 'בןציון', 'בן-ציון', 'בן־ציון', 'בֶּן צִיּוֹן', 'בן עמי', 'בן אבי', 'בן שמואל', 'בן חיים', 'בן שחר', 'בן משה', 'בת שבע', 'בת ציון', 'בת אל', 'בת עמי', 'בת חן', 'בת יה'];
  for (const name of compounds) {
    await page.locator('#name').fill(name);
    await expect(page.locator('#h-name'), name).toBeHidden();
  }
  await page.locator('#name').fill('בן ציון בן יעקב');
  await expect(page.locator('#h-name')).toBeVisible();
  await page.locator('#name').fill('בֵּן');
  await expect(page.locator('#h-name')).toBeVisible();
  await page.locator('#name').fill('דוד');
  await expect(page.locator('#h-name')).toBeHidden();

  await page.locator('.opt[data-k="father"]').click();
  await page.locator('#father').fill('בן ציון');
  await expect(page.locator('#h-father')).toBeHidden();
  await page.locator('#father').fill('בן ציון בן יעקב');
  await expect(page.locator('#h-father')).toBeVisible();
  await page.locator('#father').fill('בן');
  await expect(page.locator('#h-father')).toBeVisible();
  await expect(page.locator('#h-father .he')).toHaveText('רק שם ההורה, בלי בן/בת');
  await expect(page.locator('#h-father .gloss')).toHaveText("Parent's name only, without ben/bat");
  await page.locator('#father').fill('יוסף');
  await expect(page.locator('#h-father')).toBeHidden();
});

test('requires a Hebrew name and a gender', async ({ page }) => {
  await page.locator('#next1').click();
  await expect(page.locator('#e-name .he')).toHaveText('נא למלא את השם');
  await expect(page.locator('#e-name .gloss')).toHaveText('Please enter the name');
  await expect(page.locator('#e-gender .he')).toHaveText('נא לבחור זכר או נקבה');
  await expect(page.locator('#e-gender .gloss')).toHaveText('Please choose Male or Female');
  await expect(page.locator('#e-next .he')).toHaveText('נא למלא את השם');
  await expect(page.locator('#s3')).toBeHidden();

  await page.locator('#name').fill('David');
  await expect(page.locator('#e-name .he')).toHaveText('אותיות עבריות בלבד');
  await expect(page.locator('#e-name .gloss')).toHaveText('Hebrew letters only');
});

test('keeps the same name field while typing', async ({ page }) => {
  await page.locator('#name').evaluate((el) => { el.dataset.same = '1'; });
  await page.locator('#name').pressSequentially('דוד');
  await expect(page.locator('#name')).toHaveValue('דוד');
  const stable = await page.locator('#name').evaluate((el) => el.dataset.same === '1' && document.activeElement === el);
  expect(stable).toBe(true);
});

test('a keyboard resize leaves the focused name field where it is', async ({ page }) => {
  const before = await page.locator('#name').evaluate((el) => {
    el.focus();
    return { parent: el.parentElement.className, top: el.getBoundingClientRect().top };
  });
  await page.setViewportSize({ width: 390, height: 420 });
  await page.evaluate(() => {
    window.dispatchEvent(new Event('resize'));
    if (window.visualViewport) window.visualViewport.dispatchEvent(new Event('resize'));
  });
  const after = await page.evaluate(() => {
    const el = document.getElementById('name');
    return {
      active: document.activeElement && document.activeElement.id,
      parent: el.parentElement.className,
      top: el.getBoundingClientRect().top
    };
  });
  expect(after.active).toBe('name');
  expect(after.parent).toBe(before.parent);
  expect(Math.abs(after.top - before.top)).toBeLessThan(2);
  await page.keyboard.press('Escape');
  await expect(page.locator('#name')).toBeFocused();
});

test('the on-screen Hebrew keyboard types into the name', async ({ page }) => {
  const key = page.locator('.hebkey[data-for="name"]');
  await expect(key).toHaveAttribute('aria-label', 'מקלדת עברית / Hebrew keyboard');
  await key.click();
  await expect(page.locator('#hkb')).toBeVisible();
  await expect(page.locator('#hkb [data-k]')).toHaveCount(30);
  await page.locator('#hkb [data-k="ד"]').click();
  await page.locator('#hkb [data-k="ו"]').click();
  await expect(page.locator('#name')).toHaveValue('דו');
  await expect(page.locator('#name')).toHaveAttribute('inputmode', 'none');
  await page.locator('#hkb [data-k="back"]').click();
  await expect(page.locator('#name')).toHaveValue('ד');
  await page.locator('#hkb [data-k="done"]').click();
  await expect(page.locator('#hkb')).toBeHidden();
  await expect(page.locator('#name')).not.toHaveAttribute('inputmode');
  await expect(page.locator('#name')).not.toHaveAttribute('readonly');
});

test('on-screen letters do not wake the system keyboard', async ({ page }) => {
  for (const id of ['name', 'title']) {
    await page.locator('.hebkey[data-for="' + id + '"]').click();
    await expect(page.locator('#' + id)).toHaveAttribute('inputmode', 'none');
    await expect(page.locator('#' + id)).toHaveAttribute('readonly', 'readonly');
    await expect(page.locator('#' + id)).toHaveClass(/hkb-on/);
  }
  await page.locator('#name').evaluate((el) => {
    el._f = 0;
    el._b = 0;
    el.addEventListener('focus', () => { el._f++; });
    el.addEventListener('blur', () => { el._b++; });
  });
  await page.locator('.hebkey[data-for="name"]').click();
  await page.locator('#hkb [data-k="ד"]').click();
  await page.locator('#hkb [data-k="ץ"]').click();
  const cycle = await page.locator('#name').evaluate((el) => ({ f: el._f, b: el._b, active: document.activeElement && document.activeElement.id, val: el.value }));
  expect(cycle.f).toBe(0);
  expect(cycle.b).toBe(0);
  expect(cycle.active).not.toBe('name');
  expect(cycle.val).toBe('דץ');
  await page.locator('#hkb [data-k="done"]').click();
  await expect(page.locator('#name')).not.toHaveAttribute('inputmode');
});

test('builds the booklet after typing both names on the Hebrew keyboard', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.locator('.hebkey[data-for="name"]').click();
  for (const ch of ['ד', 'ו', 'ד', 'ץ']) await page.locator('#hkb [data-k="' + ch + '"]').click();
  await page.locator('#name').focus();
  await page.evaluate(() => document.querySelector('.opt[data-k="father"]').click());
  await expect(page.locator('#father')).toBeVisible();
  await page.getByRole('button', { name: 'זָכָר' }).click();
  await page.locator('.hebkey[data-for="father"]').click();
  for (const ch of ['י', 'ו', 'ס', 'ף']) await page.locator('#hkb [data-k="' + ch + '"]').click();
  await expect(page.locator('#hkb')).toBeVisible();
  await page.locator('#next1').click();
  await expect(page.locator('#s3')).toBeVisible();
  await expect(page.locator('#hkb')).toBeHidden();
  await expect(page.locator('.cover .big')).toContainText('דודץ');
  await expect(page.locator('.cover .big')).toContainText('יוסף');
  expect(errors).toEqual([]);
});

test('a missing gender scrolls into view on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 520 });
  await page.locator('#name').fill('דוד');
  await page.locator('#next1').scrollIntoViewIfNeeded();
  await page.locator('#next1').click();
  await expect(page.locator('#e-gender .he')).toHaveText('נא לבחור זכר או נקבה');
  await expect(page.locator('#e-gender .gloss')).toHaveText('Please choose Male or Female');
  await expect(page.locator('#e-next .he')).toHaveText('נא לבחור זכר או נקבה');
  await expect(page.locator('#e-next .gloss')).toHaveText('Please choose Male or Female');
  await expect(page.locator('#gender')).toHaveClass(/bad/);
  await expect.poll(async () => page.locator('#gender').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= window.innerHeight;
  })).toBe(true);
  await expect(page.locator('#s3')).toBeHidden();
});

test('tapping outside the Hebrew keyboard closes it', async ({ page }) => {
  await page.locator('.hebkey[data-for="name"]').click();
  await expect(page.locator('#hkb')).toBeVisible();
  await page.locator('#s1 .ttl').click();
  await expect(page.locator('#hkb')).toBeHidden();
});

test('spells a name with final letters folded, nikud ignored', async ({ page }) => {
  const folded = await page.evaluate(() => window.__thl.letters('ךםןףץ'));
  expect(folded).toEqual(['כ', 'מ', 'נ', 'פ', 'צ']);
  const bila = await page.evaluate(() => window.__thl.letters('בֵּילָא בְּרָכָה'));
  expect(bila).toEqual(['ב', 'י', 'ל', 'א', 'ב', 'ר', 'כ', 'ה']);
  const empty = await page.evaluate(() => window.__thl.valid('', true));
  expect(empty).toBe('שדה חובה');
});

test('builds the masculine booklet, title excluded from the spelling', async ({ page }) => {
  await page.locator('#title').fill('הָרַב');
  await page.locator('#name').fill('דָּוִד יָעִישׁ');
  await page.getByRole('button', { name: 'זָכָר' }).click();
  await expect(page.locator('#name-lab .he')).toHaveText('שם הנפטר');
  await expect(page.locator('.base .cue .he')).toHaveText('7 פרקים · ~15 דקות');
  await expect(page.locator('.opt[data-k="father"] .cue .he')).toHaveText('7 פרקים · ~15 דקות');
  await expect(page.locator('.opt[data-k="mother"] .cue .he')).toHaveText('7 פרקים · ~15 דקות');
  await expect(page.locator('.opt[data-k="both"] .cue .he')).toHaveText('7 פרקים · ~15 דקות');
  await page.locator('.opt[data-k="both"]').click();
  await expect(page.locator('#father')).toBeVisible();
  await expect(page.locator('#mother')).toBeVisible();
  await page.locator('#father').fill('יוֹסֵף');
  await page.locator('#mother').fill('אֶסְתֵּר');

  await expect(page.locator('.base .lab .he')).toHaveText('שם בלבד: הָרַב דָּוִד יָעִישׁ');
  await expect(page.locator('.base .lab .gloss')).toHaveText('Name Only: הָרַב דָּוִד יָעִישׁ');
  await expect(page.locator('.opt[data-k="father"] .lab .he')).toHaveText('+ שם האב');
  await expect(page.locator('.opt[data-k="mother"] .lab .he')).toHaveText('+ שם האם');
  await expect(page.locator('.opt[data-k="both"] .lab .he')).toHaveText('+ שני ההורים');
  await expect(page.locator('.base .cue .he')).toHaveText('7 פרקים · ~15 דקות');
  await expect(page.locator('.opt[data-k="father"] .cue .he')).toHaveText('11 פרקים · ~18 דקות');
  await expect(page.locator('.opt[data-k="mother"] .cue .he')).toHaveText('11 פרקים · ~18 דקות');
  await expect(page.locator('.opt[data-k="both"] .cue .he')).toHaveText('15 פרקים · ~22 דקות');
  const cueStyle = await page.locator('.opt[data-k="both"] .cue .he').evaluate((el) => {
    const cs = getComputedStyle(el);
    const rgb = cs.color.match(/\d+/g).map(Number);
    const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const L = 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
    const rowEl = el.closest('.opt');
    const lab = rowEl.querySelector('.lab .he').getBoundingClientRect();
    const gloss = rowEl.querySelector('.lab .gloss').getBoundingClientRect();
    const cue = el.getBoundingClientRect();
    const row = rowEl.getBoundingClientRect();
    const labMid = lab.top + lab.height / 2;
    const cueMid = cue.top + cue.height / 2;
    return {
      size: parseFloat(cs.fontSize),
      contrast: 1.05 / (L + 0.05),
      labelOneLine: lab.height < 36,
      glossBelow: gloss.top >= lab.bottom - 3,
      inside: cue.left >= row.left - 1 && cue.right <= row.right + 1,
      sameLine: Math.abs(labMid - cueMid) < 12,
      pageOverflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1
    };
  });
  expect(cueStyle.size).toBeGreaterThanOrEqual(16);
  expect(cueStyle.contrast).toBeGreaterThanOrEqual(4.5);
  expect(cueStyle.labelOneLine).toBe(true);
  expect(cueStyle.glossBelow).toBe(true);
  expect(cueStyle.inside).toBe(true);
  expect(cueStyle.sameLine).toBe(true);
  expect(cueStyle.pageOverflow).toBe(true);
  await expect(page.locator('.fsbar')).toBeHidden();
  const cue = page.locator('.opt[data-k="both"] .cue .he');
  await cue.scrollIntoViewIfNeeded();
  const cueClear = await cue.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const node = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return node === el || !!(node && el.contains(node));
  });
  expect(cueClear).toBe(true);
  await expect(page.locator('.opt')).toHaveCount(3);
  await expect(page.locator('.base')).toHaveCount(1);
  await expect(page.locator('.opt', { hasText: 'דָּוִד' })).toHaveCount(0);

  const selectedBg = await page.locator('.opt.sel').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(selectedBg).toBe('rgb(255, 255, 255)');

  await page.locator('.opt[data-k="father"]').click();
  await expect(page.locator('#spell')).toHaveText('דָּוִד יָעִישׁ בֶּן יוֹסֵף');
  await expect(page.locator('#spell')).toHaveCount(1);
  await page.locator('#next1').click();

  await expect(page.locator('#s3')).toBeVisible();
  await expect(page.locator('.cover .lil')).toHaveText('לְעִלּוּי נִשְׁמַת');
  await expect(page.locator('.cover .big')).toHaveText('הָרַב דָּוִד יָעִישׁ בֶּן יוֹסֵף');
  await expect(page.locator('.cover .ded')).toHaveText('הוקדש לעילוי נשמת הרב דוד יעיש בן אסתר');
  await expect(page.locator('.cover .ded')).toBeHidden();
  await expect(page.locator('.seq')).toHaveText('ד ו ד י ע י ש י ו ס פ');
  await expect(page.locator('.cover .big')).toContainText('בֶּן');
  await expect(page.locator('#book')).toContainText('שֶׁהָלַךְ לְעוֹלָמוֹ');
  await expect(page.locator('#book')).toContainText('תִּשְׁכַּב בְּשָׁלוֹם');
  await expect(page.locator('#book')).toContainText('וּזְכוּתוֹ');
  await expect(page.locator('#book')).toContainText('אֶסְתֵּר');
  await expect(page.locator('.ltr')).toHaveCount(15);
  await expect(page).toHaveTitle('תהילים — הָרַב דָּוִד יָעִישׁ בֶּן יוֹסֵף');

  const jumpCount = await page.locator('#jump option').count();
  expect(jumpCount).toBeGreaterThan(2);
});

test('follows the graveside order, with Kaddish only when the minyan switch is on', async ({ page }) => {
  async function headings() {
    return page.locator('#book h1').evaluateAll((els) => els.map((el) => el.childNodes[0].textContent.trim()));
  }
  await page.locator('#name').fill('דוד');
  await page.getByRole('button', { name: 'זָכָר' }).click();
  await page.locator('#next1').click();
  await expect(page.locator('#s3')).toBeVisible();
  const off = await headings();
  expect(off.map((t) => t[0])).toEqual(['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ט']);
  expect(off[1]).toContain('עַל הַמַּצֵּבָה');
  expect(off[2]).toContain('הֲנָחַת אֶבֶן');
  expect(off[3]).toContain('תְּהִלִּים');
  expect(off[7]).toContain('לפני היציאה');
  const book = page.locator('#book');
  await expect(book).toContainText('Some have the custom to wash their hands before entering the cemetery (no bracha).');
  await expect(book).toContainText('The stone may be placed now or just before leaving.');
  await expect(book).toContainText('תִּשְׁכַּב בְּשָׁלוֹם');
  await expect(book).not.toContainText('תִּשְׁכְּבִי');
  await expect(book).not.toContainText('קַדִּישׁ יָתוֹם');
  await expect(book).toContainText('לפני היציאה נוהגים לתלוש מעט עשב');
  await expect(book).toContainText('לאחר היציאה מתחום בית העלמין, נוטלים ידיים.');
  const plain = await book.innerText();
  const monument = plain.indexOf('עַל הַמַּצֵּבָה');
  const stone = plain.indexOf('הֲנָחַת אֶבֶן');
  expect(plain.slice(monument, stone)).not.toContain('תִּשְׁכַּב');
  expect(plain.indexOf('אֵל מָלֵא')).toBeLessThan(plain.indexOf('תִּשְׁכַּב'));

  await page.locator('#minyan-book').click();
  await expect(page.locator('#minyan-book')).toHaveAttribute('aria-pressed', 'true');
  const on = await headings();
  expect(on.map((t) => t[0])).toEqual(['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט']);
  await expect(book).toContainText('יִתְגַּדַּל וְיִתְקַדַּשׁ שְׁמֵהּ רַבָּא');
  await expect(book).toContainText('יְהֵא שְׁמֵהּ רַבָּא מְבָרַךְ לְעָלַם וּלְעָלְמֵי עָלְמַיָּא');
  await expect(book).toContainText('אָמֵן');

  await page.reload();
  await expect(page.locator('#minyan')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#name').fill('שרה');
  await page.getByRole('button', { name: 'נְקֵבָה' }).click();
  await page.locator('#next1').click();
  await expect(book).toContainText('תִּשְׁכְּבִי בְּשָׁלוֹם');
  await expect(book).toContainText('מְנוּחָתָהּ');
  await expect(book).toContainText('קַדִּישׁ יָתוֹם');
  await page.locator('#minyan-book').click();
  await expect(book).not.toContainText('קַדִּישׁ יָתוֹם');
  await expect(book).toContainText('תִּשְׁכְּבִי בְּשָׁלוֹם');
});

test('saves two people and opens each booklet again', async ({ page }) => {
  async function make(name, gender, label, parent) {
    await page.locator('#name').fill(name);
    await page.getByRole('button', { name: gender }).click();
    if (parent) {
      await page.locator('.opt[data-k="father"]').click();
      await page.locator('#father').fill(parent);
    }
    await page.locator('#next1').click();
    await expect(page.locator('#s3')).toBeVisible();
    await page.locator('#save-person').click();
    await expect(page.locator('#ask-input')).toBeVisible();
    await expect(page.locator('#ask-input')).toHaveValue(name);
    await page.locator('#ask-input').fill(label);
    await page.locator('#ask-ok').click();
    await expect(page.locator('#save-person .he')).toHaveText('✓ נשמר');
    await page.locator('#edit').click();
    await expect(page.locator('#s1')).toBeVisible();
  }
  await expect(page.locator('#saved')).toBeHidden();
  await page.locator('#marks').click();
  await expect(page.locator('#marks-empty')).toBeVisible();
  await expect(page.locator('#marks-empty')).toContainText('Make a booklet, then tap Save.');
  await page.locator('#marks-x').click();
  await make('דוד', 'זָכָר', 'אבא', 'יוסף');
  await page.locator('#minyan').click();
  await make('שרה', 'נְקֵבָה', 'אמא');
  await expect(page.locator('#saved .saved-open')).toHaveCount(2);
  await expect(page.locator('#saved .saved-label').first()).toHaveText('אמא');
  await expect(page.locator('#saved .saved-name').first()).toHaveText('שרה');
  await page.reload();
  await expect(page.locator('#saved .saved-label')).toHaveText(['אמא', 'אבא']);
  await page.locator('#saved .saved-open', { hasText: 'אבא' }).click();
  await expect(page.locator('#s3')).toBeVisible();
  await expect(page.locator('#book')).toContainText('תִּשְׁכַּב בְּשָׁלוֹם');
  await expect(page.locator('#book')).toContainText('יוסף');
  await expect(page.locator('#book')).not.toContainText('קַדִּישׁ יָתוֹם');
  await page.locator('#edit').click();
  await page.locator('#saved .saved-open', { hasText: 'אמא' }).click();
  await expect(page.locator('#book')).toContainText('תִּשְׁכְּבִי בְּשָׁלוֹם');
  await expect(page.locator('#book')).toContainText('קַדִּישׁ יָתוֹם');
  await page.locator('#marks').click();
  await expect(page.locator('#marks-list .saved-label')).toHaveText(['אמא', 'אבא']);
  await page.locator('#marks-list .saved-row', { hasText: 'אבא' }).locator('.saved-x').click();
  await expect(page.locator('#ask-text')).toContainText('Remove אבא?');
  await page.locator('#ask-ok').click();
  await expect(page.locator('#marks-list .saved-label')).toHaveText(['אמא']);
  await page.locator('#marks-x').click();
  await expect(page.locator('#save-person .he')).toHaveText('✓ נשמר');
  await page.locator('#save-person').click();
  await expect(page.locator('#ask')).toBeHidden();
  await page.locator('#edit').click();
  await expect(page.locator('#saved .saved-label')).toHaveText(['אמא']);
});

test('uses feminine grammar and repeats a letter that appears twice', async ({ page }) => {
  await page.locator('#name').fill('בֵּילָא בְּרָכָה');
  await page.getByRole('button', { name: 'נְקֵבָה' }).click();
  await expect(page.locator('#name-lab .he')).toHaveText('שם הנפטרת');
  await expect(page.locator('.base .cue .he')).toHaveText('8 פרקים · ~16 דקות');
  await expect(page.locator('.opt[data-k="mother"] .cue .he')).toHaveText('8 פרקים · ~16 דקות');
  await expect(page.locator('.opt[data-k="both"] .cue .he')).toHaveText('8 פרקים · ~16 דקות');
  await page.locator('#next1').click();

  await expect(page.locator('.seq')).toHaveText('ב י ל א ב ר כ ה');
  const bets = await page.locator('.ltr', { hasText: /^ב$/ }).count();
  expect(bets).toBe(2);
  await expect(page.locator('#book')).toContainText('שֶׁהָלְכָה לְעוֹלָמָהּ');
  await expect(page.locator('#book')).toContainText('תִּשְׁכְּבִי בְּשָׁלוֹם');
  await expect(page.locator('#book')).toContainText('וּזְכוּתָהּ');
  await expect(page.locator('#book')).not.toContainText('שֶׁהָלַךְ לְעוֹלָמוֹ');
});

test('reveals a parent field under the chosen row', async ({ page }) => {
  await page.locator('#name').fill('דָּוִד');
  await page.getByRole('button', { name: 'זָכָר' }).click();
  await expect(page.locator('#father')).toBeHidden();
  await expect(page.locator('.opt[data-k="father"]')).toBeEnabled();
  await expect(page.locator('.opt[data-k="father"] .cue .he')).toHaveText('3 פרקים · ~11 דקות');
  await expect(page.locator('.opt[data-k="mother"] .cue .he')).toHaveText('3 פרקים · ~11 דקות');
  await expect(page.locator('.opt[data-k="both"] .cue .he')).toHaveText('3 פרקים · ~11 דקות');
  await page.locator('.opt[data-k="father"]').click();
  await expect(page.locator('#father')).toBeVisible();
  await expect(page.locator('#mother')).toBeHidden();
  await page.locator('#next1').click();
  await expect(page.locator('#s3')).toBeHidden();
  await expect(page.locator('#e-father .he')).toHaveText('נא למלא את שם האב');
  await expect(page.locator('#e-father .gloss')).toHaveText("Please enter the father's name");
  await expect(page.locator('#e-next .he')).toHaveText('נא למלא את שם האב');

  await page.locator('#father').fill('יוֹסֵף');
  await expect(page.locator('.opt[data-k="father"] .cue .he')).toHaveText('7 פרקים · ~15 דקות');
  await expect(page.locator('#spell')).toHaveText('דָּוִד בֶּן יוֹסֵף');
  await page.locator('.opt[data-k="father"]').click();
  await expect(page.locator('.opt[data-k="father"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#father')).toBeHidden();
  await expect(page.locator('#spell')).toBeHidden();
  await page.locator('.opt[data-k="father"]').click();
  await page.locator('#next1').click();
  await expect(page.locator('.cover .big')).toHaveText('דָּוִד בֶּן יוֹסֵף');
  await expect(page.locator('.seq')).toHaveText('ד ו ד י ו ס פ');
});

test('remembers the text size and the form', async ({ page }) => {
  await expect(page.locator('.fsbar')).toBeHidden();
  const before = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--fs').trim());
  expect(before).toBe('1.1');

  await page.locator('#name').fill('דָּוִד');
  await page.getByRole('button', { name: 'זָכָר' }).click();
  await page.locator('#next1').click();
  await expect(page.locator('.fsbar')).toBeVisible();
  await page.locator('#plus').click();
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--fs').trim())).toBe('1.2');
  await page.reload();

  await expect(page.locator('.fsbar')).toBeHidden();
  await expect(page.locator('#name')).toHaveValue('דָּוִד');
  await expect(page.locator('#gender button.sel')).toHaveAttribute('data-g', 'm');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--fs').trim())).toBe('1.2');
});

test('edit returns to the one page', async ({ page }) => {
  await page.locator('#name').fill('דָּוִד');
  await page.getByRole('button', { name: 'זָכָר' }).click();
  await page.locator('#next1').click();
  await expect(page.locator('#s3')).toBeVisible();
  await expect(page.locator('.fsbar')).toBeVisible();
  await page.locator('#edit').click();
  await expect(page.locator('#s1')).toBeVisible();
  await expect(page.locator('#s3')).toBeHidden();
  await expect(page.locator('.fsbar')).toBeHidden();
  await expect(page.locator('#name')).toHaveValue('דָּוִד');
});

test('manifest, icons, and guarded service worker are served', async ({ page }) => {
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBe('manifest.webmanifest');
  const manifestRes = await page.request.get(href);
  expect(manifestRes.ok()).toBeTruthy();
  const manifest = await manifestRes.json();
  expect(manifest.name).toBe('תהילים לעילוי נשמה');
  expect(manifest.short_name).toBe('תהילים');
  expect(manifest.dir).toBe('rtl');
  expect(manifest.lang).toBe('he');
  expect(manifest.display).toBe('standalone');
  expect(manifest.start_url).toBe('./');
  expect(manifest.scope).toBe('./');

  for (const icon of manifest.icons) {
    const iconRes = await page.request.get(icon.src);
    expect(iconRes.ok(), icon.src).toBeTruthy();
    const bytes = await iconRes.body();
    expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  }

  const swRes = await page.request.get('sw.js');
  expect(swRes.ok()).toBeTruthy();
  const swText = await swRes.text();
  expect(swText).toContain('only-if-cached');
  expect(swText).toContain("request.method !== 'GET'");
  expect(swText).toContain('url.origin !== self.location.origin');
  expect(swText).toContain("var CACHE = 'tehillim-v34';");
  expect(swText).toContain('self.skipWaiting()');
  expect(swText).toContain('self.clients.claim()');
  expect(swText).toContain("fetch(event.request, { cache: 'reload' })");

  const htmlRes = await page.request.get('index.html');
  expect(htmlRes.ok()).toBeTruthy();
  const html = await htmlRes.text();
  expect(html).toContain("updateViaCache: 'none'");
  expect(html).toContain('controllerchange');
  expect(html).toContain('location.reload()');

  const scope = await page.evaluate(async () => {
    const ready = await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
      });
    }
    return ready.scope;
  });
  expect(scope).toBe('http://127.0.0.1:4173/');
});

test('works offline after the service worker is installed', async ({ page, context }) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
      });
    }
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#name')).toBeVisible();
  await expect(page.locator('#s1 .ttl .he')).toHaveText('לְעִלּוּי נִשְׁמַת');
});

function hebOnly(s) {
  return String(s || '').replace(/[\u0591-\u05C7\u200e\u200f\u202a-\u202e]/g, '').replace(/\s+/g, '');
}

async function pdfPages(file) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const data = new Uint8Array(fs.readFileSync(file));
  const doc = await pdfjs.getDocument({ data, disableWorker: true }).promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const rows = new Map();
    for (const item of content.items) {
      if (!item.str) continue;
      const y = Math.round(item.transform[5]);
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push({ x: item.transform[4], str: item.str });
    }
    let text = '';
    for (const y of [...rows.keys()].sort((a, b) => b - a)) {
      text += rows.get(y).sort((a, b) => b.x - a.x).map((part) => part.str).join('');
    }
    pages.push(hebOnly(text));
  }
  return pages;
}

test('prints a booklet without splitting a stanza', async ({ page }) => {
  test.setTimeout(90000);
  await expect(page.locator('#printpdf')).toBeHidden();

  async function booklet(file, fill) {
    await fill();
    await page.locator('#next1').click();
    await expect(page.locator('#s3')).toBeVisible();
    await expect(page.locator('#printpdf .he')).toHaveText('הורדת PDF / הדפסה');
    await expect(page.locator('#printpdf .gloss')).toHaveText('Download PDF / Print');
    const cover = (await page.locator('.cover .big').innerText()).trim();
    const printedTitle = await page.evaluate(() => new Promise((resolve) => {
      window.print = () => resolve(document.title);
      document.getElementById('printpdf').click();
    }));
    expect(printedTitle).toBe('תהילים - ' + cover);
    const stanzas = await page.locator('.st').evaluateAll((els) => els.map((el) => el.querySelector('.txt').textContent));
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({ path: file, preferCSSPageSize: true, printBackground: false });
    const pages = await pdfPages(file);
    expect(pages.length).toBeGreaterThan(2);
    const joined = pages.join('\n');
    expect(joined).not.toContain('הורדתPDF');
    expect(joined).not.toContain('DownloadPDF');
    expect(joined).not.toContain('בחרוקטע');
    expect(pages[0]).toContain('לעלוינשמת');
    expect(pages[0]).toContain(hebOnly(cover));
    expect(pages[0]).toContain(hebOnly('תהילים לאמירה על יד הקבר'));
    expect(pages[0]).toContain('TehillimtoSayattheGraveside');
    expect(pages[0]).toContain(hebOnly('הוקדש לעילוי נשמת הרב דוד יעיש בן אסתר'));
    expect(pages[1] || '').not.toContain(hebOnly('הוקדש לעילוי נשמת הרב דוד יעיש בן אסתר'));
    expect(pages[0]).not.toContain('אשריצראתכם');
    let cursor = { page: 0, index: 0 };
    for (const stanza of stanzas) {
      const plain = hebOnly(stanza);
      const head = plain.slice(0, 18);
      const tail = plain.slice(-18);
      const start = findOnPages(pages, head, cursor);
      expect(start, head).not.toBeNull();
      const end = findOnPages(pages, tail, start);
      expect(end, tail).not.toBeNull();
      expect(end.page).toBe(start.page);
      cursor = { page: start.page, index: start.index };
    }
    const blanks = await bottomBlanks(file);
    blanks.forEach((blank, i) => {
      if (i === 0 || i === blanks.length - 1) return;
      expect(blank, file + ' page ' + (i + 1) + ' blank ' + blank.toFixed(3)).toBeLessThan(0.15);
    });
    const sides = await sideGaps(file);
    sides.forEach((gap) => {
      const delta = Math.abs(gap.leftMm - gap.rightMm);
      expect(delta, file + ' page ' + gap.page + ' left ' + gap.leftMm.toFixed(1) + 'mm right ' + gap.rightMm.toFixed(1) + 'mm').toBeLessThan(4);
    });
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    return blanks.length;
  }

  const david = '/opt/cursor/artifacts/tehillim-david-yosef.pdf';
  const bila = '/opt/cursor/artifacts/tehillim-bila-sarah.pdf';
  fs.mkdirSync('/opt/cursor/artifacts', { recursive: true });
  const davidPages = await booklet(david, async () => {
    await page.locator('#name').fill('דוד');
    await page.getByRole('button', { name: 'זָכָר' }).click();
    await page.locator('.opt[data-k="father"]').click();
    await page.locator('#father').fill('יוסף');
  });
  await page.locator('#edit').click();
  const bilaPages = await booklet(bila, async () => {
    await page.locator('#name').fill('בילה ברכה');
    await page.getByRole('button', { name: 'נְקֵבָה' }).click();
    await page.locator('.opt[data-k="mother"]').click();
    await page.locator('#mother').fill('שרה');
  });
  expect(davidPages).toBeGreaterThan(2);
  expect(bilaPages).toBeGreaterThan(2);
});

async function bottomBlanks(file) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const data = new Uint8Array(fs.readFileSync(file));
  const doc = await pdfjs.getDocument({ data, disableWorker: true }).promise;
  const blanks = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const pdfPage = await doc.getPage(i);
    const height = pdfPage.getViewport({ scale: 1 }).height;
    const content = await pdfPage.getTextContent();
    let minY = Infinity;
    for (const item of content.items) {
      if (!item.str || !String(item.str).trim()) continue;
      const y = item.transform[5];
      const size = Math.abs(item.transform[3] || 0);
      if (y < 40 && size <= 12) continue;
      if (y < minY) minY = y;
    }
    const bottomMargin = 18 * 72 / 25.4;
    blanks.push(Math.max(0, minY - bottomMargin) / height);
  }
  return blanks;
}

async function sideGaps(file) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const data = new Uint8Array(fs.readFileSync(file));
  const doc = await pdfjs.getDocument({ data, disableWorker: true }).promise;
  const mm = (pt) => pt * 25.4 / 72;
  const gaps = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const pdfPage = await doc.getPage(i);
    const width = pdfPage.getViewport({ scale: 1 }).width;
    const content = await pdfPage.getTextContent();
    const lines = new Map();
    for (const item of content.items) {
      if (!item.str || !String(item.str).trim()) continue;
      const x = item.transform[4];
      const y = item.transform[5];
      const size = Math.abs(item.transform[3] || 0);
      const w = item.width || 0;
      if (y < 40 && size <= 12) continue;
      const key = Math.round(y);
      if (!lines.has(key)) lines.set(key, { minX: Infinity, maxX: -Infinity });
      const line = lines.get(key);
      if (x < line.minX) line.minX = x;
      if (x + w > line.maxX) line.maxX = x + w;
    }
    let minX = Infinity;
    let maxX = -Infinity;
    for (const line of lines.values()) {
      if (line.minX < minX) minX = line.minX;
      if (line.maxX > maxX) maxX = line.maxX;
    }
    gaps.push({
      page: i,
      leftMm: mm(minX),
      rightMm: mm(width - maxX)
    });
  }
  return gaps;
}

function findOnPages(pages, needle, from) {
  for (let p = from.page; p < pages.length; p++) {
    const at = p === from.page ? from.index : 0;
    const i = pages[p].indexOf(needle, at);
    if (i >= 0) return { page: p, index: i + needle.length };
  }
  return null;
}
