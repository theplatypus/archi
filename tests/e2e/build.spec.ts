import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";

const folder = resolve(import.meta.dirname, "../../dist");

test("the build is one file that opens from disk, offline", async ({ page, context }) => {
  expect(readdirSync(folder)).toEqual(["archi.html"]);

  const address = pathToFileURL(resolve(folder, "archi.html")).href;
  const others: string[] = [];
  const errors: string[] = [];
  page.on("request", (request) => {
    if (request.url() !== address && !request.url().startsWith("data:")) others.push(request.url());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await context.setOffline(true);
  await page.goto(address);
  await expect(page.getByTitle("Total area")).toHaveText("80.0 m²");
  expect(others).toEqual([]);
  expect(errors).toEqual([]);
});
