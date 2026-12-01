import { test, expect } from "./fixtures";
import { reseed } from "./helpers";

test.beforeAll(() => reseed());

const FORMS = [
  ["/organizations", "Add organization", /Name/],
  ["/contacts", "Add contact", /Name/],
  ["/deals", "Add deal", /Name/],
  ["/contacts/1", "Log activity", /What happened/],
] as const;

for (const [path, button, field] of FORMS) {
  test(`"${button}" opens with the cursor in the field you start with`, async ({
    page,
  }) => {
    await page.goto(path);
    await page.getByRole("button", { name: button }).first().click();
    await expect(page.getByRole("dialog").getByLabel(field)).toBeFocused();
  });
}
