import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import {
  aContact,
  aDeal,
  anActivity,
  anOrganization,
  failure,
  fakeApi,
  renderApp,
} from "../test/render";

afterEach(() => vi.unstubAllGlobals());

const followUp = anActivity({
  follow_up_date: "2026-11-24",
  follow_up_state: "overdue",
});

const routes = {
  "/organizations": [anOrganization()],
  "/contacts": [aContact()],
  "/deals": [aDeal()],
  "/deals/5": aDeal(),
  "/deals/5/timeline": [followUp],
};

test("logging an activity on a deal", async () => {
  const calls = fakeApi({
    ...routes,
    "POST /activities": () => anActivity({ id: 31 }),
  });
  const user = userEvent.setup();
  renderApp("/deals/5");
  await user.click(await screen.findByRole("button", { name: "Log activity" }));
  const panel = await screen.findByRole("dialog", { name: "Log activity" });
  await user.type(
    await within(panel).findByLabelText(/What happened/),
    "Sent the contract",
  );
  await user.click(within(panel).getByRole("button", { name: "Log activity" }));
  expect(await screen.findByText("Logged the activity.")).toBeInTheDocument();
  expect(calls.find((c) => c.method === "POST")?.body).toMatchObject({
    description: "Sent the contract",
    deal_id: 5,
  });
});

test("editing an activity, and cancelling", async () => {
  fakeApi({ ...routes, "PATCH /activities/30": () => followUp });
  const user = userEvent.setup();
  renderApp("/deals/5");
  const edit = await screen.findByRole("button", {
    name: "Edit activity: Talked about the renewal",
  });
  await user.click(edit);
  let panel = await screen.findByRole("dialog", { name: "Edit activity" });
  await user.click(
    await within(panel).findByRole("button", { name: "Save changes" }),
  );
  expect(await screen.findByText("Saved the activity.")).toBeInTheDocument();

  await user.click(edit);
  panel = await screen.findByRole("dialog", { name: "Edit activity" });
  await user.click(
    await within(panel).findByRole("button", { name: "Cancel" }),
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("marking a follow-up done, and saying when that fails", async () => {
  let fail = false;
  const calls = fakeApi({
    ...routes,
    "PATCH /activities/30": () => (fail ? failure(500) : followUp),
  });
  const user = userEvent.setup();
  renderApp("/deals/5");
  await user.click(await screen.findByRole("checkbox", { name: "Done" }));
  expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ done: true });
  fail = true;
  await user.click(screen.getByRole("checkbox", { name: "Done" }));
  expect(
    await screen.findByText("Couldn't update the follow-up. Try again."),
  ).toBeInTheDocument();
});

test("deleting an activity asks first, and says when it fails", async () => {
  let fail = true;
  fakeApi({
    ...routes,
    "DELETE /activities/30": () => (fail ? failure(500) : null),
  });
  const user = userEvent.setup();
  renderApp("/deals/5");
  await user.click(
    await screen.findByRole("button", {
      name: "Delete activity: Talked about the renewal",
    }),
  );
  const dialog = await screen.findByRole("alertdialog", {
    name: "Delete this activity?",
  });
  await user.click(
    within(dialog).getByRole("button", { name: "Delete activity" }),
  );
  expect(
    await screen.findByText("Couldn't delete the activity. Try again."),
  ).toBeInTheDocument();
  fail = false;
  await user.click(
    within(dialog).getByRole("button", { name: "Delete activity" }),
  );
  expect(await screen.findByText("Deleted the activity.")).toBeInTheDocument();
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
});

test("the timeline says when it can't load", async () => {
  fakeApi({ ...routes, "/deals/5/timeline": failure(500) });
  renderApp("/deals/5");
  expect(
    await screen.findByText("Couldn't load the timeline."),
  ).toBeInTheDocument();
});
