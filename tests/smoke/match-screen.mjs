/* A match comes up over the whole screen; the page around the pitch can only be reached with its picture made small. */
export async function showPitch(page, size) {
  const isFull = await page.locator('.sim-scene-full').count() > 0;
  if (isFull !== (size === 'full')) await page.locator('[data-scene-full]').click();
}
